import { createInvitation, revokeInvitations } from '../../../repositories/contributor-invitations';

export default defineEventHandler(async function invitations(event) {
    setHeader(event, 'Cache-Control', 'private, no-store');
    const { user } = await getUserSession(event);
    const id = getRouterParam(event, 'id');
    if (!user || !id) {
        throw createError({
            statusCode: 401,
        });
    }

    const db = (await useDatabase().getInstance()) as D1Database;
    if (event.method === 'DELETE') {
        await revokeInvitations(db, id, user.uid);
        return null;
    }

    assertMethod(event, 'POST');
    await requireContributorAttempt(event, db, user.uid);
    const token = await createInvitation(db, id, user.uid);
    if (!token) {
        throw createError({
            statusCode: 409,
        });
    }

    return {
        token,
    };
});

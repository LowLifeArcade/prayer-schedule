import { acceptInvitation } from '../repositories/contributor-invitations';

export default defineEventHandler(async function accept(event) {
    setHeader(event, 'Cache-Control', 'private, no-store');
    const { user } = await getUserSession(event);
    if (!user) {
        throw createError({
            statusCode: 401,
        });
    }

    const db = (await useDatabase().getInstance()) as D1Database;
    await requireContributorAttempt(event, db, user.uid);
    const body = await readBody(event);
    const token = body?.token;
    const id = typeof token === 'string' && token.length === 36 ? await acceptInvitation(db, token, user.uid) : null;
    if (!id) {
        throw createError({
            statusCode: 404,
            statusMessage: 'Invitation unavailable',
        });
    }

    return {
        id,
    };
});

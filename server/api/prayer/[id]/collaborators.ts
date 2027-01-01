import { listCollaborators, removeCollaborator } from '../../../repositories/collaborators';

export default defineEventHandler(async function collaborators(event) {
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
        const body = await readBody(event);
        const value = body?.uid;
        if (typeof value !== 'string' || !value.trim() || value.length > 320) {
            throw createError({
                statusCode: 400,
            });
        }

        await removeCollaborator(db, id, user.uid, value);
    } else if (event.method !== 'GET') {
        throw createError({
            statusCode: 405,
        });
    }

    const people = await listCollaborators(db, id, user.uid);
    if (!people) {
        throw createError({
            statusCode: 404,
        });
    }

    return people;
});

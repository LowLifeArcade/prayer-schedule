import { deleteFilter } from '../repositories/prayer-filters';

export default defineEventHandler(async (event) => {
    const { user } = await requireUserSession(event);
    const { id } = getQuery(event);
    if (typeof id !== 'string') {
        throw createError({
            statusCode: 400,
        });
    }

    await deleteFilter((await useDatabase().getInstance()) as D1Database, user.uid, id);
    return null;
});

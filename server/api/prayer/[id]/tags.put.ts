import { normalizeTags, validTags } from '~~/shared/prayer';

export default defineEventHandler(async (event) => {
    const { user } = await getUserSession(event);
    const { id } = getRouterParams(event);
    if (!user || !id) {
        throw createError({
            statusCode: 401,
        });
    }

    const tags = (await readBody(event))?.tags;
    if (tags !== null && !validTags(tags)) {
        throw createError({
            statusCode: 422,
        });
    }

    const db = (await useDatabase().getInstance()) as D1Database;
    const result = await db
        .prepare('UPDATE prayer_positions SET personal_tags = ? WHERE user_id = ? AND prayer_id = ?')
        .bind(tags === null ? null : JSON.stringify(normalizeTags(tags)), user.uid, id)
        .run();
    if (!result.meta.changes) {
        throw createError({
            statusCode: 404,
        });
    }

    return true;
});

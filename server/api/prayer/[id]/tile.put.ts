export default defineEventHandler(async (event) => {
    const { user } = await getUserSession(event);
    const { id } = getRouterParams(event);
    if (!user || !id) {
        throw createError({
            statusCode: 401,
        });
    }

    const { tileSize, markerColor } = (await readBody(event)) ?? {};
    if (
        !['1x1', '1x2', '2x1', '2x2'].includes(tileSize) ||
        (markerColor !== null && (typeof markerColor !== 'string' || !/^#[\da-f]{6}$/i.test(markerColor)))
    ) {
        throw createError({
            statusCode: 422,
        });
    }

    const db = (await useDatabase().getInstance()) as D1Database;
    const result = await db
        .prepare("UPDATE prayer_positions SET tile_size = ?, marker_color = ? WHERE user_id = ? AND prayer_id = ? AND list_name = 'default'")
        .bind(tileSize, markerColor, user.uid, id)
        .run();
    if (!result.meta.changes) {
        throw createError({
            statusCode: 404,
        });
    }

    return true;
});

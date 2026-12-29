export default defineEventHandler(async (event) => {
    const { id } = getRouterParams(event);
    const { listName = 'default' } = await readBody(event);
    const db = useDatabase();
    const d1 = (await db.getInstance()) as D1Database;
    const { user } = await getUserSession(event);

    if (!user || !id) {
        throw createError({ statusCode: 401, message: 'Unauthorized' });
    }

    const prayer = await db.sql`
        SELECT id
        FROM prayers
        WHERE id = ${id}
            AND visibility = 'public'
            AND deleted_at IS NULL
    `;

    if (!prayer.success) {
        console.error({ error: prayer.error });
        throw createError({ statusCode: 422, message: 'Could not add prayer' });
    }

    if (!prayer.rows?.length) {
        throw createError({ statusCode: 404, message: 'Prayer not found' });
    }

    const result = await d1
        .prepare(
            `WITH positions AS (
                SELECT pos FROM prayer_positions WHERE user_id = ?1 AND list_name = ?3
            )
            INSERT INTO prayer_positions (user_id, prayer_id, list_name, pos, tile_size, marker_color, personal_tags)
            SELECT ?1, ?2, ?3,
                CASE
                    WHEN saved.pos IS NULL THEN (SELECT coalesce(max(pos), 0) + 1000 FROM positions)
                    WHEN saved.pos IN (SELECT pos FROM positions) THEN
                        (saved.pos + coalesce((SELECT max(pos) FROM positions WHERE pos < saved.pos), saved.pos - 1000)) / 2.0
                    ELSE saved.pos
                END,
                coalesce(saved.tile_size, '1x1'), saved.marker_color, saved.personal_tags
            FROM (SELECT 1) LEFT JOIN removed_prayer_positions saved
                ON saved.user_id = ?1 AND saved.prayer_id = ?2 AND saved.list_name = ?3
            WHERE true ON CONFLICT(list_name, user_id, prayer_id) DO NOTHING`,
        )
        .bind(user.uid, id, listName)
        .run();

    if (!result.success) {
        console.error({ error: result.error });
        throw createError({ statusCode: 422, message: 'Could not add prayer' });
    }

    return { message: 'success', id };
});

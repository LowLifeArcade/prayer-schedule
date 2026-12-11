export default defineEventHandler(async (event) => {
    const { id } = getRouterParams(event);
    const { user } = await getUserSession(event);

    if (!user || !id) {
        throw createError({ statusCode: 401, message: 'Unauthorized' });
    }

    const db = useDatabase();
    const d1 = (await db.getInstance()) as D1Database;
    const prayer = await db.sql`
        SELECT id
        FROM prayers
        WHERE id = ${id}
            AND user_id = ${user.uid}
            AND visibility = 'public'
            AND deleted_at IS NULL
    `;

    if (!prayer.success) {
        console.error({ error: prayer.error });
        throw createError({ statusCode: 422, message: 'Could not remove prayer from list' });
    }

    if (!prayer.rows?.length) {
        throw createError({ statusCode: 404, message: 'Public prayer not found' });
    }

    const result = await d1.batch([
        d1.prepare('DELETE FROM prayer_positions WHERE prayer_id = ? AND user_id = ?').bind(id, user.uid),
        d1.prepare('DELETE FROM prayer_progress WHERE prayer_id = ? AND user_id = ?').bind(id, user.uid),
    ]);

    if (result.some((statement) => !statement.success)) {
        console.error({ errors: result.filter((statement) => !statement.success).map((statement) => statement.error) });
        throw createError({ statusCode: 422, message: 'Could not remove prayer from list' });
    }

    return { message: 'success', id };
});

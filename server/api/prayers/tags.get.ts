import { normalizeTags } from '~~/shared/prayer';

export default defineEventHandler(async (event) => {
    const { user } = await getUserSession(event);
    setHeader(event, 'Cache-Control', 'private, no-store');
    if (!user) {
        return [];
    }

    const db = (await useDatabase().getInstance()) as D1Database;
    const { results } = await db
        .prepare(
            `
        SELECT tags FROM prayers WHERE deleted_at IS NULL AND
            (user_id = ?1 OR (visibility = 'public' AND draft_visibility IS NULL))
        UNION SELECT personal_tags FROM prayer_positions WHERE user_id = ?1 AND personal_tags IS NOT NULL
    `,
        )
        .bind(user.uid)
        .all<{ tags: string }>();
    return normalizeTags(results.flatMap((row) => JSON.parse(row.tags) as string[])).sort();
});

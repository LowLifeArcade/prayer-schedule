export async function listCollaborators(db: D1Database, id: string, owner: string) {
    const rows = await db
        .prepare(
            `
        SELECT u.uid, u.email,
            CASE WHEN u.profile_private = 0 THEN coalesce(nullif(trim(u.profile_name), ''), u.name) END AS name
        FROM prayers p
        LEFT JOIN prayer_collaborators c ON c.prayer_id = p.id
        LEFT JOIN users u ON u.uid = c.user_id
        WHERE p.id = ? AND p.user_id = ? AND p.deleted_at IS NULL
        ORDER BY u.email`,
        )
        .bind(id, owner)
        .all<{ uid: string | null; email: string | null; name: string | null }>();
    if (!rows.results.length) {
        return null;
    }

    return rows.results.filter((row): row is { uid: string; email: string; name: string | null } => row.uid !== null);
}

export async function removeCollaborator(db: D1Database, id: string, owner: string, uid: string) {
    await db
        .prepare(
            `
        DELETE FROM prayer_collaborators WHERE user_id = ? AND prayer_id IN (
            SELECT id FROM prayers WHERE id = ? AND user_id = ? AND deleted_at IS NULL
        )`,
        )
        .bind(uid, id, owner)
        .run();
}

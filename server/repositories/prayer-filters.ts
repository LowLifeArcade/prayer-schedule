import type { PrayerFilter } from '../../shared/prayer/filters';

export async function listFilters(db: D1Database, uid: string) {
    const rows = await db
        .prepare('SELECT definition FROM prayer_filters WHERE user_id = ? ORDER BY rowid')
        .bind(uid)
        .all<{ definition: string }>();
    return rows.results.map((row) => JSON.parse(row.definition) as PrayerFilter);
}

export async function saveFilter(db: D1Database, uid: string, filter: PrayerFilter) {
    await db
        .prepare(
            `INSERT INTO prayer_filters (user_id, id, definition) VALUES (?, ?, ?)
        ON CONFLICT(user_id, id) DO UPDATE SET definition = excluded.definition`,
        )
        .bind(uid, filter.id, JSON.stringify(filter))
        .run();
}

export async function deleteFilter(db: D1Database, uid: string, id: string) {
    await db.prepare('DELETE FROM prayer_filters WHERE user_id = ? AND id = ?').bind(uid, id).run();
}

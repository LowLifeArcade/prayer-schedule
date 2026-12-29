import { prayerDate, nextPrayerReset } from '../../shared/prayer';

export async function getSettings(db: D1Database, uid: string) {
    const row = await db.prepare('SELECT keep_marks_from FROM users WHERE uid = ?')
        .bind(uid).first<{ keep_marks_from: string | null }>();

    return {
        nightlyReset: !row?.keep_marks_from,
    };
}

export async function saveNightlyReset(db: D1Database, uid: string, enabled: boolean, now = new Date()) {
    await db.prepare(`
        UPDATE users SET keep_marks_from = CASE WHEN ? THEN NULL ELSE coalesce(keep_marks_from, ?) END
        WHERE uid = ?
    `).bind(Number(enabled), prayerDate(now), uid).run();
}

export async function clearMarks(db: D1Database, uid: string, now = new Date()) {
    const today = prayerDate(now);
    // Find the last reset even on days with a daylight saving transition.
    let yesterday = new Date(now.getTime() - 12 * 3600000);
    while (prayerDate(yesterday) === today) {
        yesterday = new Date(yesterday.getTime() - 12 * 3600000);
    }

    await db.batch([
        db.prepare(`DELETE FROM prayer_progress WHERE user_id = ? AND completed_at >= ?
            AND (prayer_id, day_number) IN (
                SELECT prayer_id, day_number FROM prayer_daily_marks WHERE user_id = ? AND prayer_date = ?
            )`).bind(uid, nextPrayerReset(yesterday) / 1000, uid, today),
        db.prepare('DELETE FROM prayer_daily_marks WHERE user_id = ? AND prayer_date = ?').bind(uid, today),
        db.prepare('UPDATE users SET keep_marks_from = ? WHERE uid = ? AND keep_marks_from IS NOT NULL')
            .bind(today, uid),
    ]);
}

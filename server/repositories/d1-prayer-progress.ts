import { prayerDate } from '../../shared/prayer';

export async function recordProgress(
    db: D1Database,
    userId: string,
    prayerId: string,
    dayNumber: number,
    complete: boolean,
    reset: boolean,
    now = new Date(),
) {
    const date = prayerDate(now);
    const available = await db.prepare(`
        SELECT p.id FROM prayers p
        WHERE p.id = ?1 AND p.deleted_at IS NULL AND p.draft_visibility IS NULL
            AND ((p.visibility = 'public' AND ?5) OR
                EXISTS (SELECT 1 FROM prayer_positions WHERE prayer_id = p.id AND user_id = ?2))
            AND (?3 OR EXISTS (SELECT 1 FROM prayer_days WHERE prayer_id = p.id AND day_number = ?4)
                OR (?4 = 1 AND NOT EXISTS (SELECT 1 FROM prayer_days WHERE prayer_id = p.id)))
    `).bind(prayerId, userId, Number(reset), dayNumber, Number(complete && !reset)).first();
    if (!available) {
        return false;
    }

    const removeToday = db.prepare(
        'DELETE FROM prayer_daily_marks WHERE prayer_id = ? AND user_id = ? AND prayer_date = ?',
    ).bind(prayerId, userId, date);
    const clearEarlier = db.prepare(`
        UPDATE prayer_daily_marks SET cleared = 1
        WHERE prayer_id = ? AND user_id = ? AND prayer_date < ? AND cleared = 0
            AND prayer_date >= (SELECT keep_marks_from FROM users WHERE uid = ?)
    `).bind(prayerId, userId, date, userId);
    if (reset) {
        await db.batch([
            db.prepare('DELETE FROM prayer_progress WHERE prayer_id = ? AND user_id = ?').bind(prayerId, userId),
            clearEarlier,
            removeToday,
        ]);
    } else if (complete) {
        await db.batch([
            db.prepare(`INSERT OR IGNORE INTO prayer_progress (prayer_id, user_id, day_number, completed_at)
                SELECT id, ?, ?, ? FROM prayers WHERE id = ? AND has_variants = 0`)
                .bind(userId, dayNumber, Math.floor(now.getTime() / 1000), prayerId),
            db.prepare(`INSERT INTO prayer_daily_marks (prayer_id, user_id, prayer_date, day_number, prayed_at)
                VALUES (?, ?, ?, ?, ?) ON CONFLICT(prayer_id, user_id, prayer_date)
                DO UPDATE SET day_number = excluded.day_number, prayed_at = excluded.prayed_at`)
                .bind(prayerId, userId, date, dayNumber, now.getTime()),
        ]);
    } else {
        // Only undo a completion earned today. Earlier novena days remain complete.
        const previous = await db.prepare(
            'SELECT completed_at FROM prayer_progress WHERE prayer_id = ? AND user_id = ? AND day_number = ?',
        ).bind(prayerId, userId, dayNumber).first<{ completed_at: number }>();
        const statements = [clearEarlier, removeToday];
        if (previous && prayerDate(new Date(previous.completed_at * 1000)) === date) {
            statements.push(db.prepare(`DELETE FROM prayer_progress
                WHERE prayer_id = ? AND user_id = ? AND day_number = ? AND completed_at = ?`)
                .bind(prayerId, userId, dayNumber, previous.completed_at));
        }

        await db.batch(statements);
    }

    return true;
}

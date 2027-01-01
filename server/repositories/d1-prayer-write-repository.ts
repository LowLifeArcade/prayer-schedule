import type { PrayerWriteRecord, PrayerWriteRepository } from '../domain/prayer-service';

export class D1PrayerWriteRepository implements PrayerWriteRepository {
    constructor(private readonly d1: D1Database) {}

    async create(prayer: PrayerWriteRecord) {
        const statements = [
            this.d1
                .prepare('INSERT INTO prayers (id, title, user_id, visibility, draft_visibility, show_title_in_thumbnail, preview, description, category, show_preview, has_variants, author, century, attribution, tags, show_description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                .bind(prayer.id, prayer.title, prayer.userId, prayer.visibility, prayer.draftVisibility, prayer.showTitleInThumbnail ? 1 : 0,
                    prayer.preview, prayer.description, prayer.category, Number(prayer.showPreview), Number(prayer.hasVariants),
                    prayer.author, prayer.century, prayer.attribution, JSON.stringify(prayer.tags), Number(prayer.showDescription)),
            this.d1.prepare('INSERT INTO prayer_bodies (prayer_id, body) VALUES (?, ?)').bind(prayer.id, prayer.serializedBody),
            this.d1
                .prepare(`
                    INSERT INTO prayer_positions (user_id, prayer_id, list_name, pos)
                    VALUES (?, ?, ?, (
                        SELECT COALESCE(MAX(pos), 0) + 1000
                        FROM prayer_positions
                        WHERE user_id = ? AND list_name = ?
                    ))`)
                .bind(prayer.userId, prayer.id, prayer.listName, prayer.userId, prayer.listName),
            ...this.dayStatements(prayer),
        ];
        const [result] = await this.d1.batch(statements);
        if (!result?.success) {
            throw new Error(result?.error || 'Could not create prayer');
        }
    }

    async update(prayer: PrayerWriteRecord) {
        // Recheck permissions for every statement in the atomic batch, including day replacements.
        const allowed = `EXISTS (
            SELECT 1 FROM prayers p WHERE p.id = ? AND p.deleted_at IS NULL
            AND (p.draft_visibility IS NOT NULL OR ? IS NULL)
            AND (p.user_id = ? OR (
                p.visibility = ? AND p.draft_visibility IS ?
                AND EXISTS (SELECT 1 FROM prayer_collaborators c WHERE c.prayer_id = p.id AND c.user_id = ?)
            ))
        )`;
        const access = [
            prayer.id,
            prayer.draftVisibility,
            prayer.userId,
            prayer.visibility,
            prayer.draftVisibility,
            prayer.userId,
        ];
        const statements = [
            this.d1
                .prepare(`UPDATE prayers
                    SET title = ?, preview = ?, updated_at = unixepoch(), visibility = ?, draft_visibility = ?, show_title_in_thumbnail = ?,
                        description = ?, category = ?, show_preview = ?, has_variants = ?,
                        author = ?, century = ?, attribution = ?, tags = ?, show_description = ?
                    WHERE id = ? AND ${allowed}`)
                .bind(
                    prayer.title,
                    prayer.preview,
                    prayer.visibility,
                    prayer.draftVisibility,
                    prayer.showTitleInThumbnail ? 1 : 0,
                    prayer.description,
                    prayer.category,
                    Number(prayer.showPreview),
                    Number(prayer.hasVariants),
                    prayer.author,
                    prayer.century,
                    prayer.attribution,
                    JSON.stringify(prayer.tags),
                    Number(prayer.showDescription),
                    prayer.id,
                    ...access,
                ),
            this.d1.prepare(`UPDATE prayer_bodies SET body = ? WHERE prayer_id = ? AND ${allowed}`)
                .bind(prayer.serializedBody, prayer.id, ...access),
            this.d1.prepare(`DELETE FROM prayer_days WHERE prayer_id = ? AND ${allowed}`).bind(prayer.id, ...access),
            this.d1.prepare(`DELETE FROM prayer_progress WHERE user_id = (SELECT user_id FROM prayers WHERE id = ?)
                AND prayer_id = ? AND day_number > ? AND ${allowed}`)
                .bind(prayer.id, prayer.id, Math.max(1, prayer.days.length), ...access),
            ...this.dayStatements(prayer, allowed, access),
        ];
        const [result] = await this.d1.batch(statements);
        if (!result?.success) {
            throw new Error(result?.error || 'Could not update prayer');
        }

        return result.meta.changes > 0;
    }

    private dayStatements(prayer: PrayerWriteRecord, allowed = '1', access: (string | null)[] = []) {
        return prayer.days.map((day) =>
            this.d1
                .prepare(`INSERT INTO prayer_days
                    (prayer_id, day_number, variant_name, title, body, image_url, thumbnail_image_url, content_mode)
                    SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE ${allowed}`)
                .bind(prayer.id, day.dayNumber, day.variantName, day.title, day.body, day.imageUrl, day.thumbnailImageUrl, day.contentMode, ...access),
        );
    }
}

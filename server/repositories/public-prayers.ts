import type { PublicPrayerSummary } from '../../shared/prayer';
import { prayerDate, getFirstContentImageUrl, getReadablePreview } from '../../shared/prayer';

type PublicRow = Omit<PublicPrayerSummary, 'tags' | 'showDescription' | 'isPrayed' | 'hasVariants' | 'imageUrl' | 'readPreview' | 'showPreview' | 'isAdded' | 'isOwner' | 'isCollaborator' | 'showTitleInThumbnail'> & {
    hasVariants: number;
    tags: string;
    showDescription: number;
    isPrayed: number;
    body: string | null;
    cover: string | null;
    firstDayText: string | null;
    showPreview: number;
    isAdded: number;
    isOwner: number;
    isCollaborator: number;
    showTitleInThumbnail: number;
};

// Use the first illustrated day, falling back to a shared image block.
// Only the on-demand image endpoint needs the full data URL.
const coverSource = `coalesce(
    (SELECT coalesce(nullif(d.thumbnail_image_url, ''), nullif(d.image_url, ''))
     FROM prayer_days d WHERE d.prayer_id = p.id
        AND (nullif(d.thumbnail_image_url, '') IS NOT NULL OR nullif(d.image_url, '') IS NOT NULL)
     ORDER BY d.day_number LIMIT 1),
    CASE WHEN json_valid(pb.body) THEN
        (SELECT json_extract(block.value, '$.imageUrl') FROM json_each(pb.body, '$.blocks') block
         WHERE block.type = 'object' AND json_extract(block.value, '$.type') = 'image'
         LIMIT 1)
    END
)`;

// Never send embedded uploads or entire prayer bodies in the discovery response.
export async function listPublicPrayers(db: D1Database, userId: string | null, creatorId: string | null = null): Promise<PublicPrayerSummary[]> {
    const { results } = await db.prepare(`
        SELECT p.id, p.has_variants AS hasVariants, p.title, p.description, p.category, p.show_preview AS showPreview,
            p.author, p.century, p.attribution, p.tags, p.show_description AS showDescription,
            EXISTS(SELECT 1 FROM current_prayer_marks WHERE prayer_id = p.id AND user_id = ?1 AND prayer_date >= coalesce(keep_marks_from, ?2)) AS isPrayed,
            p.show_title_in_thumbnail AS showTitleInThumbnail, p.preview,
            p.user_id AS creatorId,
            CASE WHEN u.profile_private THEN 'Private' ELSE coalesce(u.profile_name, u.name) END AS creatorName,
            CASE WHEN u.profile_private THEN NULL
                 WHEN u.profile_picture LIKE 'data:image/jpeg;%' THEN '/api/profile/' || u.uid || '/photo'
                 ELSE nullif(coalesce(u.profile_picture, u.avatar_url), '') END AS creatorAvatar,
            p.user_id IS ?1 AS isOwner,
            EXISTS(SELECT 1 FROM prayer_collaborators WHERE prayer_id = p.id AND user_id = ?1) AS isCollaborator,
            CASE WHEN length(pb.body) <= 4096 THEN pb.body END AS body,
            substr(${coverSource}, 1, 4096) AS cover,
            (SELECT substr(body, 1, 320) FROM prayer_days WHERE prayer_id = p.id ORDER BY day_number LIMIT 1) AS firstDayText,
            max(1, (SELECT count(*) FROM prayer_days WHERE prayer_id = p.id)) AS totalDays,
            EXISTS(SELECT 1 FROM prayer_positions WHERE prayer_id = p.id AND user_id = ?1) AS isAdded,
            (SELECT count(DISTINCT user_id) FROM prayer_positions WHERE prayer_id = p.id) AS listCount,
            (SELECT count(*) FROM prayer_daily_marks WHERE prayer_id = p.id) AS prayerCount
        FROM prayers p
        JOIN prayer_bodies pb ON pb.prayer_id = p.id
        LEFT JOIN users u ON u.uid = p.user_id
        WHERE p.visibility = 'public' AND p.deleted_at IS NULL AND p.draft_visibility IS NULL
          AND (?3 IS NULL OR (p.user_id = ?3 AND u.profile_private = 0))
        ORDER BY p.updated_at DESC, p.created_at DESC, p.id DESC
    `).bind(userId, prayerDate(new Date()), creatorId).all<PublicRow>();

    return results.map(({ body, cover, firstDayText, ...row }) => {
        const source = cover || getFirstContentImageUrl([], body);
        const remoteImage = source && /^https?:\/\//i.test(source) ? source : null;
        const imageUrl = source?.startsWith('data:image/') ? `/api/prayer/${row.id}/cover` : remoteImage;
        return {
            ...row,
            tags: JSON.parse(row.tags) as string[],
            isPrayed: Boolean(row.isPrayed),
            showDescription: Boolean(row.showDescription),
            hasVariants: Boolean(row.hasVariants),
            imageUrl,
            readPreview: getReadablePreview(body, row.preview || firstDayText || '', 320),
            isOwner: Boolean(row.isOwner),
            isCollaborator: Boolean(row.isCollaborator),
            isAdded: Boolean(row.isAdded),
            showPreview: Boolean(row.showPreview),
            showTitleInThumbnail: Boolean(row.showTitleInThumbnail),
        };
    });
}

export async function publicCover(db: D1Database, id: string) {
    const row = await db.prepare(`
        SELECT ${coverSource} AS cover, CASE WHEN length(pb.body) <= 4096 THEN pb.body END AS body
        FROM prayers p JOIN prayer_bodies pb ON pb.prayer_id = p.id
        WHERE p.id = ? AND p.visibility = 'public' AND p.deleted_at IS NULL AND p.draft_visibility IS NULL
    `).bind(id).first<{ body: string | null; cover: string | null }>();
    if (!row) {
        return null;
    }

    return row.cover || getFirstContentImageUrl([], row.body);
}

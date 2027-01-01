import { prayerDate, parseContentBlocks, renderSelectedBlocks } from '~~/shared/prayer';

export default defineEventHandler(async (event) => {
    setHeader(event, 'Cache-Control', 'private, no-store');
    const { id } = getRouterParams(event);
    const { day } = getQuery(event);
    const db = useDatabase();

    const { user } = await getUserSession(event);
    if (!id) {
        throw createError({ statusCode: 400, message: 'Missing prayer id' });
    }

    const userId = user?.uid ?? null;

    const prayer = await db.sql`
        SELECT p.*, c.user_id IS NOT NULL AS isCollaborator, mark.day_number AS prayedDayNumber,
            (SELECT count(*) FROM prayer_daily_marks WHERE prayer_id = p.id) AS prayerCount,
            p.user_id AS creatorId,
            CASE WHEN u.profile_private THEN 'Private' ELSE coalesce(u.profile_name, u.name) END AS creatorName, pb.body, pp.user_id AS added_user_id
        FROM prayers as p
        JOIN prayer_bodies as pb
            ON p.id = pb.prayer_id
        LEFT JOIN prayer_collaborators c ON c.prayer_id = p.id AND c.user_id = ${userId}
        LEFT JOIN users u ON u.uid = p.user_id
        LEFT JOIN prayer_positions pp
            ON pp.prayer_id = p.id
            AND pp.user_id = ${userId}
        LEFT JOIN current_prayer_marks mark
            ON mark.prayer_id = p.id AND mark.user_id = ${userId} AND mark.prayer_date >= coalesce(mark.keep_marks_from, ${prayerDate(new Date())})
        WHERE p.id = ${id}
            AND p.deleted_at IS NULL
            AND (p.user_id = ${userId} OR c.user_id IS NOT NULL
                OR (p.draft_visibility IS NULL AND (p.visibility = 'public' OR pp.user_id IS NOT NULL)))
    `;

    if (!prayer.success) {
        console.error({ error: prayer.error });
        throw createError({ statusCode: 422, statusMessage: 'there was a problem getting your prayer' });
    }

    const prayerRow = prayer.rows?.[0];

    if (!prayerRow) {
        return {};
    }

    const days = await db.sql`
        SELECT day_number, variant_name, title, body, image_url, thumbnail_image_url, content_mode
        FROM prayer_days
        WHERE prayer_id = ${id}
        ORDER BY day_number
    `;
    const progress = await db.sql`
        SELECT day_number
        FROM prayer_progress
        WHERE user_id = ${userId}
            AND prayer_id = ${id}
    `;

    if (!days.success || !progress.success) {
        console.error({ daysError: days.error, progressError: progress.error });
        throw createError({ statusCode: 422, statusMessage: 'there was a problem getting your prayer progress' });
    }

    const dayRows = days.rows || [];
    const progressRows = progress.rows || [];
    const dayNumbers = new Set(dayRows.length ? dayRows.map((item) => Number(item.day_number)) : [1]);
    const completedDays = new Set(progressRows.map((item) => Number(item.day_number)).filter((dayNumber) => dayNumbers.has(dayNumber)));
    const hasVariants = Boolean(prayerRow.has_variants);
    if (hasVariants || (dayRows.length <= 1 && !prayerRow.prayedDayNumber)) {
        completedDays.clear();
    }

    const requestedDay = Number(day);
    const selectedDay =
        dayRows.find((item) => item.day_number === requestedDay) ||
        dayRows.find((entry) => hasVariants && entry.day_number === prayerRow.prayedDayNumber) ||
        dayRows.find((item) => !completedDays.has(Number(item.day_number))) ||
        dayRows.at(-1);

    const selectedDayBody = selectedDay?.body || '';
    const selectedDayContentMode = selectedDay?.content_mode || 'static';
    const isDraft = prayerRow.draft_visibility != null;
    const composedBlocks = parseContentBlocks(prayerRow.body, isDraft);
    const usesLegacyStaticDayBody = selectedDay && selectedDayContentMode === 'static';
    const dynamicDayBody =
        selectedDay && selectedDayContentMode === 'dynamic' && selectedDayBody !== prayerRow.body && !composedBlocks.length
            ? selectedDayBody
            : null;
    const legacyBody = usesLegacyStaticDayBody ? selectedDayBody : prayerRow.body;
    const selectedBlocks = composedBlocks.length ? renderSelectedBlocks(composedBlocks, Number(selectedDay?.day_number || 1)) : [];

    return {
        ...prayerRow,
        tags: JSON.parse(String(prayerRow.tags)) as string[],
        showDescription: Boolean(prayerRow.show_description),
        showPreview: Boolean(prayerRow.show_preview),
        isDraft,
        showTitleInThumbnail: prayerRow.show_title_in_thumbnail !== 0,
        body: composedBlocks.length
            ? selectedBlocks
                  .map((block) => block.body)
                  .filter(Boolean)
                  .join('\n\n')
            : legacyBody,
        editBody: composedBlocks.length ? '' : prayerRow.body,
        contentBlocks: composedBlocks,
        selectedDayNumber: selectedDay?.day_number || 1,
        selectedVariantName: selectedDay?.variant_name || null,
        selectedDayTitle: selectedDay?.title || null,
        selectedDayBody: dynamicDayBody,
        selectedBlocks,
        selectedDayImageUrl: selectedDay?.image_url || null,
        selectedDayContentMode,
        canEdit: Boolean(user && (prayerRow.user_id === user.uid || prayerRow.isCollaborator)),
        isOwner: Boolean(user && prayerRow.user_id === user.uid),
        isAdded: Boolean(prayerRow.added_user_id),
        hasVariants,
        totalDays: dayRows.length || 1,
        completedDays: [...completedDays],
        isPrayed: Boolean(prayerRow.prayedDayNumber),
        days: dayRows.map((item) => ({
            dayNumber: item.day_number,
            variantName: item.variant_name,
            title: item.title,
            body: item.body,
            imageUrl: item.image_url,
            thumbnailImageUrl: item.thumbnail_image_url,
            contentMode: item.content_mode,
            isComplete: completedDays.has(Number(item.day_number)),
        })),
    };
});

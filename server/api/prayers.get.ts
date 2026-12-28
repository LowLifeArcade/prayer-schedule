import { prayerSearchText } from '~~/shared/prayer/search';
import { prayerDate, getFirstContentImageUrl, parseContentBlocks, renderContentBlocks } from '~~/shared/prayer';

interface PrayerListRow {
    id: string;
    title: string;
    user_id: string;
    visibility: string;
    has_variants: number;
    isDraft: number;
    prayedDayNumber: number | null;
    prayedAt: number | null;
    prayerCount: number;
    show_title_in_thumbnail: number;
    preview: string;
    body: string;
    pos: number;
}

interface PrayerDayRow {
    prayer_id: string;
    title: string | null;
    day_number: number;
    variant_name: string | null;
    body: string;
    image_url: string | null;
    thumbnail_image_url: string | null;
    content_mode: string;
}

interface PrayerProgressRow {
    prayer_id: string;
    day_number: number;
}

export default defineEventHandler(async (event) => {
    const session = await getUserSession(event);

    if (!session.user) {
        throw createError({ statusCode: 401, message: 'Unauthorized' });
    }

    const db = useDatabase();

    // use KV to cache
    const prayers = await db.sql`
        SELECT
            mark.day_number AS prayedDayNumber,
            mark.prayed_at AS prayedAt,
            (SELECT count(*) FROM prayer_daily_marks WHERE prayer_id = p.id) AS prayerCount,
            p.id, p.has_variants, p.title, p.user_id, p.visibility, p.draft_visibility IS NOT NULL AS isDraft, p.show_title_in_thumbnail, p.preview, pb.body, pp.pos
        FROM prayers p
        JOIN prayer_bodies pb
            ON pb.prayer_id = p.id
        JOIN prayer_positions pp
            ON pp.prayer_id = p.id
            AND pp.user_id = ${session.user.uid}
        LEFT JOIN prayer_daily_marks mark
            ON mark.prayer_id = p.id AND mark.user_id = pp.user_id AND mark.prayer_date = ${prayerDate(new Date())}
        WHERE p.deleted_at IS NULL
            AND (p.draft_visibility IS NULL OR p.user_id = pp.user_id)
    `;

    if (!prayers.success) {
        console.error({ error: prayers.error });
        throw createError({ message: 'There was a problem getting prayers', statusCode: 400 });
    }

    const prayerRows = (prayers.rows || []) as unknown as PrayerListRow[];
    const prayerIds = prayerRows.map((prayer) => prayer.id);

    if (!prayerIds.length) {
        return [];
    }

    const days = await db.sql`
        SELECT pd.prayer_id, pd.day_number, pd.variant_name, pd.title, pd.body, pd.image_url, pd.thumbnail_image_url, pd.content_mode
        FROM prayer_days pd
        JOIN prayers p
            ON p.id = pd.prayer_id
        JOIN prayer_positions pp
            ON pp.prayer_id = p.id
            AND pp.user_id = ${session.user.uid}
        WHERE p.deleted_at IS NULL
        ORDER BY pd.prayer_id, pd.day_number
    `;
    const progress = await db.sql`
        SELECT prayer_id, day_number
        FROM prayer_progress
        WHERE user_id = ${session.user.uid}
    `;

    if (!days.success || !progress.success) {
        console.error({ daysError: days.error, progressError: progress.error });
        throw createError({ message: 'There was a problem getting prayer progress', statusCode: 400 });
    }

    const dayRows = (days.rows || []) as unknown as PrayerDayRow[];
    const progressRows = (progress.rows || []) as unknown as PrayerProgressRow[];
    const daysByPrayer = new Map<string, PrayerDayRow[]>();
    for (const day of dayRows) {
        daysByPrayer.set(day.prayer_id, [...(daysByPrayer.get(day.prayer_id) || []), day]);
    }

    const completedByPrayer = new Map<string, PrayerProgressRow[]>();
    for (const item of progressRows) {
        completedByPrayer.set(item.prayer_id, [...(completedByPrayer.get(item.prayer_id) || []), item]);
    }

    const userId = session.user.uid;
    return prayerRows.map((prayer) => {
        const prayerDays: PrayerDayRow[] = daysByPrayer.get(prayer.id) || [];
        const availableDayNumbers = new Set(prayerDays.length ? prayerDays.map((day) => day.day_number) : [1]);
        const completedDays = new Set(
            (completedByPrayer.get(prayer.id) || []).map((item) => item.day_number).filter((dayNumber) => availableDayNumbers.has(dayNumber)),
        );
        const hasVariants = Boolean(prayer.has_variants);
        if (hasVariants || (prayerDays.length <= 1 && !prayer.prayedDayNumber)) {
            completedDays.clear();
        }

        const currentDay = prayerDays.find((entry) => hasVariants && entry.day_number === prayer.prayedDayNumber) ||
            prayerDays.find((day) => !completedDays.has(day.day_number)) || prayerDays.at(-1);
        const composedBlocks = parseContentBlocks(prayer.body);
        const contentImageUrl = getFirstContentImageUrl(composedBlocks, currentDay?.body || prayer.body);
        const composedPreview = composedBlocks.length
            ? renderContentBlocks(composedBlocks, currentDay?.day_number || 1).substring(0, 200)
            : null;
        const dayPreview = currentDay?.content_mode === 'static' ? currentDay.body?.substring(0, 200) : null;
        const { body: _body, ...prayerSummary } = prayer;

        return {
            ...prayerSummary,
            searchText: prayerSearchText(prayer.body, composedBlocks, prayerDays),
            isDraft: Boolean(prayer.isDraft),
            isOwner: prayer.user_id === userId,
            showTitleInThumbnail: prayer.show_title_in_thumbnail !== 0,
            days: prayerDays.map((day) => ({
                dayNumber: day.day_number,
                variantName: day.variant_name,
                isComplete: completedDays.has(day.day_number),
            })),
            hasVariants,
            totalDays: prayerDays.length || 1,
            completedDays: completedDays.size,
            isPrayed: Boolean(prayer.prayedDayNumber),
            currentDayNumber: currentDay?.day_number || 1,
            currentDayPreview: composedPreview ?? (dayPreview || prayer.preview),
            currentDayImageUrl: currentDay?.thumbnail_image_url || currentDay?.image_url || contentImageUrl,
            hasDynamicContent: prayerDays.some((day) => day.content_mode === 'dynamic'),
        };
    });
});

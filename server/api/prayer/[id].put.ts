import type { PrayerWritePayload } from '~~/shared/prayer';
import { PrayerService } from '../../domain/prayer-service';
import { D1PrayerWriteRepository } from '../../repositories/d1-prayer-write-repository';

export default defineEventHandler(async (event) => {
    const { id } = getRouterParams(event);
    const { user } = await getUserSession(event);
    if (!user || !id) {
        throw createError({ statusCode: 401, message: 'Unauthorized' });
    }

    const db = useDatabase();
    const d1 = (await db.getInstance()) as D1Database;
    const service = new PrayerService(new D1PrayerWriteRepository(d1), uuidv7);

    try {
        const prayer = await service.update(id, user.uid, await readBody<PrayerWritePayload>(event));
        return {
            message: 'success',
            id: prayer.id,
            title: prayer.title,
            body: prayer.serializedBody,
            visibility: prayer.visibility,
            isDraft: Boolean(prayer.draftVisibility),
            showTitleInThumbnail: prayer.showTitleInThumbnail,
            days: prayer.days,
        };
    } catch (error) {
        throw prayerWriteError(error);
    }
});

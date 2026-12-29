import { saveFilter } from '../repositories/prayer-filters';
import { parseFilter } from '../../shared/prayer/filters';

export default defineEventHandler(async (event) => {
    const { user } = await requireUserSession(event);
    const filter = parseFilter(await readBody(event));
    if (!filter) {
        throw createError({
            statusCode: 422,
            statusMessage: 'Invalid prayer filter',
        });
    }

    await saveFilter((await useDatabase().getInstance()) as D1Database, user.uid, filter);
    return filter;
});

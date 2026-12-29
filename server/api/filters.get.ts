import { listFilters } from '../repositories/prayer-filters';

export default defineEventHandler(async (event) => {
    const { user } = await requireUserSession(event);
    setHeader(event, 'Cache-Control', 'private, no-store');
    return listFilters((await useDatabase().getInstance()) as D1Database, user.uid);
});

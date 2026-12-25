import { listPublicPrayers } from '../../repositories/public-prayers';

export default defineEventHandler(async (event) => {
    const { user } = await getUserSession(event);
    const db = (await useDatabase().getInstance()) as D1Database;
    setHeader(event, 'Cache-Control', 'private, no-store');
    return listPublicPrayers(db, user?.uid ?? null);
});

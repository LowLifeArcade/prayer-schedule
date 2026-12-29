import { getSettings } from '../repositories/settings';

export default defineEventHandler(async function settings(event) {
    const { user } = await requireUserSession(event);
    const db = (await useDatabase().getInstance()) as D1Database;
    setHeader(event, 'Cache-Control', 'private, no-store');
    return getSettings(db, user.uid);
});

import { clearMarks } from '../repositories/settings';

export default defineEventHandler(async function settings(event) {
    const { user } = await requireUserSession(event);
    const db = (await useDatabase().getInstance()) as D1Database;
    await clearMarks(db, user.uid);
    return sendNoContent(event);
});

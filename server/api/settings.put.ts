import { saveNightlyReset } from '../repositories/settings';

export default defineEventHandler(async function settings(event) {
    const { user } = await requireUserSession(event);
    const db = (await useDatabase().getInstance()) as D1Database;
    const body = await readBody(event);
    if (typeof body?.nightlyReset !== 'boolean') {
        throw createError({
            statusCode: 422,
        });
    }

    await saveNightlyReset(db, user.uid, body.nightlyReset);
    return sendNoContent(event);
});

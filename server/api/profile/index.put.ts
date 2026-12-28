import { saveProfile } from '../../repositories/profiles';
import { parseProfile } from '../../domain/profile';

export default defineEventHandler(async event => {
    const { user } = await requireUserSession(event);
    const profile = parseProfile(await readBody(event));
    if (!profile) {
        throw createError({ statusCode: 422, statusMessage: 'Check your name, photo and tag lengths.' });
    }

    await saveProfile(await useDatabase().getInstance() as D1Database, user.uid, profile);
    return { saved: true };
});

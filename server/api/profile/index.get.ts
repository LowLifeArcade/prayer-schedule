import { readProfile } from '../../repositories/profiles';

export default defineEventHandler(async event => {
    setHeader(event, 'Cache-Control', 'private, no-store');
    const { user } = await requireUserSession(event);
    return readProfile(await useDatabase().getInstance() as D1Database, user.uid, true);
});

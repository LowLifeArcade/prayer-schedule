import { readProfile } from '../../repositories/profiles';

export default defineEventHandler(async event => {
    setHeader(event, 'Cache-Control', 'private, no-store');
    return readProfile(await useDatabase().getInstance() as D1Database, getRouterParam(event, 'uid')!);
});

import { suggestedTags } from '../repositories/profiles';

export default defineEventHandler(async event => {
    await requireUserSession(event);
    setHeader(event, 'Cache-Control', 'private, no-store');
    return suggestedTags(await useDatabase().getInstance() as D1Database, String(getQuery(event).q || '').trim());
});

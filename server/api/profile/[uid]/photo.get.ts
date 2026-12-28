import { publicPhoto } from '../../../repositories/profiles';
import { jpegPrefix } from '~~/shared/profile';

export default defineEventHandler(async event => {
    setHeader(event, 'Cache-Control', 'private, no-store');
    const photo = await publicPhoto(await useDatabase().getInstance() as D1Database, getRouterParam(event, 'uid')!);
    if (!photo?.startsWith(jpegPrefix)) {
        throw createError({ statusCode: 404 });
    }

    setHeader(event, 'Content-Type', 'image/jpeg');
    setHeader(event, 'X-Content-Type-Options', 'nosniff');
    return Uint8Array.from(atob(photo.slice(jpegPrefix.length)), character => character.charCodeAt(0));
});

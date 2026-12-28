import { publicCover } from '../../../repositories/public-prayers';

export default defineEventHandler(async (event) => {
    const db = (await useDatabase().getInstance()) as D1Database;
    const source = await publicCover(db, getRouterParam(event, 'id') || '');
    setHeader(event, 'Cache-Control', 'private, no-store');
    const image = source?.match(/^data:(image\/(?:png|jpeg|gif|webp|avif));base64,/i);
    if (!image?.[1]) {
        throw createError({ statusCode: 404, message: 'No cover image' });
    }

    setHeader(event, 'Content-Type', image[1]);
    setHeader(event, 'X-Content-Type-Options', 'nosniff');
    try {
        return Uint8Array.from(atob(source!.slice(image[0].length)), (char) => char.charCodeAt(0));
    } catch {
        throw createError({ statusCode: 404, message: 'Invalid cover image' });
    }
});

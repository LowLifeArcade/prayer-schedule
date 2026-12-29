import { annotationStore } from '../../../repositories/annotations';
import { validNotes } from '../../../domain/annotations';
export default defineEventHandler(async function annotations(event) {
    setHeader(event, 'Cache-Control', 'private, no-store');
    const { user } = await getUserSession(event);
    const id = getRouterParam(event, 'id');
    const query = getQuery(event);
    const day = Number(query.day);
    if (!user) {
        throw createError({
            statusCode: 401,
        });
    }

    if (!id || !Number.isSafeInteger(day) || day < 1) {
        throw createError({
            statusCode: 400,
        });
    }

    const store = annotationStore((await useDatabase().getInstance()) as D1Database, id, day, user.uid);
    if (!(await store.accessible())) {
        throw createError({
            statusCode: 404,
        });
    }

    if (event.method === 'GET') {
        if (query.public === '1') {
            const published = await store.published();
            return {
                notes: published.slice(0, 200),
                truncated: published.length > 200,
            };
        }

        const row = await store.own();
        return {
            notes: JSON.parse(row?.notes ?? '[]'),
            revision: row?.revision ?? 0,
        };
    }

    assertMethod(event, 'PUT');
    if (((await readRawBody(event, false))?.length ?? 0) > 512000) {
        throw createError({
            statusCode: 413,
        });
    }

    const { notes, revision } = (await readBody(event)) ?? {};
    if (!Number.isSafeInteger(revision) || revision < 0 || !validNotes(notes)) {
        throw createError({
            statusCode: 422,
        });
    }

    const result = await store.save(notes, revision);
    if (!result.meta.changes) {
        throw createError({
            statusCode: 409,
        });
    }

    return {
        revision: revision + 1,
    };
});

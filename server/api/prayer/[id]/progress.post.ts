import { recordProgress } from '../../../repositories/d1-prayer-progress';

export default defineEventHandler(async (event) => {
    const { id } = getRouterParams(event);
    const { user } = await getUserSession(event);
    if (!user || !id) {
        throw createError({ statusCode: 401, message: 'Unauthorized' });
    }

    const { dayNumber = 1, isComplete = true, reset = false } = await readBody(event);
    const day = Number(dayNumber);
    if (typeof reset !== 'boolean' || typeof isComplete !== 'boolean' || !Number.isInteger(day) || day < 1) {
        throw createError({ statusCode: 422, message: 'Invalid progress' });
    }

    const db = (await useDatabase().getInstance()) as D1Database;
    if (!(await recordProgress(db, user.uid, id, day, isComplete, reset))) {
        throw createError({ statusCode: 404, message: 'Prayer or day not found' });
    }

    return { message: 'success', reset, dayNumber: reset ? 1 : day, isComplete: !reset && isComplete };
});

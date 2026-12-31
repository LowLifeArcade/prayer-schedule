import { PrayerNotFoundError, PrayerValidationError } from '../domain/prayer-service';

export function prayerWriteError(error: unknown) {
    if (error instanceof PrayerValidationError || error instanceof PrayerNotFoundError) {
        return createError({
            statusCode: error instanceof PrayerValidationError ? 422 : 404,
            message: error.message,
            data: {
                reason: error.message,
            },
        });
    }

    if (error instanceof Error && /SQLITE_TOOBIG|string or blob too big/i.test(error.message)) {
        return createError({
            statusCode: 413,
            message: 'Prayer too large',
            data: {
                reason: 'This prayer is too large to save. Try smaller images or use image URLs.',
            },
        });
    }

    console.error('Prayer write failed', error);
    return createError({
        statusCode: 500,
        message: 'Could not save prayer',
    });
}

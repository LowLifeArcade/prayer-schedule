import type { H3Event } from 'h3';
import { allowContributorAttempt } from '../repositories/contributor-invitations';

export async function requireContributorAttempt(event: H3Event, db: D1Database, account: string) {
    const ip = getHeader(event, 'cf-connecting-ip') || getRequestIP(event) || 'unknown';
    if (!(await allowContributorAttempt(db, account, ip))) {
        throw createError({
            statusCode: 429,
            statusMessage: 'Too many contributor attempts. Try again later.',
        });
    }
}

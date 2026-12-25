import { describe, expect, it } from 'vitest';
import { nextPrayerReset, prayerDate } from '../../shared/prayer';

describe('2 am prayer day', () => {
    it.each([
        ['2026-01-01', '10', '2025-12-31'],
        ['2026-08-01', '09', '2026-07-31'],
        ['2026-03-08', '10', '2026-03-07'], // First available instant after the missing 02:00.
        ['2026-11-01', '10', '2026-10-31'], // Both 01:00 hours belong to yesterday.
    ])('rolls over just once on %s', (day, hour, previous) => {
        const reset = Date.parse(`${day}T${hour}:00:00Z`);
        expect(prayerDate(new Date(reset - 1))).toBe(previous);
        expect(prayerDate(new Date(reset))).toBe(day);
        expect(nextPrayerReset(new Date(reset - 7200000))).toBe(reset);
        expect(nextPrayerReset(new Date(reset))).toBeGreaterThan(reset);
    });
    it('accepts a different time zone', () => {
        const instant = new Date('2026-08-01T07:00:00Z');
        expect(prayerDate(instant, 'America/New_York')).toBe('2026-08-01');
        expect(prayerDate(instant)).toBe('2026-07-31');
    });
});

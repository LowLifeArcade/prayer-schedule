// Keep the reporting zone explicit so it can later come from a user's settings.
export const prayerTimeZone = 'America/Los_Angeles';
const formatters = new Map<string, Intl.DateTimeFormat>();

export function prayerDate(now: Date, timeZone = prayerTimeZone): string {
    let formatter = formatters.get(timeZone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-US', {
            timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
        });
        formatters.set(timeZone, formatter);
    }

    const parts = Object.fromEntries(formatter.formatToParts(now).map(({ type, value }) => [type, Number(value)]));
    // Subtract a calendar day before 02:00, never a fixed number of elapsed hours.
    const day = Date.UTC(parts.year!, parts.month! - 1, parts.day! - (parts.hour! < 2 ? 1 : 0));
    return new Date(day).toISOString().slice(0, 10);
}

export function nextPrayerReset(now: Date, timeZone = prayerTimeZone): number {
    const today = prayerDate(now, timeZone);
    let low = Math.floor(now.getTime() / 60000);
    let high = low + 26 * 60;
    while (low + 1 < high) {
        const mid = Math.floor((low + high) / 2);
        if (prayerDate(new Date(mid * 60000), timeZone) === today) {
            low = mid;
        }
        else {
            high = mid;
        }
    }

    return high * 60000;
}

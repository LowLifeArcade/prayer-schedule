import { readableBody } from './markdown';
import type { PrayerContentBlock, PrayerSummary } from './types';

export function prayerSearchText(
    body: string,
    blocks: PrayerContentBlock[],
    days: { title: string | null; body: string }[],
) {
    if (!blocks.length) {
        return [body, ...days.flatMap(day => [day.title, readableBody(day)])].filter(Boolean).join('\n');
    }

    return blocks
        .flatMap(function blockText(block) {
            if (block.type === 'dynamic') {
                return [block.showSectionName === false ? '' : block.name, ...block.days.flatMap(day => [day.title, readableBody(day)])];
            }

            if (block.type === 'image') {
                return [block.title, block.alt];
            }

            return [block.title, readableBody(block)];
        })
        .filter(Boolean)
        .join('\n');
}

function normalizeSearch(value: string) {
    return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function filterPrayers<T extends Pick<PrayerSummary, 'title' | 'searchText'>>(prayers: T[], search: string) {
    const query = normalizeSearch(search);
    if (!query) {
        return prayers;
    }

    return prayers.filter(function matchesPrayer(prayer) {
        return normalizeSearch(prayer.title).includes(query) || normalizeSearch(prayer.searchText).includes(query);
    });
}

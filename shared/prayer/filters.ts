import { normalizeTags, validTags, type PrayerMetadata } from './discovery';

export interface PrayerFilter {
    id: string;
    name: string;
    author: string;
    century: number | null;
    tags: string[];
}

export function parseFilter(input: unknown): PrayerFilter | null {
    if (!input || typeof input !== 'object') {
        return null;
    }

    const { id, name, author, century, tags } = input as Record<string, unknown>;
    if (
        typeof id !== 'string' ||
        !/^[a-f0-9-]{36}$/.test(id) ||
        typeof name !== 'string' ||
        !name.trim() ||
        name.length > 40 ||
        typeof author !== 'string' ||
        author.length > 160 ||
        (century !== null &&
            (typeof century !== 'number' || !Number.isInteger(century) || century < 1 || century > 21)) ||
        !validTags(tags) ||
        (!author.trim() && !century && !tags.length)
    ) {
        return null;
    }

    return {
        id,
        name: name.trim(),
        author: author.trim(),
        century,
        tags: normalizeTags(tags),
    };
}

function folded(value: string) {
    return value.trim().toLowerCase();
}

export function matchesFilter(prayer: Partial<PrayerMetadata>, filter: PrayerFilter) {
    const tags = prayer.tags?.map(folded) ?? [];
    return (
        (!filter.author || folded(prayer.author ?? '') === folded(filter.author)) &&
        (!filter.century || prayer.century === filter.century) &&
        filter.tags.every((tag) => tags.includes(folded(tag)))
    );
}

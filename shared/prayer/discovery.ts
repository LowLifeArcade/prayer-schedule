export const descriptionLimit = 280;
export const prayerCategories = [
    'Daily prayers',
    'Novenas',
    'Rosary',
    'Chaplets',
    'Litanies',
    'Marian prayers',
    'Saints',
    'Scripture',
    'Adoration',
    'Intercession',
    'Thanksgiving',
    'Liturgical seasons',
] as const;

export interface PrayerMetadata {
    author: string;
    century: number | null;
    attribution: string;
    tags: string[];
    showDescription: boolean;
    description: string;
    category: string;
    showPreview: boolean;
}

export function tileExcerpt(prayer: PrayerMetadata & { readPreview: string; preview: string }) {
    if (!prayer.showPreview) {
        return '';
    }

    return prayer.readPreview || prayer.preview;
}

export function validTags(value: unknown): value is string[] {
    return (
        Array.isArray(value) &&
        value.length <= 20 &&
        value.every((tag) => typeof tag === 'string' && tag.trim() && tag.length <= 40 && !tag.includes(','))
    );
}

export function normalizeTags(tags: string[]) {
    const unique = new Map<string, string>();
    for (const tag of tags) {
        const name = tag.trim().replace(/\s+/g, ' ');
        if (name && !unique.has(name.toLowerCase())) {
            unique.set(name.toLowerCase(), name);
        }
    }

    return [...unique.values()];
}

export function centuryLabel(value: number) {
    const suffix = ['th', 'st', 'nd', 'rd'][value] || 'th';
    return value + (value === 21 ? 'st' : suffix) + ' century';
}

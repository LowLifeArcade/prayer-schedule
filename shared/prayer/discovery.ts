export const descriptionLimit = 280;
export const prayerCategories = [
    'Daily prayers', 'Novenas', 'Rosary', 'Chaplets', 'Litanies', 'Marian prayers',
    'Saints', 'Scripture', 'Adoration', 'Intercession', 'Thanksgiving', 'Liturgical seasons',
] as const;

export interface PrayerMetadata {
    description: string;
    category: string;
    showPreview: boolean;
}

export function tileExcerpt(prayer: PrayerMetadata & { readPreview: string; preview: string }) {
    if (prayer.description && !prayer.showPreview) {
        return '';
    }

    return prayer.readPreview || prayer.preview;
}

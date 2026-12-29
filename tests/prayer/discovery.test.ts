import { describe, expect, it } from 'vitest';
import { normalizePrayerWritePayload, tileExcerpt } from '../../shared/prayer';
import { buildEditorPrayerPayload, createPrayerEditorState } from '../../app/composables/usePrayerEditor';

describe('public listing metadata', () => {
    it('keeps prayers without metadata readable', () => {
        const prayer = normalizePrayerWritePayload({ title: 'Angelus', body: 'The Angel of the Lord' });
        expect(prayer).toMatchObject({
            category: '',
            description: '',
            showPreview: true,
        });
        expect(tileExcerpt({ ...prayer, readPreview: '' })).toBe('The Angel of the Lord');
    });
    it.each([true, false])('preserves listing fields for multi-day=%s', (isMultiDay) => {
        const state = Object.assign(createPrayerEditorState(), {
            isMultiDay, isPublic: true, description: '  For families  ', category: 'Intercession', showPreview: true,
        });
        const prayer = normalizePrayerWritePayload(buildEditorPrayerPayload(state));
        expect(prayer).toMatchObject({ description: 'For families', category: 'Intercession', showPreview: true });
        expect(tileExcerpt({ ...prayer, readPreview: 'Lord, hear us.' })).toBe('Lord, hear us.');
        expect(tileExcerpt({ ...prayer, showPreview: false, readPreview: 'Lord, hear us.' })).toBe('');
    });
});

it('allows an image-only preview and deduplicates creator tags', () => {
    const prayer = normalizePrayerWritePayload({
        title: 'Angelus',
        body: 'The Angel of the Lord',
        showPreview: false,
        showDescription: false,
        tags: [' Mary ', 'mary', 'Daily   prayer'],
    });
    expect(prayer.tags).toEqual(['Mary', 'Daily prayer']);
    expect(tileExcerpt({
        ...prayer,
        readPreview: prayer.body,
    })).toBe('');
});

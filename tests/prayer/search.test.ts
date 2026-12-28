import { expect, it } from 'vitest';
import { normalizeContentBlocks } from '../../shared/prayer';
import { filterPrayers, prayerSearchText } from '../../shared/prayer/search';

it('matches titles, full bodies beyond the preview and later day text', () => {
    const prayers = [{
        title: 'Morning offering',
        searchText: prayerSearchText('Prayer '.repeat(200) + 'Holy\nSpirit', [], [{
            title: null,
            body: 'Grant us peace',
        }]),
    }];

    expect(filterPrayers(prayers, 'morning')).toEqual(prayers);
    expect(filterPrayers(prayers, ' holy spirit ')).toEqual(prayers);
    expect(filterPrayers(prayers, 'peace')).toEqual(prayers);
    expect(filterPrayers(prayers, 'absent')).toEqual([]);
    expect(filterPrayers(prayers, '  ')).toBe(prayers);
});

it('includes static and later dynamic text without serialized metadata or image URLs', () => {
    const blocks = normalizeContentBlocks([{
        type: 'static',
        body: 'Our Father',
    }, {
        type: 'dynamic',
        days: [{
            dayNumber: 9,
            body: 'Have mercy',
        }],
    }, {
        type: 'image',
        imageUrl: 'https://example.com/icon.jpg',
    }]);

    expect(prayerSearchText(JSON.stringify(blocks), blocks, [])).toBe('Our Father\nHave mercy');
});

import { expect, test } from 'vitest';
import { canonicalTag, catalog, featuredTags, uniqueTags } from '../../shared/profile-tags';
import { parseProfile } from '../../server/domain/profile';

const profile = { name: ' Clare ', picture: '', bio: ' Hello ', tags: ['St.  Thérèse', 'st. thérèse', 'trad'], private: true };

test('normalizes profile text, deduplicates tags and drops extra fields', () => {
    expect(parseProfile({ ...profile, uid: 'other' })).toEqual({
        name: 'Clare', picture: '', bio: 'Hello', tags: ['St. Therese of Lisieux', 'trad'], private: true,
    });
});

test('rejects malformed profile fields and unsafe picture URLs', () => {
    for (const extra of [
        { name: ' ' }, { picture: 'javascript:alert(1)' }, { picture: 'https://user:pass@example.com' },
        { tags: [' '] }, { tags: Array(13).fill('trad') }, { tags: ['a'.repeat(33)] }, { tags: [null] },
        { bio: 'a'.repeat(401) }, { private: 1 },
    ]) expect(parseProfile({ ...profile, ...extra })).toBeNull();
});

test('catalog tags are distinct, unaccented and valid profile entries', () => {
    expect(uniqueTags(catalog)).toEqual(catalog);
    for (const tag of catalog) {
        expect(tag).toMatch(/^[ -~]+$/);
        expect(parseProfile({ ...profile, tags: [tag] })?.tags).toEqual([tag]);
    }

    for (const tag of featuredTags) expect(catalog).toContain(tag);
});

test('saint names and theology variants resolve without changing unrelated custom tags', () => {
    expect(uniqueTags(['St Therese', 'Saint Thérèse of Lisieux', 'St. Therese of Lisieux', 'Neo-Thomist', 'Neothomist']))
        .toEqual(['St. Therese of Lisieux', 'Neothomist']);
    expect(canonicalTag('st teresa of avila')).toBe('St. Teresa of Avila');
    expect(canonicalTag('Café group')).toBe('Café group');
});

test('rejects malformed, oversized and non-JPEG photo uploads', () => {
    for (const picture of [
        'data:image/svg+xml;base64,PHN2Zz4=',
        'data:image/jpeg;base64,/9j/AAAA',
        'data:image/jpeg;base64,/9j/!!!!',
        'data:image/jpeg;base64,/9j/' + 'A'.repeat(160000) + '/9k=',
    ]) expect(parseProfile({ ...profile, picture })).toBeNull();
});

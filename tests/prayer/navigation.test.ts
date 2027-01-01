import { expect, it } from 'vitest';
import { getPrayerBookmark, nextUnprayed, orderedPrayers, showPublicPrayerEdit } from '../../shared/prayer/navigation';

function prayer(pos: number, prayedAt: number | null = null, isDraft = false) {
    return {
        id: String(pos),
        pos,
        isPrayed: prayedAt !== null,
        prayedAt,
        isDraft,
    };
}

it('follows the latest daily mark in custom order, ignoring drafts and already prayed entries', () => {
    const items = [prayer(6), prayer(5, 100), prayer(2, 300), prayer(1), prayer(3, null, true), prayer(4)];
    expect(getPrayerBookmark(items)?.id).toBe('4');
    expect(nextUnprayed(orderedPrayers(items), '4')?.id).toBe('6');
    expect(getPrayerBookmark([prayer(1), prayer(2, 300), prayer(3, 200), prayer(4, 100)])?.id).toBe('1');
});

it('leaves no bookmark before starting, after daily reset or when the list is complete', () => {
    expect(getPrayerBookmark([prayer(1), prayer(2)])).toBeUndefined();
    expect(getPrayerBookmark([prayer(1, 100), prayer(2, 200), prayer(3, null, true)])).toBeUndefined();
    expect(nextUnprayed([prayer(1, 200), prayer(2)], '2')).toBeUndefined();
    expect(nextUnprayed([prayer(1)], 'missing')).toBeUndefined();
});

it.each([
    [true, false, false, true],
    [false, true, false, false],
    [false, true, true, true],
    [false, false, true, false],
])('shows public edit for owner=%s contributor=%s added=%s', (isOwner, isCollaborator, isAdded, expected) => {
    const summary = {
        isOwner,
        isCollaborator,
        isAdded,
    };
    expect(showPublicPrayerEdit(summary)).toBe(expected);
});

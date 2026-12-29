import { expect, it } from 'vitest';
import { matchesFilter, parseFilter } from '../../shared/prayer/filters';

const filter = {
    id: crypto.randomUUID(),
    name: 'Morning',
    author: 'St. Francis',
    century: 13,
    tags: ['Peace', 'Morning'],
};

it('requires every condition and matches whole tags without regard to case', () => {
    const prayer = {
        author: 'st. francis',
        century: 13,
        tags: ['morning', 'peace', 'Creation'],
    };
    expect(matchesFilter(prayer, filter)).toBe(true);
    expect(
        matchesFilter(
            {
                ...prayer,
                tags: ['Peaceful', 'Morning'],
            },
            filter,
        ),
    ).toBe(false);
    expect(
        matchesFilter(
            {
                ...prayer,
                century: null,
            },
            filter,
        ),
    ).toBe(false);
    expect(
        matchesFilter(
            {
                ...prayer,
                author: 'Francis',
            },
            filter,
        ),
    ).toBe(false);
});

it('rejects empty and malformed conditions and normalizes tags', () => {
    expect(
        parseFilter({
            ...filter,
            author: ' ',
            century: null,
            tags: [],
        }),
    ).toBeNull();
    expect(
        parseFilter({
            ...filter,
            century: 22,
        }),
    ).toBeNull();
    expect(
        parseFilter({
            ...filter,
            tags: [' peace ', 'Peace'],
        })?.tags,
    ).toEqual(['peace']);
});

it('accepts optional hex colors without changing filter conditions', () => {
    expect(parseFilter(filter)?.color).toBeUndefined();
    expect(
        parseFilter({
            ...filter,
            color: '#aB1234',
        })?.color,
    ).toBe('#aB1234');

    for (const color of ['red', '#123', '#12345678', null, 123]) {
        expect(
            parseFilter({
                ...filter,
                color,
            }),
        ).toBeNull();
    }
});

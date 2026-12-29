import { expect, test } from 'vitest';
import { makeAnchor, orderReferences } from '../../shared/prayer/annotations';
import { validNotes } from '../../server/domain/annotations';

const text = 'Lord, hear our prayer.';
function note(id: string, ...positions: number[]) {
    return {
        id,
        anchors: positions.map((offset) => makeAnchor('opening', text, offset)),
        body: id,
        shared: false,
    };
}

test('numbers references in reading order independently of note ownership', () => {
    const own = note('mine', 20, 2);
    const other = {
        ...note('other', 10),
        shared: true,
    };
    const blocks = new Map([['opening', text]]);
    expect(orderReferences([own, other], blocks).map((item) => item.note.id)).toEqual(['mine', 'other', 'mine']);
    expect(orderReferences([own], blocks).map((item) => [item.number, item.index])).toEqual([
        [1, 1],
        [2, 0],
    ]);
});
test('moves a link with the prayer and leaves ambiguous or missing passages unresolved', () => {
    const notes = [note('mine', 10)];
    function resolve(body: string) {
        return orderReferences(notes, new Map([['opening', body]])).map((item) => item.offset);
    }

    expect(resolve('New line\n' + text)).toEqual([19]);
    expect(resolve(text.replace('Lord', 'Jesus'))).toEqual([11]);
    expect(resolve('X' + text + text)).toEqual([]);
    expect(resolve('Amen')).toEqual([]);
});
test('rejects duplicate note IDs and invalid sharing flags', () => {
    const entry = note('12345678-1234-1234-1234-123456789012', 3);
    expect(validNotes([entry])).toBe(true);
    expect(validNotes([entry, entry])).toBe(false);
    expect(
        validNotes([
            {
                ...entry,
                shared: 'false',
            },
        ]),
    ).toBe(false);
});

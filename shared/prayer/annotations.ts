export interface Anchor {
    block: string;
    offset: number;
    before: string;
    after: string;
}

export interface Annotation {
    id: string;
    body: string;
    shared: boolean;
    anchors: Anchor[];
}

export function makeAnchor(block: string, text: string, offset: number): Anchor {
    return {
        block,
        offset,
        before: text.slice(Math.max(0, offset - 40), offset),
        after: text.slice(offset, offset + 40),
    };
}

function locate(text: string, anchor: Anchor) {
    const { before, after, offset } = anchor;
    const quote = before + after;
    const start = offset - before.length;
    if (start >= 0 && text.startsWith(quote, start)) {
        return offset;
    }

    const first = text.indexOf(quote);
    if (first >= 0) {
        return first === text.lastIndexOf(quote) ? first + before.length : null;
    }

    const matches = new Set<number>();
    for (const side of ['before', 'after'] as const) {
        const part = anchor[side];
        const index = text.indexOf(part);
        if (part.length >= 6 && index >= 0 && index === text.lastIndexOf(part)) {
            matches.add(index + (side === 'before' ? part.length : 0));
        }
    }

    return matches.size === 1 ? [...matches][0]! : null;
}

export function orderReferences(notes: Annotation[], blocks: Map<string, string>) {
    const order = [...blocks.keys()];
    return notes
        .flatMap((note) =>
            note.anchors.flatMap((anchor, index) => {
                const text = blocks.get(anchor.block);
                const offset = text ? locate(text, anchor) : null;
                if (offset === null) {
                    return [];
                }

                return [
                    {
                        note,
                        index,
                        block: anchor.block,
                        offset,
                    },
                ];
            }),
        )
        .sort(
            (a, b) =>
                order.indexOf(a.block) - order.indexOf(b.block) ||
                a.offset - b.offset ||
                a.note.id.localeCompare(b.note.id),
        )
        .map((item, i) => ({
            ...item,
            number: i + 1,
        }));
}

export type Reference = ReturnType<typeof orderReferences>[number];

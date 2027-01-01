import { expect, it } from 'vitest';
import { blockReference, normalizeContentBlocks, renderContentBlocks, renderSelectedBlocks } from '../../shared/prayer';

const intention = {
    type: 'dynamic',
    id: 'daily',
    name: 'Intention',
    showSectionName: false,
    days: [
        {
            dayNumber: 2,
            title: 'Peace',
            body: '**For peace**',
            markdown: true,
        },
    ],
};

function section(body: string, markdown = true) {
    return {
        type: 'static',
        title: 'Opening',
        body,
        markdown,
    };
}

it('places the selected day or variant once and skips missing days', () => {
    const blocks = normalizeContentBlocks([intention, section('Begin\n{{dynamic:#daily}}\nAmen')]);
    expect(renderContentBlocks(blocks, 2)).toBe('Opening\nBegin\n\nPeace\nFor peace\n\nAmen');
    expect(renderContentBlocks(blocks, 1)).toBe('Opening\nBegin\n\nAmen');
    expect(renderSelectedBlocks(blocks, 2)[1]?.markdown).toBe(true);
});

it('supports repeated named references with unique reader keys', () => {
    const blocks = normalizeContentBlocks([section('{{dynamic:Intention}}\n{{dynamic:Intention}}'), intention]);
    const selected = renderSelectedBlocks(blocks, 2);
    expect(selected.map((block) => block.title)).toEqual(['Opening', 'Peace', 'Peace']);
    expect(new Set(selected.map((block) => block.id)).size).toBe(3);
});

it('leaves plain text, unknown and ambiguous references literal', () => {
    const marker = '{{dynamic:Intention}}';
    const blocks = normalizeContentBlocks([
        section('{{dynamic:#daily}}', false),
        section(marker),
        section('{{dynamic:Missing}}'),
        intention,
        {
            ...intention,
            id: 'another',
        },
    ]);
    expect(renderSelectedBlocks(blocks, 2).map((block) => block.body)).toEqual([
        '{{dynamic:#daily}}',
        marker,
        '{{dynamic:Missing}}',
        '**For peace**',
        '**For peace**',
    ]);
});

it('inserts readable names and reserves IDs for names that cannot identify a section', () => {
    const section = {
        id: 'daily',
        type: 'dynamic' as const,
        title: '',
        name: ' Daily Intention ',
    };
    expect(blockReference(section, [section])).toBe('{{dynamic:Daily Intention}}');
    for (const name of ['', '#reserved', 'A{B}', 'Daily Intention']) {
        const other = {
            ...section,
            id: 'other',
            name,
        };
        expect(blockReference(other, [section, other])).toBe('{{dynamic:#other}}');
    }
});

it('preserves saved order and moves only explicitly referenced sections', () => {
    const closing = {
        ...intention,
        name: 'Closing',
        id: 'closing',
    };
    const blocks = normalizeContentBlocks([section('Begin'), intention, section('End'), closing]);
    expect(renderSelectedBlocks(blocks, 2).map((block) => block.id)).toEqual(['block-1', 'daily', 'block-3', 'closing']);
    const inserted = normalizeContentBlocks([section('{{dynamic:Closing}}'), intention, section('End'), closing]);
    expect(renderSelectedBlocks(inserted, 2).map((block) => block.id)).toEqual(['block-1', 'closing', 'daily', 'block-3']);
});

it('places images and dynamic sections with matching names independently', () => {
    const image = {
        id: 'icon',
        type: 'image' as const,
        title: 'Intention',
        alt: 'Our Lady',
        imageUrl: '/mary.png',
    };
    expect(blockReference(image, [image])).toBe('{{image:Intention}}');
    const blocks = normalizeContentBlocks([
        image,
        section('Begin\n{{image:Intention}}\n{{dynamic:Intention}}\nAmen'),
        intention,
    ]);
    const parts = renderSelectedBlocks(blocks, 2);
    expect(parts.map((part) => part.type)).toEqual(['static', 'image', 'dynamic', 'static']);
    expect(parts[1]).toMatchObject(image);
    expect(renderContentBlocks(blocks, 1)).toBe('Opening\nBegin\n\nIntention\n\nAmen');
});

it('places untitled images by ID and preserves repeated references with distinct keys', () => {
    const image = {
        id: 'icon',
        type: 'image' as const,
        title: '',
        imageUrl: '/mary.png',
        alt: 'Our Lady',
    };
    const marker = blockReference(image, [image]);
    expect(marker).toBe('{{image:#icon}}');
    const blocks = normalizeContentBlocks([section(`Before\n${marker}\nBetween\n${marker}\nAfter`), image]);
    const parts = renderSelectedBlocks(blocks, 1);
    expect(parts.map((part) => part.body)).toEqual(['Before', '', 'Between', '', 'After']);
    expect(new Set(parts.map((part) => part.id)).size).toBe(5);
});

it('shows placed images only on their selected day, including repeated section placements', () => {
    const blocks = normalizeContentBlocks([
        {
            type: 'image',
            id: 'icon',
            title: 'Mary',
            imageUrl: '/mary.png',
        },
        {
            ...intention,
            showSectionName: true,
            days: [
                {
                    dayNumber: 2,
                    markdown: true,
                    body: '{{image:Mary}}\nPrayer\n{{image:#icon}}',
                },
            ],
        },
        section('{{dynamic:Intention}}\n{{dynamic:Intention}}'),
    ]);
    expect(renderContentBlocks(blocks, 1)).toBe('Opening');
    const parts = renderSelectedBlocks(blocks, 2);
    expect(parts.filter((part) => part.imageUrl === '/mary.png')).toHaveLength(4);
    expect(parts.filter((part) => part.name === 'Intention')).toHaveLength(2);
    expect(parts[3]?.body).toBe('Prayer');
    expect(new Set(parts.map((part) => part.id)).size).toBe(parts.length);
});

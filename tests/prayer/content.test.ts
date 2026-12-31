import { describe, expect, it } from 'vitest';
import {
    formatPrayerTitle,
    getFirstContentImageUrl,
    getReadablePreview,
    normalizeContentBlocks,
    parseContentBlocks,
    renderContentBlocks,
    renderSelectedBlocks,
    serializeContentBlocks,
} from '../../shared/prayer';

const input = [
    { id: 'static', type: 'static', title: 'Opening', body: 'In the name of the Father' },
    { id: 'daily', type: 'dynamic', name: 'Daily prayer', days: [{ dayNumber: 2, title: 'Second day', body: 'Pray with hope' }] },
    { id: 'image', type: 'image', title: '', imageUrl: ' https://example.com/mary.jpg ', alt: 'Our Lady' },
];

describe('prayer content', () => {
    it('normalizes, serializes, and parses discriminated blocks', () => {
        const blocks = normalizeContentBlocks([...input, null, { type: 'static', body: '   ' }]);
        expect(blocks).toHaveLength(3);
        expect(parseContentBlocks(serializeContentBlocks(blocks))).toEqual(blocks);
        expect(parseContentBlocks('ordinary prayer text')).toEqual([]);
    });

    it('renders the selected day consistently', () => {
        const blocks = normalizeContentBlocks(input);
        expect(renderContentBlocks(blocks, 2)).toBe('Opening\nIn the name of the Father\n\nDaily prayer\nSecond day\nPray with hope\n\nOur Lady');
        expect(renderSelectedBlocks(blocks, 2)).toHaveLength(3);
        expect(getReadablePreview(serializeContentBlocks(blocks), 'fallback')).toContain('Opening');
    });

    it('appends only a populated day title to the prayer title', () => {
        expect(formatPrayerTitle('Novena', 'Hope')).toBe('Novena — Hope');
        expect(formatPrayerTitle('Novena', '  ')).toBe('Novena');
        expect(formatPrayerTitle('Novena', null)).toBe('Novena');
    });

    it('keeps the dynamic name when the daily section title is omitted', () => {
        const blocks = normalizeContentBlocks([{ type: 'dynamic', name: 'Intention', days: [{ dayNumber: 1, body: 'For peace' }] }]);
        expect(renderSelectedBlocks(blocks, 1)[0]).toMatchObject({ name: 'Intention', title: '', body: 'For peace' });
        expect(renderContentBlocks(blocks, 1)).toBe('Intention\nFor peace');
        expect(renderContentBlocks(blocks, 2)).toBe('');
    });

    it('preserves hidden names for editing but omits them from the reader and preview', () => {
        const blocks = normalizeContentBlocks([{ ...input[1], showSectionName: false }]);
        const saved = parseContentBlocks(serializeContentBlocks(blocks));
        expect(saved[0]).toMatchObject({ name: 'Daily prayer', showSectionName: false });
        expect(renderSelectedBlocks(saved, 2)[0]).toMatchObject({ name: '', title: 'Second day' });
        expect(renderContentBlocks(saved, 2)).toBe('Second day\nPray with hope');
    });

    it('finds images in blocks, markdown, and HTML', () => {
        expect(getFirstContentImageUrl(normalizeContentBlocks(input), '')).toBe('https://example.com/mary.jpg');
        expect(getFirstContentImageUrl([], '![Mary](https://example.com/mary.png)')).toBe('https://example.com/mary.png');
        expect(getFirstContentImageUrl([], '<img src="https://example.com/mary.webp">')).toBe('https://example.com/mary.webp');
    });
});

it('preserves image title references while hiding the heading and keeps older titles visible', () => {
    const image = {
        type: 'image',
        title: 'Mary',
        imageUrl: '/mary.jpg',
        alt: 'Our Lady',
    };
    expect(renderSelectedBlocks(normalizeContentBlocks([image]), 1)[0]?.title).toBe('Mary');
    const blocks = normalizeContentBlocks([
        {
            type: 'static',
            markdown: true,
            body: 'Begin\n{{image:Mary}}\nAmen',
        },
        {
            ...image,
            showImageTitle: false,
        },
    ]);
    const saved = parseContentBlocks(serializeContentBlocks(blocks));
    expect(saved[1]).toMatchObject({
        title: 'Mary',
    });
    expect(renderSelectedBlocks(saved, 1)[1]).toMatchObject({
        title: '',
        alt: 'Our Lady',
        imageUrl: image.imageUrl,
    });
    expect(renderContentBlocks(saved, 1)).toBe('Begin\n\nOur Lady\n\nAmen');
});

import { normalizePrayerWritePayload, renameReferencedBlock, renderContentBlocks } from '../../shared/prayer';
import { describe, expect, it } from 'vitest';
import {
    buildEditorPrayerPayload,
    createEditorContentBlock,
    createPrayerEditorState,
    legacyEditorBlocks,
    syncPrayerEditorDays,
} from '../../app/composables/usePrayerEditor';

describe('prayer editor state', () => {
    it('keeps prayer days and dynamic block days in sync', () => {
        const prayer = createPrayerEditorState();
        prayer.isMultiDay = true;
        prayer.dayCount = 4;
        prayer.contentBlocks.push(createEditorContentBlock('dynamic', 2));
        syncPrayerEditorDays(prayer);
        expect(prayer.days.map((day) => day.dayNumber)).toEqual([1, 2, 3, 4]);
        expect(prayer.contentBlocks[1]?.days).toHaveLength(4);
    });

    it('selects the same variant across dynamic sections and preserves shared text', () => {
        const prayer = createPrayerEditorState();
        prayer.hasVariants = true;
        const opening = createEditorContentBlock('static');
        opening.body = 'Opening';
        const intention = createEditorContentBlock('dynamic');
        const closing = createEditorContentBlock('dynamic');
        intention.days[0]!.body = 'First intention';
        intention.days[1]!.body = 'Second intention';
        closing.days[0]!.body = 'First closing';
        closing.days[1]!.body = 'Second closing';
        prayer.contentBlocks = [opening, intention, closing];

        const payload = normalizePrayerWritePayload(buildEditorPrayerPayload(prayer));
        expect(payload.hasVariants).toBe(true);
        expect(renderContentBlocks(payload.contentBlocks, 2)).toBe('Opening\n\nSecond intention\n\nSecond closing');
    });

    it('builds a multi-day payload from dynamic sections', () => {
        const prayer = createPrayerEditorState();
        prayer.title = 'Novena';
        prayer.isMultiDay = true;
        const block = createEditorContentBlock('dynamic', 2);
        block.days[0]!.body = 'Day one prayer';
        prayer.contentBlocks = [block];
        const payload = buildEditorPrayerPayload(prayer);
        expect(payload.days?.[0]).toMatchObject({ dayNumber: 1, body: 'Day one prayer', contentMode: 'dynamic' });
    });
});

describe('renaming placed content', () => {
    it('updates standalone references across Markdown blocks without changing plain text or unrelated markers', () => {
        const target = createEditorContentBlock('dynamic');
        target.name = 'Hope';
        const first = createEditorContentBlock();
        first.body = '  {{dynamic: Hope }}  \r\n{{dynamic:Hope}}\n{{image:Hope}}';
        const second = createEditorContentBlock();
        second.body = 'Hope {{dynamic:Hope}}\n{{dynamic:Hope}}\n{{dynamic:#stable}}';
        const plain = createEditorContentBlock();
        plain.markdown = false;
        plain.body = '{{dynamic:Hope}}';
        renameReferencedBlock([target, first, second, plain], target, 'Faith & Hope');
        expect(first.body).toBe('  {{dynamic:Faith & Hope}}  \r\n{{dynamic:Faith & Hope}}\n{{image:Hope}}');
        expect(second.body).toBe('Hope {{dynamic:Hope}}\n{{dynamic:Faith & Hope}}\n{{dynamic:#stable}}');
        expect(plain.body).toBe('{{dynamic:Hope}}');
    });

    it('keeps both image placements distinct when titles collide', () => {
        const one = createEditorContentBlock('image');
        one.title = 'Morning';
        const two = createEditorContentBlock('image');
        two.title = 'Evening';
        const text = createEditorContentBlock();
        text.body = '{{image:Morning}}\n{{image:Evening}}';
        const daily = createEditorContentBlock('dynamic', 2);
        daily.days[1]!.markdown = true;
        daily.days[1]!.body = text.body;
        renameReferencedBlock([text, daily, one, two], one, 'Evening');
        expect(daily.days[1]!.body).toBe(text.body);
        expect(text.body).toBe(`{{image:#${one.id}}}\n{{image:#${two.id}}}`);
    });

    it('keeps a placement when clearing a name', () => {
        const target = createEditorContentBlock('dynamic');
        target.name = 'Hope';
        const text = createEditorContentBlock();
        text.body = '{{dynamic:Hope}}';
        renameReferencedBlock([text, target], target, '');
        expect(text.body).toBe(`{{dynamic:#${target.id}}}`);
    });
});

describe('legacy prayer editing', () => {
    const day = {
        title: '',
        thumbnailImageUrl: '',
        imageUrl: '',
    };

    it('keeps literal punctuation and body anchors on older single prayers', () => {
        const blocks = legacyEditorBlocks({
            id: 'single',
            body: '**literal**',
        });
        expect(blocks).toMatchObject([
            {
                id: 'body',
                body: '**literal**',
                markdown: false,
            },
        ]);
    });

    it('matches the reader when a day replaces the shared body or repeats it', () => {
        const prayer = createPrayerEditorState();
        prayer.isMultiDay = true;
        prayer.dayCount = 3;
        prayer.contentBlocks = legacyEditorBlocks({
            id: 'mixed',
            editBody: 'Shared',
            body: 'Replacement',
            days: [
                {
                    ...day,
                    dayNumber: 1,
                    contentMode: 'static',
                    body: 'Replacement',
                },
                {
                    ...day,
                    dayNumber: 2,
                    contentMode: 'dynamic',
                    body: 'Shared',
                },
                {
                    ...day,
                    dayNumber: 3,
                    contentMode: 'dynamic',
                    body: 'Additional',
                },
            ],
        });
        const saved = normalizePrayerWritePayload(buildEditorPrayerPayload(prayer));
        expect(renderContentBlocks(saved.contentBlocks, 1)).toBe('Replacement');
        expect(renderContentBlocks(saved.contentBlocks, 2)).toBe('Shared');
        expect(renderContentBlocks(saved.contentBlocks, 3)).toBe('Shared\n\nAdditional');
    });
});

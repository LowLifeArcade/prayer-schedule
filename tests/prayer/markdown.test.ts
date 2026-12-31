import { expect, it } from 'vitest';
import { editableSection, parsePrayer, readableBody } from '../../shared/prayer/markdown';
import { normalizePrayerWritePayload } from '../../shared/prayer/payload';
import { parseContentBlocks, renderSelectedBlocks } from '../../shared/prayer/content';
import { prayerSearchText } from '../../shared/prayer/search';

it('preserves lines and renders a restricted subset with literal HTML', () => {
    const body =
        '# Prayer\r\n## Verse\n### Response\n\n- **Our** *Father*\n- [large]***Amen***[/large]\n<script>text</script>\n**unfinished';
    const lines = parsePrayer(body);
    expect(lines.map((line) => line.tag)).toEqual(['h1', 'h2', 'h3', 'p', 'li', 'li', 'p', 'p']);
    expect(lines[5]?.runs[0]?.marks).toEqual(['large', 'strong', 'em']);
    expect(
        readableBody({
            body,
            markdown: true,
        }),
    ).toBe('Prayer\nVerse\nResponse\n\nOur Father\nAmen\n<script>text</script>\n**unfinished');
    expect(
        readableBody({
            body,
        }),
    ).toBe(body);
});

it('round trips literal and formatted sections, previews and searchable days', () => {
    const payload = normalizePrayerWritePayload({
        title: 'Prayer',
        contentBlocks: [
            {
                type: 'static',
                id: 'a',
                body: '# Literal *stars*',
            },
            {
                type: 'static',
                id: 'b',
                markdown: true,
                body: '**Our** Father',
            },
            {
                type: 'dynamic',
                id: 'c',
                name: 'Verse',
                days: [
                    {
                        dayNumber: 1,
                        markdown: true,
                        body: '- [small]Holy[/small] Mary',
                    },
                    {
                        dayNumber: 2,
                        body: '- *Literal*',
                    },
                ],
            },
        ],
    });
    const blocks = parseContentBlocks(payload.serializedBody);
    expect(payload.preview).toBe('# Literal *stars*\n\nOur Father\n\nVerse\nHoly Mary');
    expect(prayerSearchText('', blocks, [])).toBe('# Literal *stars*\nOur Father\nVerse\nHoly Mary\n- *Literal*');
    expect(renderSelectedBlocks(blocks, 1).map(readableBody)).toEqual(['# Literal *stars*', 'Our Father', 'Holy Mary']);
    expect(renderSelectedBlocks(blocks, 2).at(-1)?.markdown).toBeUndefined();
});

it('resolves mixed emphasis at either end of a phrase', () => {
    for (const body of ['***Our* Father**', '**Our *Father***', '***Our** Father*', '*Our **Father***']) {
        const runs = parsePrayer(body)[0]!.runs;
        expect(runs.map((run) => run.text).join('')).toBe('Our Father');
        expect(runs.map((run) => run.marks.length)).toEqual(body.startsWith('***') ? [2, 1] : [1, 2]);
    }
});

it('uses only the innermost size and restores the outer size', () => {
    const runs = parsePrayer('[large]Our [small]Father[/small] in heaven[/large]')[0]!.runs;
    expect(runs.map((run) => run.marks)).toEqual([['large'], ['small'], ['large']]);
});

it('respects escaped literal punctuation in converted legacy text', () => {
    const body = String.raw`\# Title
\- Item
\*literal\* \[large]text\[/large] \\`;
    expect(
        readableBody({
            body,
            markdown: true,
        }),
    ).toBe('# Title\n- Item\n*literal* [large]text[/large] \\');
});

it('converts a legacy title once while keeping plain text literal', () => {
    const original = {
        title: 'Faith *and* hope',
        body: '# Literal\n**Text**\n{{image:Mary}}\n- List',
    };
    const edited = editableSection(original);
    expect(edited.title).toBe('');
    expect(edited.markdown).toBe(true);
    expect(readableBody(edited)).toBe(`${original.title}\n${original.body}`);
    expect(editableSection(edited)).toEqual(edited);
});

it('keeps existing Markdown and avoids repeating a matching heading', () => {
    const day = {
        title: 'Hope',
        markdown: true,
        body: '**Amen**',
    };
    expect(editableSection(day, true).body).toBe('### Hope\n**Amen**');
    day.body = '# *Hope*\n**Amen**';
    expect(editableSection(day).body).toBe(day.body);
});

import { readableBody } from './markdown';
import { isPrayerContentEnvelope, isRecord } from './guards';
import type {
    PrayerContentBlock,
    PrayerContentEnvelope,
    PrayerDynamicContentDay,
    PrayerEditorContentBlock,
    SelectedPrayerContentBlock,
} from './types';

function text(value: unknown): string {
    return typeof value === 'string' ? value.trim() : '';
}

function bodyFields(value: Record<string, unknown>) {
    if (value.markdown === true && typeof value.body === 'string') {
        return {
            markdown: true,
            body: value.body.trim() ? value.body : '',
        };
    }

    return {
        body: text(value.body),
    };
}

function normalizeDynamicDays(value: unknown): PrayerDynamicContentDay[] {
    if (!Array.isArray(value)) {
        return [];
    }

    return value
        .filter(isRecord)
        .map((day, index) => ({
            dayNumber: Number(day.dayNumber || index + 1),
            title: text(day.title),
            ...bodyFields(day),
        }))
        .sort((a, b) => a.dayNumber - b.dayNumber);
}

export function normalizeContentBlocks(value: unknown, keepIncomplete = false): PrayerContentBlock[] {
    if (!Array.isArray(value)) {
        return [];
    }

    return value.flatMap((candidate, index): PrayerContentBlock[] => {
        if (!isRecord(candidate)) {
            return [];
        }

        const id = String(candidate.id || `block-${index + 1}`);
        if (candidate.type === 'dynamic') {
            const block: PrayerContentBlock = {
                id,
                type: 'dynamic',
                name: text(candidate.name) || text(candidate.title),
                showSectionName: candidate.showSectionName !== false,
                days: normalizeDynamicDays(candidate.days),
            };
            return keepIncomplete || block.name || block.days.some((day) => day.title || day.body) ? [block] : [];
        }

        if (candidate.type === 'image') {
            const block: PrayerContentBlock = {
                id,
                type: 'image',
                showImageTitle: candidate.showImageTitle !== false,
                title: text(candidate.title),
                imageUrl: text(candidate.imageUrl),
                alt: text(candidate.alt),
            };
            return keepIncomplete || block.imageUrl ? [block] : [];
        }

        const block: PrayerContentBlock = {
            id,
            type: 'static',
            title: text(candidate.title),
            ...bodyFields(candidate),
        };
        return keepIncomplete || block.title || block.body ? [block] : [];
    });
}

export function parseContentBlocks(body: unknown, keepIncomplete = false): PrayerContentBlock[] {
    if (typeof body !== 'string') {
        return [];
    }

    try {
        const value: unknown = JSON.parse(body);
        return isPrayerContentEnvelope(value) ? normalizeContentBlocks(value.blocks, keepIncomplete) : [];
    } catch {
        return [];
    }
}

export function serializeContentBlocks(blocks: PrayerContentBlock[]): string {
    const envelope: PrayerContentEnvelope = {
        kind: 'prayer-content-blocks',
        version: 1,
        blocks,
    };
    return JSON.stringify(envelope);
}

export function variantLabel(number: number, name?: string | null): string {
    return name?.trim() || `Variant ${number}`;
}

export function formatPrayerTitle(title: string, dayTitle?: string | null): string {
    return dayTitle?.trim() ? `${title} — ${dayTitle.trim()}` : title;
}

type ReferenceTarget = {
    id: string;
    type: PrayerContentBlock['type'];
    title?: string;
    name?: string;
};

function referenceLabel(block: ReferenceTarget) {
    return (block.type === 'image' ? block.title : block.name)?.trim() || '';
}

export function blockReference(block: ReferenceTarget, sections: ReferenceTarget[]) {
    const name = referenceLabel(block);
    const unique = sections.filter((item) => item.type === block.type && referenceLabel(item) === name).length === 1;
    if (name && unique && !/^#|[{}\r\n]/.test(name)) {
        return `{{${block.type}:${name}}}`;
    }

    return `{{${block.type}:#${block.id}}}`;
}

const placementLine = /^[ \t]*\{\{(dynamic|image):([^{}\r\n]+)\}\}[ \t]*\r?$/gm;

export function renameReferencedBlock(blocks: PrayerEditorContentBlock[], target: PrayerEditorContentBlock, value: string) {
    const previous = referenceLabel(target);
    const next = value.trim();
    if (target.type === 'static' || previous === next) {
        return;
    }

    const peers = blocks.filter((block) => block.type === target.type && block.id !== target.id);
    const previousUnique = !peers.some((block) => referenceLabel(block) === previous);
    const conflicts = peers.filter((block) => referenceLabel(block) === next);
    if (target.type === 'image') {
        target.title = next;
    } else {
        target.name = next;
    }

    // Resolve both names against their owners before the rename, including a newly ambiguous name.
    const replacements = new Map<string, string>();
    if (previous && previousUnique) {
        replacements.set(previous, blockReference(target, blocks));
    }

    if (next && conflicts.length === 1) {
        replacements.set(next, blockReference(conflicts[0]!, blocks));
    }

    if (!replacements.size) {
        return;
    }

    const entries = blocks.flatMap<PrayerEditorContentBlock | PrayerDynamicContentDay>((block) => {
        if (block.type === 'dynamic' && target.type === 'image') {
            return block.days;
        }

        return block.type === 'static' ? [block] : [];
    });

    for (const block of entries) {
        if (!block.markdown || !block.body.includes(`{{${target.type}:`)) {
            continue;
        }

        block.body = block.body.replace(placementLine, function updateMarker(line, type: string, raw: string) {
            const key = raw.trim();
            const replacement = replacements.get(key);
            if (type !== target.type || key.startsWith('#') || !replacement) {
                return line;
            }

            return line.replace(/\{\{.*\}\}/, () => replacement);
        });
    }
}

// Resolve references before selecting a day so empty days also consume their markers.
export function placeReferencedBlocks(blocks: PrayerContentBlock[], source = blocks) {
    const referencedIds = new Set<string>();
    const targets = source.filter((block) => block.type !== 'static');
    if (!targets.length) {
        return {
            orderedBlocks: blocks,
            referencedIds,
        };
    }

    function resolvePlacement(match: RegExpMatchArray) {
        const key = match[2]!.trim();
        const matches = targets.filter((item) => {
            if (item.type !== match[1]) {
                return false;
            }

            return key.startsWith('#') ? item.id === key.slice(1) : referenceLabel(item) === key;
        });
        return key && matches.length === 1 ? matches[0] : undefined;
    }

    const placed = blocks.map((block): PrayerContentBlock[] => {
        if (block.type !== 'static' || !block.markdown) {
            return [block];
        }

        const parts: PrayerContentBlock[] = [];
        let start = 0;
        for (const match of block.body.matchAll(placementLine)) {
            const section = resolvePlacement(match);
            if (!section) {
                continue;
            }

            const body = block.body.slice(start, match.index).replace(/\r?\n$/, '');
            if (body.trim() || (!start && block.title)) {
                parts.push({
                    ...block,
                    id: start ? `${block.id}:part:${start}` : block.id,
                    title: start ? '' : block.title,
                    body,
                });
            }

            parts.push({
                ...section,
                id: referencedIds.has(section.id) ? `${block.id}:insert:${match.index}` : section.id,
            });
            referencedIds.add(section.id);
            start = match.index + match[0].length + 1;
        }

        if (!start) {
            return [block];
        }

        const body = block.body.slice(start);
        if (body.trim()) {
            parts.push({
                ...block,
                id: `${block.id}:part:${start}`,
                title: '',
                body,
            });
        }

        return parts;
    });

    // An image placed on any day should never fall back to appearing on every day.
    for (const block of blocks) {
        if (block.type !== 'dynamic') {
            continue;
        }

        for (const day of block.days) {
            if (!day.markdown) {
                continue;
            }

            for (const match of day.body.matchAll(placementLine)) {
                const image = resolvePlacement(match);
                if (image?.type === 'image') {
                    referencedIds.add(image.id);
                }
            }
        }
    }

    const orderedBlocks = placed.flatMap((parts, index) => {
        const original = blocks[index]!;
        return original.type !== 'static' && referencedIds.has(original.id) ? [] : parts;
    });

    return {
        orderedBlocks,
        referencedIds,
    };
}

export function renderContentBlocks(blocks: PrayerContentBlock[], dayNumber: number): string {
    return renderSelectedBlocks(blocks, dayNumber)
        .map((block) => {
            if (block.type === 'image') {
                return block.title || block.alt;
            }

            return [block.name, block.title, readableBody(block)].filter(Boolean).join('\n');
        })
        .filter(Boolean)
        .join('\n\n');
}

export function renderSelectedBlocks(
    blocks: PrayerContentBlock[],
    dayNumber: number,
    sectionSource = blocks,
): SelectedPrayerContentBlock[] {
    return placeReferencedBlocks(blocks, sectionSource).orderedBlocks.flatMap((block): SelectedPrayerContentBlock[] => {
        if (block.type === 'dynamic') {
            const day = block.days.find((item) => item.dayNumber === dayNumber);
            const selected = {
                id: block.id,
                type: block.type,
                name: block.showSectionName === false ? '' : block.name,
                title: day?.title || '',
                body: day?.body || '',
                ...(day?.markdown ? {
                    markdown: true,
                } : {}),
            };

            if (!selected.markdown || !selected.body.includes('{{image:')) {
                return selected.title || selected.body ? [selected] : [];
            }

            const images = sectionSource.filter((item) => item.type === 'image');
            const parts = renderSelectedBlocks([{
                ...selected,
                type: 'static',
                title: selected.title || selected.name || '',
            }], dayNumber, images);
            return parts.map((part) => {
                if (part.type === 'image') {
                    return {
                        ...part,
                        id: `${block.id}:image:${part.id}`,
                    };
                }

                const first = part.id === block.id;
                return {
                    ...part,
                    type: 'dynamic',
                    name: first ? selected.name : '',
                    title: first ? selected.title : '',
                };
            });
        }

        if (block.type === 'image') {
            const selected = {
                ...block,
                title: block.showImageTitle === false ? '' : block.title,
                body: '',
            };
            return selected.title || selected.imageUrl ? [selected] : [];
        }

        return block.title || block.body ? [{
            ...block,
        }] : [];
    });
}

export function getFirstContentImageUrl(blocks: PrayerContentBlock[], body: unknown): string | null {
    const imageBlock = blocks.find((block) => block.type === 'image' && block.imageUrl);
    if (imageBlock?.type === 'image') {
        return imageBlock.imageUrl;
    }

    if (typeof body !== 'string') {
        return null;
    }

    const markdownImage = body.match(/!\[[^\]]*]\(([^)\s]+)[^)]*\)/);
    if (markdownImage?.[1]) {
        return markdownImage[1];
    }

    return body.match(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/i)?.[1] || null;
}

export function getReadablePreview(body: unknown, fallback: string, limit = 900): string {
    const blocks = parseContentBlocks(body);
    if (blocks.length) {
        return renderContentBlocks(blocks, 1).substring(0, limit);
    }

    return typeof body === 'string' && body.trim() ? body.substring(0, limit) : fallback;
}

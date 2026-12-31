<template>
    <div class="text-editor">
        <div
            role="group"
            aria-label="Prayer formatting"
            class="format-bar"
        >
            <template v-if="!preview">
                <button
                    type="button"
                    aria-label="Bold"
                    @mousedown.prevent
                    @click="wrap('**')"
                >
                    <strong>B</strong>
                </button>
                <button
                    type="button"
                    aria-label="Italic"
                    @mousedown.prevent
                    @click="wrap('*')"
                >
                    <em>I</em>
                </button>
                <select
                    aria-label="Text size"
                    @change="resize"
                >
                    <option
                        value=""
                        selected
                        disabled
                    >
                        Size
                    </option>
                    <option
                        v-for="size in sizes"
                        :key="size"
                        :value="size"
                    >
                        {{ size }}
                    </option>
                </select>
                <select
                    v-if="sections?.length"
                    aria-label="Insert dynamic section"
                    title="Insert by unique section name. Unnamed or duplicate sections use their ID."
                    @change="insertSection"
                >
                    <option value="" selected disabled>Insert dynamic section</option>
                    <option
                        v-for="(section, index) in sections"
                        :key="section.id"
                        :value="blockReference(section, sections)"
                    >
                        {{ index + 1 }}. {{ section.name.trim() || 'Dynamic section' }}
                    </option>
                </select>
                <select
                    v-if="images?.length"
                    aria-label="Insert image"
                    title="Insert by unique image title. Untitled or duplicate images use their ID."
                    @change="insertSection"
                >
                    <option value="" selected disabled>Insert image</option>
                    <option
                        v-for="(image, index) in images"
                        :key="image.id"
                        :value="blockReference(image, images)"
                    >
                        {{ index + 1 }}. {{ image.title.trim() || image.alt.trim() || 'Image' }}
                    </option>
                </select>
                <button
                    v-for="level in 3"
                    :key="level"
                    type="button"
                    :aria-label="'Heading ' + level"
                    @mousedown.prevent
                    @click="lines('#'.repeat(level))"
                >
                    H{{ level }}
                </button>
                <button
                    type="button"
                    aria-label="Bulleted list"
                    @mousedown.prevent
                    @click="lines('-')"
                >
                    • List
                </button>
                <button
                    type="button"
                    :aria-pressed="!!markdown"
                    title="Toggle Markdown for this section"
                    @click="markdown = !markdown"
                >
                    {{ markdown ? 'Markdown' : 'Plain text' }}
                </button>
            </template>
            <button
                type="button"
                class="preview"
                @click="preview = !preview"
            >
                {{ preview ? 'Edit' : 'Preview' }}
            </button>
        </div>
        <div
            v-if="preview"
            class="sample"
        >
            <template v-if="sectionPreview">
                <label v-if="body.includes('{{dynamic:') && sections?.length">
                    Preview {{ unit }}
                    <select v-model.number="previewDay">
                        <option
                            v-for="number in dayCount"
                            :key="number"
                            :value="number"
                        >
                            {{ number }}
                        </option>
                    </select>
                </label>
                <div
                    v-for="part in sectionPreview"
                    :key="part.id"
                >
                    <h3 v-if="part.name">{{ part.name }}</h3>
                    <h4 v-if="part.title">{{ part.title }}</h4>
                    <img
                        v-if="part.type === 'image' && part.imageUrl"
                        :src="part.imageUrl"
                        :alt="part.alt || part.title || 'Prayer image'"
                        class="preview-image"
                    />
                    <PrayerText
                        v-if="part.body"
                        :body="part.body"
                        :markdown="part.markdown"
                    />
                </div>
                <span v-if="!sectionPreview.length">Nothing to preview yet.</span>
            </template>
            <PrayerText
                v-else-if="body"
                :body="body"
                :markdown="markdown"
            />
            <span v-else>Nothing to preview yet.</span>
        </div>
        <textarea
            v-show="!preview"
            ref="field"
            v-model="body"
            :placeholder="placeholder"
            :aria-label="placeholder"
            @keydown="shortcut"
        />
    </div>
</template>
<script setup lang="ts">
import { escapePrayerText } from '~~/shared/prayer/markdown';
import {
    blockReference,
    normalizeContentBlocks,
    renderSelectedBlocks,
    type PrayerEditorContentBlock,
} from '~~/shared/prayer';

const props = defineProps<{
    placeholder: string;
    sections?: PrayerEditorContentBlock[];
    images?: PrayerEditorContentBlock[];
    unit?: string;
    dayCount?: number;
}>();
const body = defineModel<string>({
    required: true,
});
const markdown = defineModel<boolean>('markdown');
const preview = ref(false);
const previewDay = ref(1);
const sectionPreview = computed(function previewSections() {
    if (!markdown.value || !/\{\{(?:dynamic|image):/.test(body.value)) {
        return null;
    }

    const block = {
        id: 'preview',
        type: 'static' as const,
        title: '',
        body: body.value,
        markdown: true,
    };
    const targets = [...(props.sections ?? []), ...(props.images ?? [])];
    return renderSelectedBlocks([block], previewDay.value, normalizeContentBlocks(targets, true));
});

const field = ref<HTMLTextAreaElement>();
const sizes = ['Small', 'Normal', 'Large', 'XL'];

// Escape literal punctuation when a formatting action converts a plain block.
function sourceText(text: string) {
    return markdown.value ? text : escapePrayerText(text);
}

function selection() {
    const { value, selectionStart, selectionEnd } = field.value!;
    const text = sourceText(value);
    let start = sourceText(value.slice(0, selectionStart)).length;
    let end = sourceText(value.slice(0, selectionEnd)).length;
    while (start < end && /\s/.test(text[start]!)) {
        start++;
    }

    while (end > start && /\s/.test(text[end - 1]!)) {
        end--;
    }

    return {
        text,
        start,
        end,
    };
}

async function replace(start: number, end: number, value: string, offset = 0, length = value.length) {
    const text = sourceText(field.value!.value);
    markdown.value = true;
    body.value = text.slice(0, start) + value + text.slice(end);
    await nextTick();
    field.value?.focus();
    field.value?.setSelectionRange(start + offset, start + offset + length);
}

function insertSection(event: Event) {
    const select = event.target as HTMLSelectElement;
    const { text, start, end } = selection();
    const before = start && text[start - 1] !== '\n' ? '\n' : '';
    const after = text[end] === '\n' ? '' : '\n';
    const value = `${before}${select.value}${after}`;
    select.selectedIndex = 0;
    return replace(start, end, value, value.length, 0);
}

const linePrefix = /^(#{1,3}|[-*]) /;

function formatSelection(start: number, end: number, selected: string, open: string, close: string) {
    const rows = selected.split('\n');
    const value = rows
        .map(function formatRow(row) {
            if (!row && selected) {
                return '';
            }

            const prefix = row.match(linePrefix)?.[0] || '';
            const remainder = row.slice(prefix.length);
            const content = remainder.trim();
            if (!content && row) {
                return row;
            }

            const leading = prefix + remainder.slice(0, remainder.length - remainder.trimStart().length);
            const trailing = remainder.slice(remainder.trimEnd().length);
            if (open.startsWith('*') && hasEmphasis(content, open)) {
                return leading + content.slice(open.length, -close.length) + trailing;
            }

            return leading + open + content + close + trailing;
        })
        .join('\n');

    if (rows.length > 1 || linePrefix.test(selected) || value.length <= selected.length) {
        return replace(start, end, value);
    }

    return replace(start, end, value, open.length, selected.length);
}

function hasEmphasis(text: string, marker: string) {
    if (marker === '*' && text.startsWith('**') && !text.startsWith('***')) {
        return false;
    }

    return text.length >= marker.length * 2 && text.startsWith(marker) && text.endsWith(marker);
}

function wrap(marker: string) {
    const { start, end, text } = selection();
    const selected = text.slice(start, end);
    const before = text.slice(0, start);
    const insideBold = marker === '*' && before.endsWith('**') && !before.endsWith('***') && text.startsWith('**', end);
    if (!insideBold && before.endsWith(marker) && text.startsWith(marker, end)) {
        return replace(start - marker.length, end + marker.length, selected);
    }

    return formatSelection(start, end, selected, marker, marker);
}

function resize(event: Event) {
    const select = event.target as HTMLSelectElement;
    const size = select.value.toLowerCase();
    select.value = '';
    const current = selection();
    const { text } = current;
    let { start, end } = current;
    const previous = text.slice(0, start).match(/\[(small|large|xl)\]$/);
    if (previous && text.startsWith('[/' + previous[1] + ']', end)) {
        start -= previous[0].length;
        end += previous[0].length + 1;
    }

    const content = text.slice(start, end).replace(/(?<!\\)\[\/?(small|large|xl)\]/g, '');
    if (size === 'normal') {
        return replace(start, end, content);
    }

    return formatSelection(start, end, content, '[' + size + ']', '[/' + size + ']');
}

function lines(marker: string) {
    const { start: selectionStart, end: selectionEnd, text } = selection();
    const start = text.slice(0, selectionStart).lastIndexOf('\n') + 1;
    const next = text.indexOf('\n', selectionEnd);
    let end = next < 0 ? text.length : next;
    if (selectionEnd > selectionStart && text[selectionEnd - 1] === '\n') {
        end = selectionEnd - 1;
    }

    const rows = text.slice(start, end).split('\n');
    const remove = rows.every((row) => !row || row.startsWith(marker + ' ')) && rows.some(Boolean);
    const value = rows
        .map(function prefix(row) {
            if (!row && rows.length > 1) {
                return '';
            }

            return (remove ? '' : marker + ' ') + row.replace(linePrefix, '');
        })
        .join('\n');
    if (selectionStart === selectionEnd) {
        return replace(start, end, value, value.length, 0);
    }

    return replace(start, end, value);
}

function shortcut(event: KeyboardEvent) {
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.isComposing) {
        return;
    }

    const key = event.key.toLowerCase();
    if (key === 'b' || key === 'i') {
        event.preventDefault();
        wrap(key === 'b' ? '**' : '*');
    }
}
</script>
<style scoped>
.text-editor {
    min-width: 0;
    width: 100%;
}
.format-bar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin-bottom: 0.6rem;
}
.format-bar :is(button, select) {
    width: auto;
    min-height: 3.6rem;
    padding: 0.4rem 0.85rem;
    border: 1px solid var(--color-border-2);
    border-radius: 0.7rem;
    background: var(--color-surface-2);
    color: var(--color-text);
    font-size: 1.4rem;
    cursor: pointer;
}
.format-bar button:hover {
    border-color: currentColor;
}
.preview {
    margin-left: auto;
}
.preview-image {
    display: block;
    max-width: 100%;
    max-height: 36rem;
    margin: 1rem auto;
    object-fit: contain;
}
.sample {
    white-space: pre-wrap;
    font-size: 2rem;
    line-height: 1.62;
    min-height: 12rem;
    padding: 1rem;
}
textarea {
    width: 100%;
}
</style>

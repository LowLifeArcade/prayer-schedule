<template>
    <div class="prayer-editor-fields">
        <label
            for="title"
            class="title"
        >
            <h4>Title</h4>
            <input
                id="title"
                v-model="prayer.title"
                type="text"
                name="title"
                required
                pattern=".*\S.*"
                :aria-invalid="showTitleWarning || undefined"
                :aria-describedby="showTitleWarning ? 'title-warning' : undefined"
                @invalid.prevent="onInvalidTitle"
            />
            <span
                v-if="showTitleWarning"
                id="title-warning"
                class="title-warning"
                role="alert"
            >
                Please enter a prayer title before saving.
            </span>
        </label>
        <details class="editor-details">
            <summary>Prayer details</summary>
            <PrayerEditorListing :prayer="prayer" />
        </details>
        <template v-if="multiple">
            <details
                class="editor-details"
                :open="prayer.hasVariants"
            >
                <summary>
                    {{ prayer.hasVariants ? 'Variant names and details' : 'Day details' }} ({{ prayer.days.length }})
                </summary>
                <section class="day-media-editor">
                    <p class="editor-hint">These details apply to every dynamic section.</p>
                    <section
                        v-for="day in prayer.days"
                        :key="day.dayNumber"
                        class="day-detail"
                    >
                        <div class="day-detail-header">
                            <h5>{{ prayer.hasVariants ? 'Variant' : 'Day' }} {{ day.dayNumber }}</h5>
                            <button
                                type="button"
                                class="remove-day-btn"
                                :aria-label="`Remove ${unit}`"
                                :disabled="prayer.days.length <= 2"
                                @click="removeDay(day.dayNumber)"
                            >
                                <SvgTrash />
                            </button>
                        </div>
                        <input
                            v-if="prayer.hasVariants"
                            v-model="day.variantName"
                            type="text"
                            placeholder="Variant name"
                            :aria-label="`Variant name ${day.dayNumber}`"
                        />
                        <input
                            v-model="day.title"
                            type="text"
                            :placeholder="`Optional ${unit} title`"
                        />
                        <details class="day-images">
                            <summary>Images</summary>
                            <PrayerEditorToggle v-model="day.useThumbnail" :label="`Use ${unit} thumbnail`" />
                            <template v-if="day.useThumbnail">
                                <input
                                    v-model="day.thumbnailImageUrl"
                                    :type="day.thumbnailImageUrl.startsWith('/') ? 'text' : 'url'"
                                    placeholder="Thumbnail image URL"
                                />
                                <label
                                    class="image-drop compact"
                                    @dragover.prevent
                                    @drop.prevent="onImageDrop($event, (file) => setDayThumbnailImage(day, file))"
                                >
                                    <span>Drop or choose thumbnail image</span>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        @change="onDayThumbnailImageFile(day, $event)"
                                    />
                                </label>
                            </template>
                            <input
                                v-model="day.imageUrl"
                                :type="day.imageUrl.startsWith('/') ? 'text' : 'url'"
                                placeholder="Description image URL"
                            />
                        </details>
                    </section>
                </section>
            </details>
        </template>
        <div class="content-builder">
            <div class="content-builder-header">
                <h4>Prayer Content</h4>
            </div>
            <PrayerEditorToggle
                v-if="multiple && dynamicContentBlocks.length"
                v-model="grouped"
                :label="`Group by ${unit}`"
            />
            <section
                v-for="(block, index) in prayer.contentBlocks"
                :key="block.id"
                class="content-block"
                :class="{ dynamic: block.type === 'dynamic' }"
            >
                <div class="content-block-header">
                    <select
                        v-model="block.type"
                        class="block-type-select"
                        @change="syncBlockType(block)"
                    >
                        <option value="static">{{ multiple ? 'static' : 'section' }}</option>
                        <option
                            v-if="multiple"
                            value="dynamic"
                        >
                            dynamic
                        </option>
                        <option value="image">image</option>
                    </select>
                    <div class="content-block-tools">
                        <PrayerEditorToggle
                            v-if="block.type === 'dynamic'"
                            v-model="block.showSectionName"
                            label="Display section name"
                            role="checkbox"
                        />
                        <PrayerEditorToggle
                            v-else-if="block.type === 'image'"
                            v-model="block.showImageTitle"
                            label="Display image title"
                            role="checkbox"
                        />
                        <div
                            class="move-controls"
                            :tabindex="referencedIds.has(block.id) ? 0 : undefined"
                            :aria-describedby="referencedIds.has(block.id) ? `placement-${index}` : undefined"
                            role="group"
                            aria-label="Section order"
                            @touchend="togglePlacementHint"
                        >
                            <button
                                type="button"
                                aria-label="Move block up"
                                :disabled="referencedIds.has(block.id) || index === movableIndexes[0]"
                                @click="moveOrderedBlock(index, -1)"
                            >
                                <SvgMoveArrow direction="up" />
                            </button>
                            <button
                                type="button"
                                aria-label="Move block down"
                                :disabled="referencedIds.has(block.id) || index === movableIndexes.at(-1)"
                                @click="moveOrderedBlock(index, 1)"
                            >
                                <SvgMoveArrow direction="down" />
                            </button>
                            <span
                                v-if="referencedIds.has(block.id)"
                                :id="`placement-${index}`"
                                role="tooltip"
                            >
                                Markdown controls where this {{ block.type === 'image' ? 'image' : 'section' }} appears. Remove all references to it from your
                                Markdown to use the move arrows.
                            </span>
                        </div>
                        <button
                            type="button"
                            class="remove-block-btn"
                            aria-label="Remove content block"
                            :disabled="prayer.contentBlocks.length <= 1"
                            @click="removeContentBlock(block.id)"
                        >
                            <SvgTrash />
                        </button>
                    </div>
                </div>
                <PrayerEditorSectionName
                    v-if="block.type === 'image'"
                    :model-value="block.title"
                    @update:model-value="renameReferencedBlock(prayer.contentBlocks, block, $event)"
                    image
                />
                <PrayerEditorSectionName
                    v-else-if="block.type === 'dynamic'"
                    :model-value="block.name"
                    @update:model-value="renameReferencedBlock(prayer.contentBlocks, block, $event)"
                />
                <template v-if="block.type === 'dynamic' && !grouped">
                    <section
                        v-for="day in prayer.days.slice(0, visibleCounts[block.id])"
                        :key="day.dayNumber"
                        class="dynamic-day"
                        @focusin="revealed.add(getDynamicDay(block, day.dayNumber))"
                    >
                        <h5>
                            {{ prayer.hasVariants ? variantLabel(day.dayNumber, day.variantName) : `Day ${day.dayNumber}` }}
                            <small v-if="day.title"> · {{ day.title }}</small>
                        </h5>
                        <PrayerEditorDynamicEntry
                            :editor="editor"
                            :block="block"
                            :day="day"
                            :images="images"
                            :unit="unit"
                        />
                    </section>
                    <button
                        type="button"
                        class="add-entry"
                        @click="revealNext(block, $event)"
                    >
                        <SvgPlus size="22" />
                        {{ prayer.hasVariants ? 'Add Variant Section' : 'Add Day Section' }}
                    </button>
                    <small class="editor-hint">
                        {{ nextEntryHint(block) }}
                    </small>
                </template>
                <PrayerTextEditor
                    v-if="block.type === 'static'"
                    v-model="block.body"
                    v-model:markdown="block.markdown"
                    :sections="dynamicContentBlocks"
                    :images="images"
                    :unit="unit"
                    :day-count="prayer.dayCount"
                    :placeholder="multiple ? `This content appears every ${unit}` : 'Prayer text'"
                />
                <div
                    v-else-if="block.type === 'image'"
                    class="image-block-editor"
                    @dragover.prevent
                    @drop.prevent="onImageDrop($event, (file) => setDisplayImage(block, file))"
                >
                    <img
                        v-if="block.imageUrl"
                        class="image-block-preview"
                        :src="block.imageUrl"
                        :alt="block.alt || block.title || 'Prayer image'"
                    />
                    <input
                        v-model="block.imageUrl"
                        :type="block.imageUrl.startsWith('/') ? 'text' : 'url'"
                        placeholder="Image URL"
                    />
                    <input
                        v-model="block.alt"
                        type="text"
                        placeholder="Image description"
                    />
                    <label class="image-drop compact">
                        <span>Drop or choose display image</span>
                        <input
                            type="file"
                            accept="image/*"
                            @change="onDisplayImageFile(block, $event)"
                        />
                    </label>
                </div>
            </section>
            <template v-if="grouped && multiple && dynamicContentBlocks.length">
                <section
                    v-for="day in prayer.days"
                    :key="day.dayNumber"
                    class="day-detail grouped-day"
                >
                    <h5>
                        {{ prayer.hasVariants ? variantLabel(day.dayNumber, day.variantName) : `Day ${day.dayNumber}` }}
                        <small v-if="day.title"> · {{ day.title }}</small>
                    </h5>
                    <section
                        v-for="(block, index) in dynamicContentBlocks"
                        :key="block.id"
                        class="dynamic-day"
                        @focusin="revealed.add(getDynamicDay(block, day.dayNumber))"
                    >
                        <h5>{{ block.name.trim() || `Dynamic section ${index + 1}` }}</h5>
                        <PrayerEditorDynamicEntry
                            :editor="editor"
                            :block="block"
                            :day="day"
                            :images="images"
                            :unit="unit"
                        />
                    </section>
                </section>
                <button
                    type="button"
                    class="add-entry"
                    @click="addDay"
                >
                    <SvgPlus size="22" />
                    {{ prayer.hasVariants ? 'Add variant' : 'Add day' }}
                </button>
            </template>
        </div>
        <div class="content-add-actions">
            <button
                type="button"
                @click="addContentBlock('static')"
            >
                <SvgPlus size="20" />
                Add static section
            </button>
            <button
                v-if="multiple"
                type="button"
                @click="addContentBlock('dynamic')"
            >
                <SvgPlus size="20" />
                Add dynamic section
            </button>
            <button
                type="button"
                @click="addImageContentBlock"
            >
                <SvgPlus size="20" />
                Add image
            </button>
            <label>
                Read image as text
                <input
                    type="file"
                    accept="image/*"
                    @change="onTextImageFile"
                />
            </label>
        </div>
        <p
            v-if="ocrStatus"
            class="import-status"
        >
            {{ ocrStatus }}
        </p>
    </div>
</template>

<script setup lang="ts">
import type { PrayerDynamicContentDay, PrayerEditorContentBlock } from '~~/shared/prayer';
import { normalizeContentBlocks, placeReferencedBlocks, renameReferencedBlock, variantLabel } from '~~/shared/prayer';

const { editor } = defineProps<{ editor: ReturnType<typeof usePrayerEditor> }>();
const unit = computed(() => editor.prayer.hasVariants ? 'variant' : 'day');
const { ocrStatus } = usePrayerImageTools();
const {
    prayer,
    dynamicContentBlocks,
    removeDay,
    addContentBlock,
    addImageContentBlock,
    syncBlockType,
    removeContentBlock,
    moveContentBlock,
    getDynamicDay,
    addDay,
    onImageDrop,
    setDisplayImage,
    setDayThumbnailImage,
    onDisplayImageFile,
    onDayThumbnailImageFile,
    onTextImageFile,
} = editor;

const titleChecked = ref(false);
const showTitleWarning = computed(() => titleChecked.value && !prayer.title.trim());

function onInvalidTitle(event: Event) {
    titleChecked.value = true;
    if (event.target instanceof HTMLInputElement) {
        event.target.focus();
    }
}

const multiple = computed(() => prayer.isMultiDay || prayer.hasVariants);
const images = computed(() => prayer.contentBlocks.filter((block) => block.type === 'image'));
const grouped = ref(false);
const revealed = reactive(new WeakSet<PrayerDynamicContentDay>());
const visibleCounts = computed(function sectionEntryCounts() {
    const counts: Record<string, number> = {};
    for (const block of dynamicContentBlocks.value) {
        let count = 1;
        for (const day of block.days) {
            if (day.title || day.body || revealed.has(day)) {
                count = day.dayNumber;
            }
        }

        counts[block.id] = count;
    }

    return counts;
});

function nextEntryHint(block: PrayerEditorContentBlock) {
    const next = prayer.days[visibleCounts.value[block.id] ?? 1];
    if (!next) {
        return `Adds a new ${unit.value} to the whole prayer.`;
    }

    const label = prayer.hasVariants ? variantLabel(next.dayNumber, next.variantName) : `Day ${next.dayNumber}`;
    return `Opens ${label} in this section.`;
}

async function revealNext(block: PrayerEditorContentBlock, event: MouseEvent) {
    const button = event.currentTarget as HTMLButtonElement;
    const index = visibleCounts.value[block.id] ?? 1;
    if (index >= prayer.days.length) {
        addDay();
    }

    revealed.add(getDynamicDay(block, index + 1));
    await nextTick();
    button.previousElementSibling?.querySelector('textarea')?.focus();
}

const referencedIds = computed(function markdownSections() {
    return placeReferencedBlocks(normalizeContentBlocks(prayer.contentBlocks, true)).referencedIds;
});

const movableIndexes = computed(function orderedIndexes() {
    return prayer.contentBlocks.flatMap((block, index) => referencedIds.value.has(block.id) ? [] : [index]);
});

function togglePlacementHint(event: TouchEvent) {
    const controls = event.currentTarget;
    if (!(controls instanceof HTMLElement) || !controls.hasAttribute('aria-describedby')) {
        return;
    }

    // Suppress the synthetic click so a second tap can dismiss the hint.
    event.preventDefault();
    if (document.activeElement === controls) {
        controls.blur();
        return;
    }

    controls.focus({
        preventScroll: true,
    });
}

function moveOrderedBlock(index: number, direction: number) {
    const indexes = movableIndexes.value;
    const target = indexes[indexes.indexOf(index) + direction];
    if (target !== undefined) {
        moveContentBlock(index, target - index);
    }
}
</script>

<style scoped>
.prayer-editor-fields {
    display: contents;

    label h4,
    .title h4 {
        margin-bottom: 1rem;
    }

    .title-warning {
        display: block;
        margin-top: 0.8rem;
        font-size: 1.5rem;
        font-weight: 700;
        color: color-mix(in srgb, var(--danger) 70%, var(--color-text));
    }

    .title input[aria-invalid='true'] {
        border-color: var(--danger);
    }

    :deep(textarea) {
        field-sizing: content;
        min-height: 50rem;
        resize: none;
    }

    .content-builder,
    .day-media-editor {
        display: grid;
        gap: 1.4rem;
    }

    .image-import-actions,
    .content-add-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 1rem;
    }

    :deep(.image-drop),
    .content-add-actions button,
    .content-add-actions label {
        display: inline-flex;
        gap: 0.6rem;
        align-items: center;
        justify-content: center;
        min-height: 4.8rem;
        padding: 1rem 1.4rem;
        border: 1px dashed var(--color-border-2);
        border-radius: 0.8rem;
        background: var(--color-surface);
        color: var(--color-text);
        cursor: pointer;
        font-size: 1.4rem;
        font-weight: 800;
    }

    :deep(.image-drop.compact) {
        width: 100%;
        min-height: 5.6rem;
    }

    :deep(.image-drop input),
    .content-add-actions input {
        position: absolute;
        width: 1px;
        height: 1px;
        opacity: 0;
        pointer-events: none;
    }

    .import-status {
        color: var(--color-text-muted);
        font-size: 1.4rem;
        font-weight: 700;
    }

    .image-block-editor {
        display: grid;
        gap: 1rem;
    }

    .image-block-preview {
        display: block;
        width: 100%;
        max-height: 28rem;
        border-radius: var(--panel-radius, 0.8rem);
        corner-shape: var(--surface-corner);
        object-fit: contain;
        background: var(--color-surface-2);
    }

    .content-builder-header,
    .content-block-header,
    .day-detail-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
    }

    .content-block,
    .day-detail {
        display: grid;
        gap: 1.2rem;
        padding: 1.6rem;
        border: 1px solid var(--color-border-2);
        border-radius: var(--panel-radius, 0.8rem);
        corner-shape: var(--surface-corner);
        background: var(--color-surface);
    }

    .content-block-header {
        flex-wrap: wrap;
    }

    .move-controls {
        position: relative;
        display: flex;
        gap: inherit;
        margin-left: auto;

        &[tabindex] {
            cursor: not-allowed;

            button {
                pointer-events: none;
            }
        }

        [role='tooltip'] {
            display: none;
            position: absolute;
            bottom: 100%;
            right: 0;
            z-index: 2;
            width: min(28rem, 65vw);
            padding: 1rem 1.2rem;
            border-radius: 0.8rem;
            background: var(--color-text);
            color: var(--color-surface);
            font-size: 1.4rem;
            line-height: 1.4;
        }

        &:focus [role='tooltip'] {
            display: block;
        }

        @media (hover: hover) {
            &:hover [role='tooltip'] {
                display: block;
            }
        }
    }

    .content-block-tools {
        display: flex;
        align-items: center;
        margin-left: auto;
        flex-wrap: wrap;
        gap: 0.8rem;

        .toggle-row {
            width: auto;
            margin-right: 0.8rem;
        }

        button {
            display: grid;
            place-items: center;
            min-width: 4.4rem;
            min-height: 4.4rem;
            border: 1px solid var(--color-border-2);
            border-radius: 0.8rem;
            background: var(--color-surface-2);

            &:disabled {
                cursor: not-allowed;
                opacity: 0.45;
            }
        }
    }

    .block-type-select {
        width: min(100%, 18rem);
        padding: 1.2rem;
        border: 1px solid var(--color-border-2);
        border-radius: 0.8rem;
        background: var(--color-surface-2);
        color: var(--color-text);
    }

    .editor-details > summary {
        padding: 1.4rem 1.6rem;
        border-radius: var(--panel-radius, 1rem);
        background: var(--color-surface-2);
        font-size: 1.7rem;
        font-weight: 700;
        cursor: pointer;
    }

    .editor-details[open] > summary {
        margin-bottom: 1.4rem;
    }

    .day-media-editor {
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 26rem), 1fr));
        align-items: start;

        > p {
            grid-column: 1 / -1;
        }
    }

    .day-images summary {
        cursor: pointer;
        font-weight: 600;
    }

    .day-images > :not(summary) {
        margin-top: 0.8rem;
    }

    .editor-hint {
        color: var(--color-text-muted);
        font-size: 1.4rem;
        overflow-wrap: anywhere;
    }

    .dynamic-day {
        display: grid;
        gap: 0.8rem;
        border-top: 1px solid var(--color-border-2);
        padding-top: 1.4rem;

        :deep(textarea) {
            min-height: 16rem;
        }
    }

    .dynamic-day h5,
    .day-detail h5 {
        font-size: 1.7rem;
        overflow-wrap: anywhere;
    }

    .add-entry {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.8rem;
        min-height: 4.4rem;
        border-radius: 0.8rem;
        border: 1px dashed var(--color-border-2);
        font-weight: 700;
        cursor: pointer;
    }

    .remove-day-btn,
    .remove-block-btn {
        display: grid;
        place-items: center;
        min-width: 4.4rem;
        min-height: 4.4rem;
        border: 1px solid var(--color-border-2);
        border-radius: 0.8rem;
        background: var(--color-surface-2);

        &:disabled {
            cursor: not-allowed;
            opacity: 0.45;
        }
    }

    .error {
        color: var(--danger);
        font-weight: 700;
    }

    .btns {
        display: flex;
        gap: 1rem;
        justify-content: flex-end;
    }

    @media (width < 640px) {
        .day-media-editor {
            grid-template-columns: 1fr;
        }

        .content-builder .content-block,
        .day-media-editor .day-detail {
            gap: 0.8rem;
            padding: 0;
            border: 0;
            border-radius: 0;
            background: transparent;
        }

        .content-block + .content-block::before,
        .day-detail + .day-detail::before {
            content: '';
            height: 1px;
            background: var(--color-border-2);
            margin-block: 0.4rem 1rem;
        }

        .day-detail .toggle-row,
        .content-block .toggle-row,
        .content-block :deep(.image-drop.compact),
        .day-detail :deep(.image-drop.compact),
        .content-block-tools button,
        .day-detail .remove-day-btn {
            min-height: 4.4rem;
            padding: 0;
            border: 0;
            background: transparent;
        }

        .day-detail :deep(.toggle-row input),
        .content-block :deep(.toggle-row input) {
            right: 0;
        }

        .content-block :deep(.image-drop.compact),
        .day-detail :deep(.image-drop.compact) {
            justify-content: flex-start;
            text-decoration: underline;
            text-underline-offset: 0.3rem;
        }

        .content-block :deep(textarea),
        .day-detail :deep(textarea) {
            min-height: 12rem;
        }

        .content-block-tools {
            gap: 0;
        }
    }
}
</style>

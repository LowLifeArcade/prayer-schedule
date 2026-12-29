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
            />
        </label>
        <PrayerEditorListing v-if="prayer.isPublic" :prayer="prayer" />
        <div
            v-if="!prayer.isMultiDay && !prayer.hasVariants"
            class="content-builder"
        >
            <div class="content-builder-header">
                <h4>Prayer Content</h4>
            </div>
            <section
                v-for="(block, index) in prayer.contentBlocks"
                :key="block.id"
                class="content-block"
            >
                <div class="content-block-header">
                    <select
                        v-model="block.type"
                        class="block-type-select"
                        @change="syncBlockType(block)"
                    >
                        <option value="static">section</option>
                        <option value="image">image</option>
                    </select>
                    <div class="content-block-tools">
                        <button
                            type="button"
                            aria-label="Move block up"
                            :disabled="index === 0"
                            @click="moveContentBlock(index, -1)"
                        >
                            <SvgMoveArrow direction="up" />
                        </button>
                        <button
                            type="button"
                            aria-label="Move block down"
                            :disabled="index === prayer.contentBlocks.length - 1"
                            @click="moveContentBlock(index, 1)"
                        >
                            <SvgMoveArrow direction="down" />
                        </button>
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
                <input
                    v-if="block.type === 'static'"
                    v-model="block.title"
                    type="text"
                    placeholder="Optional section title"
                />
                <input
                    v-else
                    v-model="block.title"
                    type="text"
                    placeholder="Optional image title"
                />
                <PrayerTextEditor
                    v-if="block.type === 'static'"
                    v-model="block.body"
                    v-model:markdown="block.markdown"
                    placeholder="Prayer text"
                />
                <div
                    v-else
                    class="image-block-editor"
                    @dragover.prevent
                    @drop.prevent="onImageDrop($event, (file) => setDisplayImage(block, file))"
                >
                    <img
                        v-if="block.imageUrl"
                        class="image-block-preview"
                        :src="block.imageUrl"
                        :alt="block.alt || block.title || `Prayer image ${index + 1}`"
                    />
                    <input
                        v-model="block.imageUrl"
                        type="url"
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
            <button
                type="button"
                class="add-content-block-btn"
                aria-label="Add content block"
                @click="addContentBlock('static')"
            >
                <SvgPlus size="30" />
            </button>
            <div class="content-add-actions">
                <button
                    type="button"
                    @click="addImageContentBlock"
                >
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
        <template v-if="prayer.isMultiDay || prayer.hasVariants">
            <div class="content-builder">
                <div class="content-builder-header">
                    <h4>Prayer Content</h4>
                </div>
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
                            <option value="static">static</option>
                            <option value="dynamic">dynamic</option>
                            <option value="image">image</option>
                        </select>
                        <div class="content-block-tools">
                            <button
                                type="button"
                                aria-label="Move block up"
                                :disabled="index === 0"
                                @click="moveContentBlock(index, -1)"
                            >
                                <SvgMoveArrow direction="up" />
                            </button>
                            <button
                                type="button"
                                aria-label="Move block down"
                                :disabled="index === prayer.contentBlocks.length - 1"
                                @click="moveContentBlock(index, 1)"
                            >
                                <SvgMoveArrow direction="down" />
                            </button>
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
                    <input
                        v-if="block.type === 'static'"
                        v-model="block.title"
                        type="text"
                        placeholder="Optional section title"
                    />
                    <input
                        v-else-if="block.type === 'image'"
                        v-model="block.title"
                        type="text"
                        placeholder="Optional image title"
                    />
                    <input
                        v-else
                        v-model="block.name"
                        type="text"
                        placeholder="Dynamic section name"
                    />
                    <PrayerEditorToggle
                        v-if="block.type === 'dynamic'"
                        v-model="block.showSectionName"
                        label="Show section name"
                        role="checkbox"
                    />
                    <PrayerTextEditor
                        v-if="block.type === 'static'"
                        v-model="block.body"
                        v-model:markdown="block.markdown"
                        :placeholder="`This content appears every ${unit}`"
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
                            type="url"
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
                    <div
                        v-else
                        class="dynamic-placeholder"
                    >
                        {{ getDynamicBlockLabel(block) }}
                    </div>
                </section>
                <button
                    type="button"
                    class="add-content-block-btn"
                    aria-label="Add content block"
                    @click="addContentBlock('static')"
                >
                    <SvgPlus size="30" />
                </button>
                <div class="content-add-actions">
                    <button
                        type="button"
                        @click="addImageContentBlock"
                    >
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
            <section class="day-media-editor">
                <section
                    v-for="day in prayer.days"
                    :key="day.dayNumber"
                    class="day-detail"
                >
                    <div class="day-detail-header">
                        <h4>{{ prayer.hasVariants ? variantLabel(day.dayNumber, day.variantName) : `Day ${day.dayNumber}` }}</h4>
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
                    <section
                        v-for="block in dynamicContentBlocks"
                        :key="block.id"
                        class="dynamic-day"
                    >
                        <span>{{ getDynamicBlockLabel(block) }}</span>
                        <input
                            v-model="getDynamicDay(block, day.dayNumber).title"
                            type="text"
                            placeholder="Optional section title"
                        />
                        <PrayerTextEditor
                            v-model="getDynamicDay(block, day.dayNumber).body"
                            v-model:markdown="getDynamicDay(block, day.dayNumber).markdown"
                            :placeholder="`Content for this ${unit}`"
                        />
                        <label
                            class="image-drop compact"
                            @dragover.prevent
                            @drop.prevent="onImageDrop($event, (file) => addTextFromImage(file, day, block))"
                        >
                            <span>Read image as this {{ unit }}'s text</span>
                            <input
                                type="file"
                                accept="image/*"
                                    @change="onDynamicTextImageFile($event, day, block)"
                            />
                        </label>
                    </section>
                    <PrayerEditorToggle v-model="day.useThumbnail" :label="`Use ${unit} thumbnail`" />
                    <template v-if="day.useThumbnail">
                        <input
                            v-model="day.thumbnailImageUrl"
                            type="url"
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
                        type="url"
                        placeholder="Description image URL"
                    />
                    <button
                        type="button"
                        class="add-dynamic-section-btn"
                        aria-label="Add dynamic section"
                        @click="addContentBlock('dynamic')"
                    >
                        <SvgPlus size="24" />
                    </button>
                </section>
            </section>
        </template>
            </div>
</template>

<script setup lang="ts">
import { variantLabel } from '~~/shared/prayer';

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
    getDynamicBlockLabel,
    onImageDrop,
    setDisplayImage,
    setDayThumbnailImage,
    onDisplayImageFile,
    onDayThumbnailImageFile,
    onTextImageFile,
    onDynamicTextImageFile,
    addTextFromImage,
} = editor;
</script>

<style scoped>
.prayer-editor-fields {
    display: contents;

    label h4,
    .title h4 {
        margin-bottom: 1rem;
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

    .image-drop,
    .content-add-actions button,
    .content-add-actions label {
        display: inline-flex;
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

    .image-drop.compact {
        width: 100%;
        min-height: 5.6rem;
    }

    .image-drop input,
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

    .content-block-tools {
        display: flex;
        flex-wrap: wrap;
        gap: 0.8rem;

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

    .dynamic-placeholder {
        padding: 1.5rem;
        border: 1px dashed var(--color-border-2);
        border-radius: 0.8rem;
        corner-shape: var(--surface-corner);
        color: var(--color-text-muted);
    }

    .dynamic-day {
        display: grid;
        gap: 0.8rem;

        span {
            color: var(--color-text-muted);
            font-size: 1.3rem;
            font-weight: 800;
            text-transform: uppercase;
        }
    }

    .add-content-block-btn,
    .add-dynamic-section-btn,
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

        .content-block .dynamic-placeholder {
            display: none;
        }

        .day-detail .toggle-row,
        .content-block .toggle-row,
        .content-block .image-drop.compact,
        .day-detail .image-drop.compact,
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

        .content-block .image-drop.compact,
        .day-detail .image-drop.compact {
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

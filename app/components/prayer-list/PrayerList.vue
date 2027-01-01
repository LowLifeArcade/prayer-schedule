<template>
<div
    class="prayer-list-shell"
    :data-tags="showTags"
>
    <div
        v-if="listView && displayedPrayers.length"
        class="prayer-columns"
    >
        <span>Prayer</span>
        <span class="row-author">Author</span>
        <span class="row-day">Day / variant</span>
        <span v-if="showTags" class="row-tags">Tags</span>
        <span class="row-status">Today</span>
    </div>
    <VueDraggable
        v-model="displayedPrayers"
        class="prayers"
        :data-view="listView ? 'list' : 'grid'"
        draggable=".prayer-item"
        filter=".ctx-menu, .ctx-menu *"
        :prevent-on-filter="false"
        :disabled="filtered || Boolean(searchQuery.trim())"
        :delay="250"
        :delay-on-touch-only="true"
        :touch-start-threshold="8"
        element="ul"
        @end="onMoved"
    >
        <li
            v-for="item in displayedPrayers"
            :key="item.id"
            class="prayer-item"
            :data-size="listView ? undefined : item.tileSize"
            :data-returning="returnId === String(item.id) || undefined"
        >
            <div
                class="prayer"
                :class="{ 'is-opening': activePrayerTransitionId === String(item.id) }"
                :style="getPrayerTileStyle(item.id)"
            >
                <button
                    v-if="item.isDraft"
                    type="button"
                    class="draft-badge"
                    :aria-label="`Resume draft: ${item.title || 'Untitled prayer'}`"
                    @click="onPrayerClick(item.id, item.currentDayNumber)"
                >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path d="m4 16 12-12a3 3 0 0 1 4 4L8 20l-5 1zM14 6l4 4" />
                    </svg>
                    Draft
                </button>
                <span
                    v-if="item.isPrayed && !listView"
                    class="prayed-badge"
                    aria-label="Prayed"
                    title="Prayed"
                >
                    ✓
                </span>
                <svg
                    v-if="item.markerColor"
                    class="marker-ribbon"
                    width="19" height="26" viewBox="0 0 16 20"
                    :fill="item.markerColor"
                    aria-label="Prayer marker"
                >
                    <path d="M2 1h12v18l-6-4-6 4z" />
                </svg>
                <button
                    v-if="!item.isDraft && bookmark && item.id === bookmark.id"
                    type="button"
                    class="bookmark-badge"
                    :aria-label="`Continue praying: ${item.title}`"
                    title="Open bookmark"
                    @click="onPrayerClick(item.id, bookmark.day)"
                >
                    <svg width="16" height="20" viewBox="0 0 16 20" fill="currentColor" aria-hidden="true">
                        <path d="M2 1h12v18l-6-4-6 4z" />
                    </svg>
                </button>
                <template v-if="listView">
                    <span class="row-author">{{ item.author || '—' }}</span>
                    <span
                        v-if="!item.isDraft"
                        class="row-status"
                        :data-prayed="item.isPrayed"
                    >
                        {{ item.isPrayed ? '✓ Prayed' : 'Not prayed' }}
                    </span>
                    <span
                        v-if="item.isDraft || item.totalDays <= 1"
                        class="row-day"
                    >—</span>
                </template>
                <img
                    v-if="!listView && item.currentDayImageUrl"
                    class="prayer-image"
                    :src="item.currentDayImageUrl"
                    :alt="item.title"
                    @click="onPrayerClick(item.id, item.currentDayNumber)"
                />
                <div class="title">
                    <h3
                        v-if="item.isCollaborator || listView || showTileTitle(item)"
                        @click="onPrayerClick(item.id, item.currentDayNumber)"
                    >
                        <svg
                            v-if="item.isCollaborator"
                            class="contributor-icon"
                            role="img"
                            aria-label="Contributor"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        >
                            <title>You’re a contributor and can edit this prayer</title>
                            <circle cx="8" cy="7" r="4" />
                            <path d="M2 21v-2a5 5 0 0 1 5-5h4M12 22l1-4 7-7 3 3-7 7zM18 13l3 3" />
                        </svg>
                        <template v-if="listView || showTileTitle(item)">
                            {{ item.title || 'Untitled prayer' }}
                        </template>
                    </h3>
                    <span class="ctx-menu-section">
                        <button
                            class="ctx-menu-btn"
                            type="button"
                            aria-label="Prayer actions"
                            :aria-expanded="openMenuId === item.id"
                            @click.stop="toggleMenu(item.id)"
                        >
                            <SvgDots
                                alt=""
                                height="27"
                                width="27"
                            />
                        </button>
                        <div
                            v-if="openMenuId === item.id"
                            class="ctx-menu"
                            role="menu"
                            popover="auto"
                            @vue:mounted="showMenu"
                            @toggle="onMenuToggle($event, item.id)"
                            @click.stop
                        >
                            <div class="tile-options" @pointerdown.stop>
                                <strong>Marker color</strong>
                                <div class="swatches">
                                    <button type="button" aria-label="No marker" :aria-pressed="!item.markerColor"
                                        @click="saveTile(item, item.tileSize, null)">×</button>
                                    <button v-for="(color, name) in prayerColors" :key="name" type="button"
                                        :aria-label="name" :aria-pressed="item.markerColor === color"
                                        :style="{ backgroundColor: color }" @click="saveTile(item, item.tileSize, color)" />
                                    <input type="color" aria-label="Custom marker color" :value="item.markerColor || prayerColors.Blue"
                                        @change="saveTile(item, item.tileSize, ($event.target as HTMLInputElement).value)" />
                                </div>
                                <template v-if="!listView">
                                    <strong>Tile size</strong>
                                    <div class="sizes">
                                        <button v-for="size in ['1x1', '2x1', '1x2', '2x2']" :key="size" type="button"
                                            :aria-pressed="(item.tileSize || '1x1') === size"
                                            @click="saveTile(item, size, item.markerColor ?? null)">
                                            {{ size.replace('x', '×') }}
                                        </button>
                                    </div>
                                </template>
                                <span v-if="tileError" role="alert">Could not save. Try again.</span>
                            </div>
                            <ul>
                                <li role="menuitem" tabindex="0" @click.stop="editTags(item)" @keydown.enter.prevent.stop="editTags(item)">Edit my tags</li>
                                <li
                                    role="menuitem"
                                    tabindex="0"
                                    @click.stop="onPrayerClick(item.id, item.currentDayNumber)"
                                    @keydown.enter.prevent.stop="onPrayerClick(item.id, item.currentDayNumber)"
                                >
                                    {{ item.isDraft ? 'Resume draft' : 'Open' }}
                                </li>
                                <li
                                    v-if="!item.isDraft"
                                    role="menuitem"
                                    tabindex="0"
                                    @click.stop="emit('toggleBookmark', item)"
                                    @keydown.enter.prevent.stop="emit('toggleBookmark', item)"
                                    @keydown.space.prevent.stop="emit('toggleBookmark', item)"
                                >
                                    {{ bookmark?.id === item.id ? 'Remove bookmark' : 'Bookmark prayer' }}
                                </li>
                                <li
                                    v-if="!item.isDraft && !item.hasVariants && item.totalDays > 1"
                                    role="menuitem"
                                    tabindex="0"
                                    @click.stop="openRestartPrayerConfirm(item)"
                                    @keydown.enter.prevent.stop="openRestartPrayerConfirm(item)"
                                >
                                    Restart prayer
                                </li>
                                <li
                                    v-if="!item.isDraft"
                                    role="menuitem"
                                    tabindex="0"
                                    @click.stop="onTogglePrayerProgress(item)"
                                    @keydown.enter.prevent.stop="onTogglePrayerProgress(item)"
                                >
                                    {{ getProgressMenuLabel(item) }}
                                </li>
                                <li
                                    v-if="(item.isOwner || item.isCollaborator) && !item.isDraft"
                                    role="menuitem"
                                    tabindex="0"
                                    @click.stop="onEdit(item.id)"
                                    @keydown.enter.prevent.stop="onEdit(item.id)"
                                >
                                    Edit
                                </li>
                                <li
                                    class="delete danger"
                                    role="menuitem"
                                    tabindex="0"
                                    @click.stop="onDelete(item.id)"
                                    @keydown.enter.prevent.stop="onDelete(item.id)"
                                >
                                    Delete <SvgTrash />
                                </li>
                            </ul>
                        </div>
                    </span>
                </div>
                <div
                    v-if="!listView && (item.showPreview || (item.showDescription && item.description))"
                    class="tile-preview"
                    @click="onPrayerClick(item.id, item.currentDayNumber)"
                >
                    <p>{{ [item.showDescription && item.description, item.showPreview && previewText(item)].filter(Boolean).join('\n') }}</p>
                </div>
                <div
                    v-if="!item.isDraft && item.totalDays > 1"
                    class="day-picker"
                    @click.stop
                >
                    <span>{{ item.hasVariants ? 'Variant' : 'Day' }}</span>
                    <div class="day-options">
                        <button
                            v-for="day in item.days"
                            :key="day.dayNumber"
                            type="button"
                            class="day-option"
                            :class="{
                                variant: item.hasVariants,
                                current: day.dayNumber === item.currentDayNumber,
                                complete: day.isComplete,
                            }"
                            :aria-pressed="day.dayNumber === item.currentDayNumber"
                            @click="onDaySelect(item.id, day.dayNumber)"
                        >
                            <span>{{ item.hasVariants ? variantLabel(day.dayNumber, day.variantName) : day.dayNumber }}</span>
                        </button>
                    </div>
                </div>
                <PrayerTags :tags="item.tags" />
                <span
                    v-if="listView && showTags && !item.tags?.length"
                    class="row-tags"
                >—</span>
            </div>
        </li>
        <li
            v-if="(filtered || searchQuery.trim()) && displayedPrayers.length === 0"
            class="search-empty"
            aria-live="polite"
        >
            <template v-if="searchQuery.trim()">No prayers match “{{ searchQuery }}”.</template>
            <template v-else>No prayers match the selected filters.</template>
        </li>
        <li class="add-prayer-slot">
            <button class="add-prayer" type="button" @click="emit('add')">
                <SvgPlus size="36" aria-hidden="true" />
                Add prayer
            </button>
        </li>
    </VueDraggable>
    <SlideUpPanel :open="Boolean(tagPrayer)" :label="'My tags · ' + tagPrayer?.title" desktop-dialog @close="tagPrayer = null">
        <PrayerTagsInput v-if="tagPrayer" v-model="personalTags" personal />
        <p v-if="tagError" role="alert">Could not save tags. Please try again.</p>
        <div class="tag-actions">
            <button
                type="button"
                class="save-tags"
                :disabled="savingTags"
                @click="saveTags(personalTags)"
            >
                Save tags
            </button>
            <button
                type="button"
                :disabled="savingTags"
                @click="saveTags(null)"
            >
                Restore creator’s tags
            </button>
        </div>
    </SlideUpPanel>
</div>
</template>

<script setup lang="ts">
import type { VNode } from 'vue';
import { VueDraggable } from 'vue-draggable-plus';
import { variantLabel, type PrayerSummary } from '~~/shared/prayer';

const interactionFetch = useInteractionFetch();

const savingTile = ref(false);
const tileError = ref(false);

function showMenu(node: VNode) {
    const menu = node.el as HTMLElement;
    const anchor = menu.previousElementSibling!.getBoundingClientRect();
    tileError.value = false;
    menu.showPopover();
    const left = Math.min(anchor.right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - 8);
    const top = anchor.bottom + menu.offsetHeight + 12 <= window.innerHeight
        ? anchor.bottom + 4
        : Math.min(anchor.top - menu.offsetHeight - 4, window.innerHeight - menu.offsetHeight - 8);
    menu.style.left = Math.max(8, left) + 'px';
    menu.style.top = Math.max(8, top) + 'px';
}

function onMenuToggle(event: Event, id: string) {
    if (!(event.target as HTMLElement).matches(':popover-open') && openMenuId.value === id) {
        openMenuId.value = null;
    }
}

async function saveTile(item: PrayerSummary, tileSize = '1x1', markerColor: string | null) {
    if (savingTile.value) {
        return;
    }

    savingTile.value = true;
    tileError.value = false;
    try {
        await interactionFetch('/api/prayer/' + item.id + '/tile', {
            method: 'PUT',
            body: {
                tileSize,
                markerColor,
            },
        });
        item.tileSize = tileSize;
        item.markerColor = markerColor;
    } catch {
        tileError.value = true;
    } finally {
        savingTile.value = false;
    }
}

const tagPrayer = ref<PrayerSummary | null>(null);
const personalTags = ref<string[]>([]);
const tagError = ref(false);
const savingTags = ref(false);

function editTags(item: PrayerSummary) {
    openMenuId.value = null;
    tagPrayer.value = item;
    personalTags.value = [...(item.tags || [])];
    tagError.value = false;
}

async function saveTags(tags: string[] | null) {
    const item = tagPrayer.value;
    if (!item || savingTags.value) {
        return;
    }

    savingTags.value = true;
    try {
        await interactionFetch('/api/prayer/' + item.id + '/tags', {
            method: 'PUT',
            body: {
                tags,
            },
        });
        emit('tagsSaved');
        if (tagPrayer.value === item) {
            tagPrayer.value = null;
        }
    } catch {
        tagError.value = true;
    } finally {
        savingTags.value = false;
    }
}

function showTileTitle(item: PrayerSummary) {
    const compact = (item.tileSize ?? '1x1') === '1x1';
    return !compact || !item.currentDayImageUrl || item.isDraft || item.showTitleInThumbnail !== false;
}

function previewText(item: PrayerSummary) {
    const text = item.currentDayPreview || item.preview || '';
    return text.trim().replace(/[\r\n]\s*/g, '\n');
}

interface PrayerListActions {
    onMoved: (event: { data?: { id?: string }; newIndex?: number }) => void | Promise<void>;
    toggleMenu: (id: string) => void;
    getTileStyle: (id: string) => Record<string, string>;
    openPrayer: (id: string, dayNumber: number) => void | Promise<void>;
    restartPrayer: (prayer: PrayerSummary) => void;
    toggleProgress: (prayer: PrayerSummary) => void | Promise<void>;
    getProgressLabel: (prayer: PrayerSummary) => string;
    editPrayer: (id: string) => void;
    deletePrayer: (id: string) => void | Promise<void>;
    selectDay: (id: string, dayNumber: number) => void;
}

const { activePrayerTransitionId, actions, bookmark, searchQuery } = defineProps<{
    activePrayerTransitionId?: string | null;
    actions: PrayerListActions;
    bookmark?: { id: string; day: number } | null;
    filtered?: boolean;
    listView?: boolean;
    searchQuery: string;
}>();
const emit = defineEmits<{ tagsSaved: []; add: []; toggleBookmark: [item: PrayerSummary] }>();
const showTags = useTagVisibility();
const displayedPrayers = defineModel<PrayerSummary[]>({
    required: true,
});
const openMenuId = defineModel<string | null>('openMenuId', {
    default: null,
});
const {
    onMoved,
    toggleMenu,
    getTileStyle: getPrayerTileStyle,
    openPrayer: onPrayerClick,
    restartPrayer: openRestartPrayerConfirm,
    toggleProgress: onTogglePrayerProgress,
    getProgressLabel: getProgressMenuLabel,
    editPrayer: onEdit,
    deletePrayer: onDelete,
    selectDay: onDaySelect,
} = actions;
const returnId = useState<string | null>('return-prayer', () => null);
let frame = 0;
let timeout: ReturnType<typeof setTimeout>;

function revealPrayer() {
    if (!returnId.value || !displayedPrayers.value.length) {
        return;
    }

    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(function centerPrayer() {
        document.querySelector('.prayer-item[data-returning]')?.scrollIntoView({
            block: 'center',
        });
        clearTimeout(timeout);
        timeout = setTimeout(function clearHighlight() {
            returnId.value = null;
        }, 8000);
    });
}

onMounted(revealPrayer);
watch(displayedPrayers, revealPrayer, {
    flush: 'post',
});
onBeforeUnmount(function clearReturn() {
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
    returnId.value = null;
});
</script>

<style scoped>
.tag-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 1.2rem;
    margin-top: 2rem;
}

.tag-actions button {
    min-height: 44px;
    padding: 1rem 1.8rem;
    border: 1px solid var(--color-border-2);
    border-radius: 1rem;
    color: var(--color-text);
    background: var(--color-surface);
    font-size: 1.6rem;
    font-weight: 700;
    cursor: pointer;
}

.tag-actions .save-tags {
    background: var(--color-text);
    color: var(--color-surface);
    border-color: var(--color-text);
}

.tag-actions button:enabled:hover {
    box-shadow: 0 0 0 2px var(--color-border-2);
}

.tag-actions button:focus-visible {
    outline: 2px solid var(--color-text);
    outline-offset: 3px;
}

.tag-actions button:disabled {
    opacity: 0.6;
    cursor: wait;
}

@media (width < 480px) {
    .tag-actions button {
        width: 100%;
    }
}

[data-view='list'] .prayer-item[data-returning] .prayer {
    animation: return-to-row 3s ease-out;
}

@keyframes return-to-row {
    0%,
    55% {
        background-color: color-mix(in srgb, var(--color-text) 9%, var(--color-surface));
        box-shadow: inset 3px 0 var(--color-text-muted);
    }
}

[data-view='grid'] .prayer-item[data-returning] .prayer {
    outline: 2px solid currentColor;
    outline-offset: 3px;
}
</style>

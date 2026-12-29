<template>
<div
    class="prayer-list-shell"
>
    <VueDraggable
        v-model="displayedPrayers"
        class="prayers"
        draggable=".prayer-item"
        :disabled="Boolean(searchQuery.trim())"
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
                    v-if="item.isPrayed"
                    class="prayed-badge"
                    aria-label="Prayed"
                    title="Prayed"
                >
                    ✓
                </span>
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
                <img
                    v-if="item.currentDayImageUrl"
                    class="prayer-image"
                    :src="item.currentDayImageUrl"
                    :alt="item.title"
                    @click="onPrayerClick(item.id, item.currentDayNumber)"
                />
                <div
                    class="title"
                    :class="{ 'title-hidden': !item.isDraft && item.showTitleInThumbnail === false }"
                >
                    <h3
                        v-if="item.isDraft || item.showTitleInThumbnail !== false"
                        @click="onPrayerClick(item.id, item.currentDayNumber)"
                    >
                        {{ item.title || 'Untitled prayer' }}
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
                            @click.stop
                        >
                            <ul>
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
                                    v-if="item.isOwner && !item.isDraft"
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
                    class="tile-preview"
                    @click="onPrayerClick(item.id, item.currentDayNumber)"
                >
                    <p>{{ previewText(item) }}</p>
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
            </div>
        </li>
        <li
            v-if="searchQuery.trim() && displayedPrayers.length === 0"
            class="search-empty"
            aria-live="polite"
        >
            No prayers match “{{ searchQuery }}”.
        </li>
        <li class="add-prayer-slot">
            <button class="add-prayer" type="button" @click="emit('add')">
                <SvgPlus size="36" aria-hidden="true" />
                Add prayer
            </button>
        </li>
    </VueDraggable>
</div>
</template>

<script setup lang="ts">
import { VueDraggable } from 'vue-draggable-plus';
import { variantLabel, type PrayerSummary } from '~~/shared/prayer';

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
    searchQuery: string;
}>();
const emit = defineEmits<{ add: []; toggleBookmark: [item: PrayerSummary] }>();
const displayedPrayers = defineModel<PrayerSummary[]>({ required: true });
const openMenuId = defineModel<string | null>('openMenuId', { default: null });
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
.prayer-item[data-returning] .prayer {
    outline: 2px solid currentColor;
    outline-offset: 3px;
}
</style>

<template>
    <div :class="{ 'v-prayers container': !showAddPrayerForm }">
        <div
            v-if="openMenuId != null"
            class="overlay"
            @click="openMenuId = null"
        ></div>
        <div
            v-if="!showAddPrayerForm"
            class="prayer-list-header"
        >
            <PrayerNavigation
                active="home"
                :searchable="loggedIn"
                :search-query="searchQuery"
                :show-mark-all-not-prayed="loggedIn"
                @search="searchQuery = $event"
                @mark-all-not-prayed="onMarkAllCurrentDaysNotPrayed"
            />
            <div
                v-if="loggedIn"
                class="prayer-list-tools"
                role="group"
                aria-label="Prayer list tools"
            >
                <label class="list-search">
                    <svg aria-hidden="true" viewBox="0 0 24 24">
                        <circle cx="10.5" cy="10.5" r="7" />
                        <path d="m16 16 5 5" />
                    </svg>
                    <input v-model="searchQuery" type="search" aria-label="Search prayers" placeholder="Search prayers" />
                </label>
                <button
                    type="button"
                    :disabled="markingAll || !displayedPrayers.some((item) => item.isPrayed)"
                    @click="onMarkAllCurrentDaysNotPrayed"
                >
                    <svg aria-hidden="true" viewBox="0 0 24 24">
                        <path d="M3 4v6h6 M3 10a9 9 0 1 1 2 8" />
                    </svg>
                    Mark all not prayed
                </button>
            </div>
            <div
                v-if="loggedIn && (displayedPrayers.length || filters.length)"
                class="prayer-toolbar"
            >
                <div
                    class="prayer-chips"
                    role="group"
                    aria-label="Prayer shortcuts"
                >
                    <button
                        v-if="bookmarkedPrayer && bookmark"
                        type="button"
                        :title="bookmarkedPrayer.title"
                        @click="onPrayerClick(bookmark.id, bookmark.day)"
                    >
                        <svg
                            aria-hidden="true"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                        >
                            <path d="M6 3h12v18l-6-4-6 4z" />
                        </svg>
                        Go to bookmark
                    </button>
                    <button
                        v-else-if="nextPrayer"
                        type="button"
                        :title="nextPrayer.title"
                        @click="onPrayerClick(nextPrayer.id, nextPrayer.currentDayNumber || 1)"
                    >
                        {{ continuation ? 'Continue praying' : 'Begin praying' }}
                        <span aria-hidden="true">→</span>
                    </button>
                    <span v-else-if="dailyPrayers.length" role="status">
                        <span aria-hidden="true">✓</span>
                        All prayers prayed today
                    </span>
                    <button v-if="previousDate" type="button" :aria-pressed="previousOnly" @click="previousOnly = !previousOnly">
                        Previously prayed · {{ previousDate }}
                    </button>
                    <span v-for="filter in filters" :key="filter.id" class="saved-chip">
                        <button
                            type="button"
                            :aria-pressed="activeFilter?.id === filter.id"
                            @click="activeId = activeId === filter.id ? '' : filter.id"
                        >
                            <FilterColorDot :color="filter.color" />
                            {{ filter.name }}
                        </button>
                        <button type="button" :aria-label="'Edit filter ' + filter.name" @click="editFilter(filter)">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                                <path d="m4 16 13-13 4 4-13 13-5 1zM14 6l4 4" />
                            </svg>
                        </button>
                    </span>
                    <button type="button" aria-label="Create filter" title="Create filter" @click="editFilter(null)">
                        <SvgPlus size="18" aria-hidden="true" />
                    </button>
                    <button v-if="filterError" type="button" @click="retryFilters()">Retry loading filters</button>
                </div>
                <div
                    class="view-switch"
                    role="group"
                    aria-label="Prayer layout"
                >
                    <button
                        type="button"
                        aria-label="Grid view"
                        title="Grid view"
                        :aria-pressed="!listView"
                        @click="listView = false"
                    >
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                        >
                            <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
                        </svg>
                    </button>
                    <button
                        type="button"
                        aria-label="List view"
                        title="List view"
                        :aria-pressed="listView"
                        @click="listView = true"
                    >
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                        >
                            <path d="M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13" />
                        </svg>
                    </button>
                </div>
            </div>
        </div>
        <PrayerFilterEditor v-if="editing && loggedIn" :filter="editing.filter" :prayers="displayedPrayers"
            @close="editing = null" @saved="applySavedFilter" @removed="removeFilter" />
        <HomeGuestView v-if="!loggedIn" />
        <PrayerList
            v-show="loggedIn && !showAddPrayerForm"
            v-model="filteredPrayers"
            :list-view="listView"
            v-model:open-menu-id="openMenuId"
            :active-prayer-transition-id="activePrayerTransitionId"
            :search-query="searchQuery"
            :filtered="Boolean(activeFilter) || (previousOnly && Boolean(previousDate))"
            @tags-saved="refresh()"
            :bookmark="bookmark"
            @toggle-bookmark="onToggleBookmark"
            :actions="prayerListActions"
            @add="openPrayerEditor"
        />
        <PrayerEditorForm
            v-if="loggedIn && showAddPrayerForm"
            creating
            :editor="editor"
            :saving="creatingPrayer"
            :error-message="createErrorMessage"
            @submit="onAddPrayer()"
            @save-draft="onAddPrayer(true)"
            @cancel="requestCancelCreate"
            @back="requestCancelCreate"
            @home="requestCancelCreate"
        />
        <ConfirmModal
            :open="showCancelConfirm"
            title="Discard this prayer?"
            message="The prayer you are creating has not been saved."
            confirm-label="Discard"
            cancel-label="Keep editing"
            @confirm="confirmCancelCreate"
            @cancel="showCancelConfirm = false"
        />
        <ConfirmModal
            :open="Boolean(restartPrayer)"
            title="Restart this prayer?"
            :message="`This clears all prayed days for ${restartPrayer?.title || 'this prayer'} and puts it back on day 1.`"
            confirm-label="Restart"
            cancel-label="Keep progress"
            @confirm="confirmRestartPrayer"
            @cancel="restartPrayer = null"
        />
    </div>
</template>

<script setup lang="ts">
import { filterPrayers } from '~~/shared/prayer/search';
import { getPrayerBookmark, orderedPrayers } from '~~/shared/prayer/navigation';
import type { PrayerSummary } from '~~/shared/prayer';

import { matchesFilter, type PrayerFilter } from '~~/shared/prayer/filters';

const { loggedIn, user } = useUserSession();
const { data: filters, error: filterError, refresh: retryFilters } = await usePrayerFilters();
const activeId = useState('active-prayer-filter', () => '');
const activeFilter = computed(() => filters.value.find(item => item.id === activeId.value));
const editing = ref<{ filter: PrayerFilter | null } | null>(null);

function editFilter(filter: PrayerFilter | null) {
    editing.value = {
        filter,
    };
}

function applySavedFilter(filter: PrayerFilter) {
    const index = filters.value.findIndex(item => item.id === filter.id);
    const updated = [...filters.value];
    updated[index < 0 ? updated.length : index] = filter;
    filters.value = updated;
    activeId.value = filter.id;
    nextTick(() => document.querySelector('.saved-chip [aria-pressed="true"]')?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
    }));
}

function removeFilter(id: string) {
    filters.value = filters.value.filter(item => item.id !== id);
    if (activeId.value === id) {
        activeId.value = '';
    }
}

watch(() => user.value?.uid, () => {
    editing.value = null;
    activeId.value = '';
});

const router = useRouter();
const { ocrStatus, clearOcrStatus, imageFileToDataUrl, imageFileToText } = usePrayerImageTools();
const { activePrayerTransitionId, prefetchPrayerDetail, prefetchPrayerDetails, toPrayerTransitionName } = usePrayerDetailCache();

const { data: prayers, pending, refresh, execute } = await useFetch<PrayerSummary[]>('/api/prayers');
usePrayerReset(function refreshAfterReset() {
    if (loggedIn.value) {
        void refresh();
    }
});

const displayedPrayers = ref<PrayerSummary[]>([]);
const { bookmark, toggleBookmark, clearBookmark } = usePrayerBookmark();
const previousDate = computed(() => displayedPrayers.value.find(item => item.previousDate)?.previousDate);
const previousOnly = useState('previous-prayers-only', () => false);
watch(previousDate, (date) => {
    if (!date) {
        previousOnly.value = false;
    }
});

const visibleBatch = computed(() => {
    const filter = activeFilter.value;
    return displayedPrayers.value.filter(item =>
        (!previousOnly.value || !previousDate.value || item.previousDate) && (!filter || matchesFilter(item, filter))
    );
});
const dailyPrayers = computed(() => orderedPrayers(visibleBatch.value));
const bookmarkedPrayer = computed(() => dailyPrayers.value.find((item) => item.id === bookmark.value?.id));
const continuation = computed(() => getPrayerBookmark(dailyPrayers.value));
const nextPrayer = computed(() => continuation.value ?? dailyPrayers.value.find((item) => !item.isPrayed));
const listView = useCookie<boolean>('prayer-list-view', {
    default: () => false,
    maxAge: 31536000,
});
const searchQuery = ref('');

function sortPrayers(items: PrayerSummary[] = []) {
    return [...items].sort((a, b) => a.pos - b.pos);
}

const filteredPrayers = computed({
    get() {
        return filterPrayers(visibleBatch.value, searchQuery.value);
    },
    set(items: PrayerSummary[]) {
        if (!activeFilter.value && !(previousOnly.value && previousDate.value) && !searchQuery.value.trim()) {
            displayedPrayers.value = items;
        }
    },
});

watch(
    prayers,
    (items) => {
        displayedPrayers.value = sortPrayers(items || []);
    },
    { immediate: true },
);

watch(
    displayedPrayers,
    (items) => {
        if (loggedIn.value) {
            prefetchPrayerDetails(items.filter((item) => !item.isDraft));
        }
    },
    { immediate: true },
);

async function onMoved(e: { data?: { id?: string }; newIndex?: number }) {
    const prayersArr = displayedPrayers.value;
    const movedPrayerId = e.data?.id ?? (e.newIndex == null ? undefined : prayersArr[e.newIndex]?.id);
    const prayeridx = prayersArr.findIndex((p) => p.id === movedPrayerId);

    if (prayeridx === -1) {
        return;
    }

    const nextPrayerPos = prayersArr[prayeridx + 1]?.pos;
    const prevPrayerPos = prayersArr[prayeridx - 1]?.pos;

    let newPos;
    if (nextPrayerPos != null && prevPrayerPos != null) {
        newPos = Math.floor((prevPrayerPos + nextPrayerPos) / 2);
    } else if (nextPrayerPos != null) {
        newPos = nextPrayerPos - 1000;
    } else if (prevPrayerPos != null) {
        newPos = prevPrayerPos + 1000;
    }

    if (newPos == null) {
        return;
    }

    prayersArr[prayeridx]!.pos = newPos;

    await $fetch('/api/prayers', {
        method: 'post',
        body: {
            id: movedPrayerId,
            newPos,
            listName: 'default',
        },
    });

    refresh();
}

const showAddPrayerForm = ref(false);
const showCancelConfirm = ref(false);
const creatingPrayer = ref(false);
const createErrorMessage = ref('');
const editor = usePrayerEditor();
const { reset: resetPrayerEditor, buildPrayerPayload } = editor;

async function openPrayerEditor() {
    createErrorMessage.value = '';
    showAddPrayerForm.value = true;
    await nextTick();
    window.scrollTo(0, 0);
}

function requestCancelCreate() {
    if (!creatingPrayer.value) {
        showCancelConfirm.value = true;
    }
}

const openMenuId = ref<string | null>(null);
const restartPrayer = ref<PrayerSummary | null>(null);

function toggleMenu(id: string) {
    openMenuId.value = openMenuId.value === id ? null : id;
}

function closeMenu() {
    openMenuId.value = null;
}

function getPrayerTileStyle(prayerId: string) {
    const id = String(prayerId);

    return {
        viewTransitionName: activePrayerTransitionId.value === id ? toPrayerTransitionName(id) : 'none',
    };
}

async function onPrayerClick(prayerId: string, dayNumber: number) {
    closeMenu();
    if (displayedPrayers.value.find((item) => item.id === prayerId)?.isDraft) {
        await router.push(`/prayer/${prayerId}/edit`);
        return;
    }

    const routeLocation = {
        name: 'prayer-prayerId',
        params: {
            prayerId,
        },
        query: dayNumber ? { day: dayNumber } : undefined,
    };

    function navigate() {
        return router.push(routeLocation);
    }

    activePrayerTransitionId.value = String(prayerId);
    prefetchPrayerDetail(prayerId, dayNumber).catch((error) => {
        console.warn('Could not prefetch prayer detail before navigation', { error, prayerId, dayNumber });
    });

    if (import.meta.client && document.startViewTransition) {
        try {
            await document.startViewTransition(navigate).finished;
            return;
        } finally {
            activePrayerTransitionId.value = null;
        }
    }

    try {
        await navigate();
    } finally {
        window.setTimeout(() => {
            activePrayerTransitionId.value = null;
        }, 420);
    }
}

function onDaySelect(prayerId: string, dayNumber: number) {
    onPrayerClick(prayerId, dayNumber);
}

function getProgressMenuLabel(item: PrayerSummary) {
    return item.isPrayed ? 'Mark not prayed' : 'Mark prayed';
}

async function setPrayerCurrentDayProgress(item: PrayerSummary, isComplete: boolean) {
    await $fetch(`/api/prayer/${item.id}/progress`, {
        method: 'post',
        body: {
            dayNumber: item.prayedDayNumber || item.currentDayNumber || 1,
            isComplete,
        },
    });
}

function onToggleBookmark(item: PrayerSummary) {
    closeMenu();
    if (bookmark.value?.id === item.id) {
        clearBookmark(item.id);
        return;
    }

    toggleBookmark(item.id, item.currentDayNumber || 1);
}

async function onTogglePrayerProgress(item: PrayerSummary) {
    const shouldComplete = !item.isPrayed;

    closeMenu();
    await setPrayerCurrentDayProgress(item, shouldComplete);
    if (shouldComplete) {
        clearBookmark(item.id, item.currentDayNumber || 1);
    }

    await refresh();
}

function openRestartPrayerConfirm(item: PrayerSummary) {
    restartPrayer.value = item;
    closeMenu();
}

async function confirmRestartPrayer() {
    const item = restartPrayer.value;
    restartPrayer.value = null;

    if (!item) {
        return;
    }

    await $fetch(`/api/prayer/${item.id}/progress`, {
        method: 'post',
        body: {
            reset: true,
        },
    });
    await refresh();
}

const markingAll = ref(false);

async function onMarkAllCurrentDaysNotPrayed() {
    if (markingAll.value) {
        return;
    }

    closeMenu();
    const items = displayedPrayers.value.filter((item) => item.isPrayed);
    markingAll.value = true;
    try {
        await Promise.all(items.map((item) => setPrayerCurrentDayProgress(item, false)));
    } finally {
        markingAll.value = false;
        await refresh();
    }
}

function onEdit(prayerId: string) {
    closeMenu();
    const prayer = displayedPrayers.value.find((item) => item.id === prayerId);
    const dayNumber = prayer?.currentDayNumber || 1;
    const returnTo = dayNumber > 1 ? `/prayer/${prayerId}?day=${dayNumber}` : `/prayer/${prayerId}`;

    router.push({
        path: `/prayer/${prayerId}/edit`,
        query: { returnTo },
    });
}

async function onAddPrayer(isDraft = false) {
    if (creatingPrayer.value) {
        return;
    }

    creatingPrayer.value = true;
    createErrorMessage.value = '';
    try {
        const payload = { ...buildPrayerPayload(), isDraft };
        await $fetch('/api/prayer', {
            method: 'post',
            body: payload,
        });
        searchQuery.value = '';
        previousOnly.value = false;
        showAddPrayerForm.value = false;
        resetPrayerEditor();
        refresh();
    } catch (error) {
        console.error({ error });
        createErrorMessage.value = isDraft ? 'Could not save this draft.' : 'Could not create this prayer.';
    } finally {
        creatingPrayer.value = false;
    }
}

function confirmCancelCreate() {
    showCancelConfirm.value = false;
    showAddPrayerForm.value = false;
    resetPrayerEditor();
    clearOcrStatus();
}

async function onDelete(id: string) {
    try {
        await $fetch('/api/prayer', {
            method: 'delete',
            query: {
                id,
            },
        });

        clearBookmark(id);
        prayers.value = (prayers.value || []).filter((prayer) => prayer.id !== id);
        displayedPrayers.value = displayedPrayers.value.filter((prayer) => prayer.id !== id);
    } catch (error) {
        console.log({ error });
    }

    closeMenu();
    await refresh();
}

const prayerListActions = {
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
};

</script>

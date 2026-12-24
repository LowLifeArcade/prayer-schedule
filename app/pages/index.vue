<template>
    <div :class="{ 'v-prayers container': !showAddPrayerForm }">
        <div
            v-if="openMenuId != null"
            class="overlay"
            @click="openMenuId = null"
        ></div>
        <PrayerNavigation
            v-if="!showAddPrayerForm"
            active="home"
            :searchable="loggedIn"
            :search-query="searchQuery"
            :show-mark-all-not-prayed="loggedIn"
            @search="searchQuery = $event"
            @mark-all-not-prayed="onMarkAllCurrentDaysNotPrayed"
        />
        <HomeGuestView v-if="!loggedIn" />
        <div
            v-if="loggedIn && !showAddPrayerForm"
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
                :disabled="markingAll || !displayedPrayers.some(isCurrentDayComplete)"
                @click="onMarkAllCurrentDaysNotPrayed"
            >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="M3 4v6h6 M3 10a9 9 0 1 1 2 8" />
                </svg>
                Mark all not prayed
            </button>
        </div>
        <PrayerList
            v-show="loggedIn && !showAddPrayerForm"
            v-model="filteredPrayers"
            v-model:open-menu-id="openMenuId"
            :active-prayer-transition-id="activePrayerTransitionId"
            :search-query="searchQuery"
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
import type { PrayerSummary } from '~~/shared/prayer';

const { loggedIn } = useUserSession();
const router = useRouter();
const { ocrStatus, clearOcrStatus, imageFileToDataUrl, imageFileToText } = usePrayerImageTools();
const { activePrayerTransitionId, prefetchPrayerDetail, prefetchPrayerDetails, toPrayerTransitionName } = usePrayerDetailCache();

const { data: prayers, pending, refresh, execute } = await useFetch<PrayerSummary[]>('/api/prayers');
const displayedPrayers = ref<PrayerSummary[]>([]);
const searchQuery = ref('');
const sortPrayers = (items: PrayerSummary[] = []) => [...items].sort((a, b) => a.pos - b.pos);
const filteredPrayers = computed({
    get() {
        const query = searchQuery.value.trim().toLocaleLowerCase();
        return query ? displayedPrayers.value.filter((prayer) => prayer.title.toLocaleLowerCase().includes(query)) : displayedPrayers.value;
    },
    set(items: PrayerSummary[]) {
        if (!searchQuery.value.trim()) {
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
    if (!creatingPrayer.value) showCancelConfirm.value = true;
}

const openMenuId = ref<string | null>(null);
const restartPrayer = ref<PrayerSummary | null>(null);

const toggleMenu = (id: string) => {
    openMenuId.value = openMenuId.value === id ? null : id;
};

const closeMenu = () => (openMenuId.value = null);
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
    const navigate = () => router.push(routeLocation);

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

function isCurrentDayComplete(item: PrayerSummary) {
    const currentDayNumber = Number(item.currentDayNumber || 1);
    const currentDay = item.days?.find((day) => Number(day.dayNumber) === currentDayNumber);

    return currentDay?.isComplete ?? item.isPrayed;
}

function getProgressMenuLabel(item: PrayerSummary) {
    return isCurrentDayComplete(item) ? 'Mark not prayed' : 'Mark prayed';
}

async function setPrayerCurrentDayProgress(item: PrayerSummary, isComplete: boolean) {
    await $fetch(`/api/prayer/${item.id}/progress`, {
        method: 'post',
        body: {
            dayNumber: item.currentDayNumber || 1,
            isComplete,
        },
    });
}

async function onTogglePrayerProgress(item: PrayerSummary) {
    const shouldComplete = !isCurrentDayComplete(item);

    closeMenu();
    await setPrayerCurrentDayProgress(item, shouldComplete);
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
    if (markingAll.value) return;
    closeMenu();
    const items = displayedPrayers.value.filter(isCurrentDayComplete);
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
    if (creatingPrayer.value) return;
    creatingPrayer.value = true;
    createErrorMessage.value = '';
    try {
        const payload = { ...buildPrayerPayload(), isDraft };
        await $fetch('/api/prayer', {
            method: 'post',
            body: payload,
        });
        searchQuery.value = '';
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

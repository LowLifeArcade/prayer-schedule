<template>
    <NuxtPage v-if="isEditing" />
    <div
        v-else-if="data?.id"
        class="v-prayer"
        :class="{
            'is-scrolling': isScrolling,
            'hide-bottom-bar': hideBottomBar,
        }"
    >
        <PrayerTopBar
            :title="readerTitle"
            back-on-title
            searchable
            :search-query="prayerSearchQuery"
            :search-match-count="prayerSearchMatches.length"
            :active-search-match="activeSearchMatch"
            @back="onBack"
            @home="router.push('/')"
            @search="searchPrayerText"
            @previous-search-match="movePrayerSearchMatch(-1)"
            @next-search-match="movePrayerSearchMatch(1)"
        >
            <template #reader-position>
                <PrayerOverview
                    :items="readerPrayers"
                    :prayer-id="prayerId"
                />
            </template>
            <template #bookmark>
                <button
                    v-if="data.isAdded && !data.isDraft"
                    type="button"
                    class="prayer-bookmark-trigger"
                    :aria-pressed="isBookmarked"
                    :aria-label="isBookmarked ? 'Remove bookmark' : 'Bookmark this place'"
                    :title="isBookmarked ? 'Remove bookmark' : 'Bookmark this place'"
                    @click="bookmarkHere"
                >
                    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
                        <path
                            d="M6 3h12v18l-6-4-6 4z"
                            :fill="isBookmarked ? 'currentColor' : 'none'"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linejoin="round"
                        />
                    </svg>
                </button>
            </template>
            <template #reader-actions>
                <PrayerDetailsTrigger @click="detailsDialog.showModal()" />
            </template>
        </PrayerTopBar>

        <button
            v-for="direction in ['previous', 'next']"
            v-show="neighbors[direction]"
            :key="direction"
            type="button"
            class="prayer-step"
            :class="direction"
            :aria-label="direction === 'previous' ? 'Previous prayer' : 'Next prayer'"
            :title="neighbors[direction]?.title"
            @click="move(direction)"
        >
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M9 5l7 7-7 7" />
            </svg>
        </button>

        <main
            class="prayer-shell container"
            @touchstart.passive="onTouchStart"
            @touchend.passive="onTouchEnd"
            @touchcancel="cancelSwipe"
        >
            <p
                v-if="wakeLockFailed"
                role="status"
            >
                This device couldn’t keep the screen awake.
            </p>
            <section class="prayer-hero">
                <div class="hero-copy">
                    <p class="eyebrow">{{ dayLabel }}</p>
                    <div class="hero-title">
                        <h1>{{ readerTitle }}</h1>
                        <div class="hero-tools">
                            <span
                                v-if="isSelectedDayComplete"
                                class="prayed-check"
                                role="img"
                                aria-label="Prayed today"
                                title="Prayed today"
                            >✓</span>
                            <PrayerDetailsTrigger @click="detailsDialog.showModal()" />
                            <button
                                type="button"
                                class="close-prayer"
                                aria-label="Close prayer"
                                title="Close prayer"
                                @click="router.push('/')"
                            >
                                <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M5 5l14 14M19 5 5 19" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                                </svg>
                            </button>
                        </div>
                    </div>
                    <p
                        v-if="data?.totalDays > 1 && !data.hasVariants"
                        class="progress-note"
                    >
                        {{ progressLabel }}
                    </p>
                </div>
                <div
                    v-if="data?.totalDays > 1"
                    class="day-controls"
                >
                    <div class="day-picker">
                        <span>{{ unit }}</span>
                        <div class="day-options">
                            <button
                                v-for="day in data.days"
                                :key="day.dayNumber"
                                type="button"
                                class="day-option"
                                :class="{
                                    variant: data.hasVariants,
                                    current: day.dayNumber === selectedDayNumber,
                                    complete: day.isComplete,
                                }"
                                :aria-pressed="day.dayNumber === selectedDayNumber"
                                :aria-label="data.hasVariants ? undefined : `Open day ${day.dayNumber}`"
                                @click="onDayChange(day.dayNumber)"
                            >
                                {{ data.hasVariants ? variantLabel(day.dayNumber, day.variantName) : day.dayNumber }}
                            </button>
                        </div>
                    </div>
                </div>
            </section>

            <figure
                v-if="data?.selectedDayImageUrl"
                class="image-wrap"
            >
                <img
                    class="description-image"
                    :src="data.selectedDayImageUrl"
                    :alt="data.selectedDayTitle || data.title"
                />
            </figure>

            <PrayerAnnotations
                :key="JSON.stringify([prayerId, data.selectedDayNumber, user?.uid])"
                v-slot="{ markers, editing }"
                :prayer-id="String(prayerId)"
                :day="Number(data.selectedDayNumber)"
                :blocks="data.selectedBlocks"
                :body="data.body"
                :day-body="data.selectedDayBody"
            >
                <article
                    @touchstart="editing && $event.stopPropagation()"
                    :data-annotating="editing || undefined"
                    class="prayer-card"
                    :class="{ 'from-prayer-tile': activePrayerTransitionId === String(prayerId) }"
                    :style="prayerCardStyle"
                >
                    <div
                        v-if="data?.selectedBlocks?.length"
                        class="prayer-content"
                    >
                        <section
                            v-for="block in data.selectedBlocks"
                            :key="block.id"
                            class="prayer-section"
                            :class="{ dynamic: block.type === 'dynamic' }"
                        >
                            <h2 v-if="block.name" class="section-name">{{ block.name }}</h2>
                            <component
                                :is="block.name ? 'h3' : 'h2'"
                                v-if="block.title"
                                class="section-title"
                            >
                                {{ block.title }}
                            </component>
                            <img
                                v-if="block.type === 'image' && block.imageUrl"
                                class="content-image"
                                :src="block.imageUrl"
                                :alt="block.alt || block.title || data.title"
                            />
                            <PrayerText
                                v-if="block.body"
                                :body="block.body"
                                :data-passage="block.id"
                                :markers="markers.get(block.id)"
                                :markdown="block.markdown"
                            />
                        </section>
                    </div>
                    <PrayerText
                        v-else
                        class="prayer-body"
                        data-passage="body"
                        :markers="markers.get('body')"
                        :body="data.body || ''"
                    />

                    <section
                        v-if="data?.selectedDayBody && !data?.selectedBlocks?.length"
                        class="day-content"
                    >
                        <PrayerText
                            data-passage="day"
                            :markers="markers.get('day')"
                            :body="data.selectedDayBody"
                        />
                    </section>
                </article>

                <PrayerDailyProgress
                    v-if="dailyProgressEnabled && data?.isAdded"
                    :prayer-id="prayerId"
                    :prayers="readerPrayers"
                />
                <div
                    v-if="data?.isAdded"
                    class="prayer-completion"
                >
                    <div class="completion-actions">
                        <button
                            v-if="isSelectedDayComplete"
                            class="undo-prayer"
                            aria-label="Mark not prayed"
                            title="Undo today's mark"
                            :disabled="loadingList || savingProgress"
                            @click="onDone(false)"
                        >
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                                <path d="M9 4 3 10l6 6M3 10h11a6 6 0 0 1 6 6v3" />
                            </svg>
                        </button>
                        <button
                            class="done-btn"
                            :class="{ complete: isSelectedDayComplete }"
                            :disabled="loadingList || savingProgress"
                            @click="onDone(true)"
                        >
                            Mark prayed
                        </button>
                    </div>
                    <small v-if="neighbors.unprayed">
                        Next: {{ neighbors.unprayed.title }}
                    </small>
                </div>

            </PrayerAnnotations>

            <div class="actions">
                <a
                    v-if="!loggedIn && data?.visibility === 'public'"
                    class="sign-in-btn"
                    href="/auth/google"
                >
                    Sign in to add this prayer
                </a>
            </div>
        </main>
        <dialog
            ref="detailsDialog"
            class="prayer-details"
            aria-labelledby="prayer-details-heading"
            @click.self="detailsDialog.close()"
            @close="copyMessage = ''"
        >
            <div class="prayer-details-content">
                <header>
                    <h2 id="prayer-details-heading">Prayer details</h2>
                    <button
                        type="button"
                        aria-label="Close prayer details"
                        autofocus
                        @click="detailsDialog.close()"
                    >×</button>
                </header>
                <p>Prayer author · {{ data.author || creatorName }} <span v-if="data.century">· {{ centuryLabel(data.century) }}</span></p>
                <a v-if="data.attribution" :href="data.attribution" target="_blank" rel="noopener noreferrer">Prayer source ↗</a>
                <div class="prayer-byline">
                    <span class="creator-icon" aria-hidden="true">{{ creatorInitials }}</span>
                    <NuxtLink :to="`/profile/${data.creatorId}`">By <strong>{{ creatorName }}</strong></NuxtLink>
                    <span v-if="data.prayerCount" class="prayer-count">
                        Prayed {{ data.prayerCount }} {{ data.prayerCount === 1 ? 'time' : 'times' }}
                    </span>
                    <time v-if="createdDate" :datetime="createdDate.toISOString()">
                        {{ dateFormatter.format(createdDate) }}
                    </time>
                </div>
                <button
                    v-if="data.visibility === 'public' && !data.isDraft"
                    type="button"
                    @click="copyPrayerLink"
                >
                    Copy prayer link
                </button>
                <p
                    v-if="copyMessage"
                    role="status"
                >
                    {{ copyMessage }}
                </p>
                <button
                    v-for="action in contextActions"
                    :key="action.id"
                    type="button"
                    @click="onContextAction(action.id)"
                >
                    {{ action.label }}
                </button>
            </div>
        </dialog>
        <ConfirmModal
            :open="showRestartConfirm"
            title="Restart this prayer?"
            message="This clears all prayed days and puts the prayer back on day 1."
            confirm-label="Restart"
            cancel-label="Keep progress"
            @confirm="onRestart"
            @cancel="showRestartConfirm = false"
        />
    </div>
</template>

<script setup>
import { centuryLabel, formatPrayerTitle, prayerDate, variantLabel } from '~~/shared/prayer';

const interactionFetch = useInteractionFetch();

// use lib to adjust textwrap flow on the fly for when user pinch zooms
// https://www.npmjs.com/package/@chenglou/pretext
const dailyProgressEnabled = useFeatureFlag('dailyProgress');
const route = useRoute();
const prayerId = route.params.prayerId;
const savingProgress = ref(false);
const { readerPrayers, neighbors, loadingList, refreshList, move, onTouchStart, onTouchEnd, cancelSwipe } =
    usePrayerNavigation(prayerId);
const requestedDayNumber = computed(() => route.query.day || null);
const { activePrayerTransitionId, getCachedPrayerDetail, setCachedPrayerDetail, toPrayerTransitionName } = usePrayerDetailCache();
const { data, pending, refresh } = useFetch(`/api/prayer/${prayerId}`, {
    $fetch: import.meta.client ? interactionFetch : undefined,
    query: computed(() => ({ day: route.query.day })),
    default: () => getCachedPrayerDetail(prayerId, requestedDayNumber.value) || null,
    transform: (value) => {
        setCachedPrayerDetail(prayerId, requestedDayNumber.value, value);

        if (value?.selectedDayNumber) {
            setCachedPrayerDetail(prayerId, value.selectedDayNumber, value);
        }

        return value;
    },
});
const creatorName = computed(() => data.value?.creatorName?.trim() || 'Anonymous');
const creatorInitials = computed(() => {
    const words = creatorName.value.split(/\s+/);
    return [words[0], words.length > 1 ? words.at(-1) : ''].map(word => Array.from(word)[0]).join('').toUpperCase();
});
const dateFormatter = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const createdDate = computed(() => data.value?.created_at == null ? null : new Date(data.value.created_at * 1000));
const readerTitle = computed(() => formatPrayerTitle(data.value?.title || 'Prayer', data.value?.selectedDayTitle));
const selectedDayNumber = computed(() => Number(route.query.day || data.value?.selectedDayNumber || 1));

const { bookmark, bookmarkOnLeave, toggleBookmark, clearBookmark } = usePrayerBookmark();
let removedDay;

const isBookmarked = computed(() => bookmark.value?.id === prayerId && bookmark.value.day === selectedDayNumber.value);

function bookmarkHere() {
    removedDay = isBookmarked.value ? selectedDayNumber.value : undefined;
    toggleBookmark(prayerId, selectedDayNumber.value, Math.max(0, window.scrollY));
}

onMounted(function restoreBookmark() {
    if (!isBookmarked.value || !bookmark.value.offset) {
        return;
    }

    const offset = bookmark.value.offset;
    // Wait for the reader content and the router's initial scroll reset.
    let frame;
    const stop = watchEffect(function waitForContent() {
        if (pending.value || !data.value || !isBookmarked.value) {
            return;
        }

        frame = requestAnimationFrame(function afterLayout() {
            frame = requestAnimationFrame(function restoreAfterNavigation() {
                stop();
                if (isBookmarked.value) {
                    window.scrollTo(0, offset);
                }
            });
        });
    });
    onBeforeUnmount(() => cancelAnimationFrame(frame));
});

const { loggedIn, user } = useUserSession();
const completion = usePrayerUndo();
const router = useRouter();
const isEditing = computed(() => route.name === 'prayer-prayerId-edit');
const previousPath = ref('');
const showRestartConfirm = ref(false);
const detailsDialog = ref(null);
const copyMessage = ref('');
const isScrolling = ref(false);
const hideBottomBar = ref(false);
let previousScrollY = 0;
let scrollTimer;

function quietReadingControls() {
    // Ignore elastic overscroll at either edge of the page.
    const limit = document.documentElement.scrollHeight - window.innerHeight;
    const currentScrollY = Math.max(0, Math.min(window.scrollY, limit));
    if (currentScrollY !== previousScrollY) {
        hideBottomBar.value = currentScrollY > previousScrollY;
        previousScrollY = currentScrollY;
    }

    isScrolling.value = true;
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(function restoreControls() {
        isScrolling.value = false;
    }, 600);
}

const prayerSearchQuery = ref('');
const prayerSearchMatches = ref([]);
const prayerSearchElements = ref([]);
const activeSearchMatchIndex = ref(-1);
const prayerCardStyle = computed(() => ({
    viewTransitionName: activePrayerTransitionId.value === String(prayerId) ? toPrayerTransitionName(prayerId) : 'none',
}));

usePrayerReset(function refreshAfterReset() {
    if (!isEditing.value) {
        void refresh();

        if (loggedIn.value) {
            void refreshList();
        }
    }
});

const isSelectedDayComplete = computed(() => {
    if (data.value?.hasVariants) {
        return data.value.isPrayed;
    }

    return data.value?.prayedDayNumber === selectedDayNumber.value;
});
const readingReady = computed(
    () => data.value?.isAdded && !pending.value && !isEditing.value && !isSelectedDayComplete.value,
);
useReadingPosition(prayerId, selectedDayNumber, readingReady);

const { enabled: keepAwake, supported: canKeepAwake, failed: wakeLockFailed } = useReaderWakeLock(isEditing);
const contextActions = computed(() => {
    const actions = [];

    if (data.value?.canEdit) {
        actions.push({
            id: 'edit',
            label: 'Edit',
        });
    }

    if (data.value?.isAdded && !data.value.hasVariants && data.value?.totalDays > 1) {
        actions.push({ id: 'restart', label: 'Restart days' });
    }

    if (canKeepAwake.value) {
        actions.push({
            id: 'screen',
            label: keepAwake.value ? 'Allow screen to sleep' : 'Keep screen awake',
        });
    }

    return actions;
});
const unit = computed(() => data.value?.hasVariants ? 'Variant' : 'Day');
function rememberUnfinishedPrayer() {
    if (
        !data.value?.isAdded ||
        data.value.isDraft ||
        isEditing.value ||
        data.value.id !== prayerId ||
        data.value.selectedDayNumber !== selectedDayNumber.value ||
        savingProgress.value ||
        isSelectedDayComplete.value ||
        removedDay === selectedDayNumber.value
    ) {
        return;
    }

    bookmarkOnLeave(prayerId, selectedDayNumber.value, Math.max(0, window.scrollY));
}

onBeforeRouteLeave(rememberUnfinishedPrayer);
onBeforeRouteUpdate(function leavingForAnotherPrayer(to, from) {
    if (to.params.prayerId !== from.params.prayerId) {
        rememberUnfinishedPrayer();
    }
});
onMounted(() => window.addEventListener('pagehide', rememberUnfinishedPrayer));
onBeforeUnmount(() => window.removeEventListener('pagehide', rememberUnfinishedPrayer));

const dayLabel = computed(() => {
    if (!data.value?.totalDays || data.value.totalDays <= 1) {
        return 'Prayer';
    }

    if (data.value.hasVariants) {
        return variantLabel(selectedDayNumber.value, data.value.selectedVariantName);
    }

    return `Day ${selectedDayNumber.value} of ${data.value.totalDays}`;
});
const progressLabel = computed(() => {
    const completed = data.value?.completedDays?.length || 0;
    const total = data.value?.totalDays || 0;

    return `${completed} of ${total} days prayed`;
});
const activeSearchMatch = computed(() => activeSearchMatchIndex.value + 1);

function onPrayerKey(event) {
    if (isEditing.value || showRestartConfirm.value || detailsDialog.value?.open || !data.value?.id) {
        return;
    }

    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat) {
        return;
    }

    if (event.target !== document.body) {
        return;
    }

    if (event.key === 'ArrowLeft') {
        move('previous');
    }

    if (event.key === 'ArrowRight') {
        move('next');
    }
}

onBeforeUnmount(function removeReaderListeners() {
    window.removeEventListener('keydown', onPrayerKey);
    window.removeEventListener('scroll', quietReadingControls);
    clearTimeout(scrollTimer);
});
onMounted(() => {
    window.addEventListener('keydown', onPrayerKey);
    previousScrollY = Math.max(0, window.scrollY);
    window.addEventListener('scroll', quietReadingControls);
    previousPath.value = String(window.history.state?.back || '');
});

function onBack() {
    if (!previousPath.value) {
        router.push('/');
        return;
    }

    router.back();
}

async function copyPrayerLink() {
    const url = location.origin + location.pathname;

    try {
        await navigator.clipboard.writeText(url);
        copyMessage.value = 'Link copied';
    } catch {
        copyMessage.value = url;
    }
}

function onContextAction(id) {
    detailsDialog.value.close();

    if (id === 'screen') {
        keepAwake.value = !keepAwake.value;
        return;
    }

    if (id === 'edit') {
        router.push({
            path: `/prayer/${prayerId}/edit`,
            query: { returnTo: route.fullPath },
        });
    } else if (id === 'restart') {
        showRestartConfirm.value = true;
    }
}

function searchPrayerText(query) {
    if (!import.meta.client) {
        return;
    }

    prayerSearchQuery.value = query;
    clearPrayerSearchMatches();

    const root = document.querySelector('.prayer-shell');

    if (!query.trim()) {
        return;
    }

    if (!root) {
        return;
    }

    const matches = findPrayerMatches(root, query);
    const matchedElements = new Set(matches.map((match) => match.element));

    prayerSearchMatches.value = matches;
    prayerSearchElements.value = [...matchedElements];
    activeSearchMatchIndex.value = matches.length ? 0 : -1;
    updatePrayerSearchHighlight();
    scrollToPrayerSearchMatch();
}

function clearPrayerSearchMatches() {
    if (import.meta.client && window.CSS?.highlights) {
        window.CSS.highlights.delete('prayer-search-matches');
        window.CSS.highlights.delete('prayer-search-active');
    }

    prayerSearchElements.value.forEach((element) => {
        element.classList.remove('prayer-search-match', 'prayer-search-active');
    });
    prayerSearchMatches.value = [];
    prayerSearchElements.value = [];
    activeSearchMatchIndex.value = -1;
}

function updatePrayerSearchHighlight() {
    const ranges = prayerSearchMatches.value.map((match) => match.range);

    if (window.CSS?.highlights && typeof Highlight !== 'undefined') {
        window.CSS.highlights.delete('prayer-search-matches');
        window.CSS.highlights.delete('prayer-search-active');

        if (ranges.length) {
            window.CSS.highlights.set('prayer-search-matches', new Highlight(...ranges));
            window.CSS.highlights.set('prayer-search-active', new Highlight(ranges[activeSearchMatchIndex.value]));
        }

        return;
    }

    prayerSearchElements.value.forEach((element) => {
        element.classList.add('prayer-search-match');
        element.classList.remove('prayer-search-active');
    });
    prayerSearchMatches.value[activeSearchMatchIndex.value]?.element?.classList.add('prayer-search-active');
}

function scrollToPrayerSearchMatch() {
    const match = prayerSearchMatches.value[activeSearchMatchIndex.value];
    match?.element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function movePrayerSearchMatch(direction) {
    const totalMatches = prayerSearchMatches.value.length;

    if (!totalMatches) {
        return;
    }

    activeSearchMatchIndex.value = (activeSearchMatchIndex.value + direction + totalMatches) % totalMatches;
    updatePrayerSearchHighlight();
    scrollToPrayerSearchMatch();
}

async function onDayChange(dayNumber) {
    await router.replace({
        name: 'prayer-prayerId',
        params: {
            prayerId,
        },
        query: {
            day: dayNumber,
        },
    });
}

async function onDone(shouldComplete) {
    if (savingProgress.value) {
        return;
    }

    savingProgress.value = true;
    const alreadyMarked = isSelectedDayComplete.value;
    const undo = {
        prayerId,
        uid: user.value?.uid || '',
        date: prayerDate(new Date()),
        title: readerTitle.value,
    };
    const canUndo = shouldComplete && !alreadyMarked && data.value?.totalDays === 1 && Boolean(undo.uid);
    completion.value = null;

    try {
        await interactionFetch(`/api/prayer/${prayerId}/progress`, {
            method: 'post',
            body: {
                dayNumber: selectedDayNumber.value,
                isComplete: shouldComplete,
            },
        });

        if (!shouldComplete) {
            await Promise.all([refresh(), refreshList()]);
            return;
        }

        clearBookmark(prayerId, selectedDayNumber.value);
        // The reader shares its list across route changes, including previously visited prayers.
        await refreshList();
        if (neighbors.value.unprayed) {
            await move('unprayed');
            if (canUndo) {
                completion.value = undo;
            }
            return;
        }

        await router.push('/');
        if (canUndo) {
            completion.value = undo;
        }
    } finally {
        savingProgress.value = false;
    }
}

async function onRestart() {
    showRestartConfirm.value = false;

    await interactionFetch(`/api/prayer/${prayerId}/progress`, {
        method: 'post',
        body: {
            reset: true,
        },
    });

    if (selectedDayNumber.value !== 1) {
        await router.replace({
            name: 'prayer-prayerId',
            params: {
                prayerId,
            },
            query: {
                day: 1,
            },
        });
    }

    await Promise.all([refresh(), refreshList()]);
}

</script>

<style>
.v-prayer {
    min-height: 100vh;
    padding-bottom: calc(6rem + env(safe-area-inset-bottom));
    background:
        linear-gradient(180deg, color-mix(in srgb, var(--color-surface) 78%, transparent), transparent 34rem),
        var(--color-bg);

    .prayer-step {
        display: none;
        position: fixed;
        top: 50%;
        transform: translateY(-50%);
        width: 5.2rem;
        height: 5.2rem;
        place-items: center;
        border: 1px solid var(--color-border);
        border-radius: 50%;
        background: var(--color-surface);
        color: var(--color-text-muted);
        cursor: pointer;

        &.previous { right: calc(50% + 480px); }
        &.previous svg { transform: rotate(180deg); }
        &.next { left: calc(50% + 480px); }

        &:hover, &:focus-visible {
            color: var(--color-text);
            border-color: currentColor;
        }

        @media (width >= 1400px) and (any-pointer: fine) {
            display: grid;
        }
    }

    .prayer-shell {
        display: grid;
        gap: 2.4rem;
        max-width: 920px;
        padding-top: 2.8rem;
    }

    @media (width < 1400px) {
        padding-bottom: calc(11rem + env(safe-area-inset-bottom));
    }

    .compact-header {
        background: transparent;
        border-bottom: none;
    }

    .prayer-hero {
        display: flex;
        flex-direction: column;
        gap: 1.8rem;
        padding-block: 1.2rem 0.4rem;
    }

    .hero-title {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: start;
        gap: 1rem;

        h1 {
            overflow-wrap: anywhere;
        }
    }

    .hero-tools {
        display: flex;
        align-items: center;
        gap: 0.8rem;

        @media (width < 1400px) {
            .prayer-details-trigger {
                display: none;
            }
        }
    }

    .prayed-check {
        display: grid;
        place-items: center;
        width: 3.2rem;
        height: 3.2rem;
        border-radius: 50%;
        background: #2f7464;
        color: #fff;
        font-size: 1.8rem;
        font-weight: 900;
    }

    .hero-copy {
        display: grid;
        flex: 1;
        gap: 0.8rem;
        min-width: 0;
    }

    .close-prayer,
    .prayer-bookmark-trigger,
    .prayer-details-trigger,
    .prayer-details button {
        display: grid;
        place-items: center;
        min-width: 4.4rem;
        min-height: 4.4rem;
        border-radius: 1rem;
        color: var(--color-text);
        cursor: pointer;

        &:hover,
        &:focus-visible {
            background: var(--color-surface-2);
        }
    }

    .prayer-details {
        position: fixed;
        inset: 0;
        margin: auto;
        width: min(44rem, 92vw);
        max-height: 85dvh;
        padding: 0;
        border: 1px solid var(--color-border);
        border-radius: 2rem;
        background: var(--color-surface);
        color: var(--color-text);
        overscroll-behavior: contain;

        &::backdrop {
            background: rgb(0 0 0 / 42%);
        }

        @media (width < 720px) {
            width: 100%;
            max-width: 100%;
            margin-bottom: 0;
            border-radius: 2rem 2rem 0 0;

            @media (prefers-reduced-motion: no-preference) {
                &[open] {
                    animation: show-prayer-details 180ms ease-out;
                }
            }
        }
    }

    .prayer-details-content {
        display: grid;
        gap: 1rem;
        padding: 1.6rem 2rem calc(2rem + env(safe-area-inset-bottom));

        header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            font-size: 2.4rem;
        }

        h2 {
            font-size: 2rem;
        }

        > p {
            overflow-wrap: anywhere;
            font-size: 1.4rem;
        }

        > button {
            justify-items: start;
            padding-inline: 1rem;
            font-size: 1.6rem;
            font-weight: 600;
        }
    }

    &.hide-bottom-bar .bottom-bar:not(:focus-within),
    &.is-scrolling .prayer-step:not(:focus-within, :hover) {
        opacity: 0;
        pointer-events: none;
    }

    @media (width >= 1400px) {
        .prayer-navigation {
            position: sticky;
            top: 0;
            backdrop-filter: blur(14px);
        }

        .desktop-header {
            padding-block: 1rem;
        }
    }

    .eyebrow {
        color: var(--color-text-muted);
        font-size: 1.3rem;
        font-weight: 800;
        text-transform: uppercase;
    }

    h1 {
        /* max-width: 72rem; */
        font-size: 7.2rem;
        line-height: 0.96;
        font-weight: 800;
    }

    .section-name {
        max-width: 68rem;
        font-size: 4.8rem;
        line-height: 1;
        margin-bottom: 2rem;
    }

    .section-title {
        max-width: 68rem;
        font-size: 3.6rem;
        line-height: 1.08;
        margin-bottom: 1.2rem;
    }

    .progress-note {
        color: var(--color-text-muted);
        font-size: 1.6rem;
    }

    .day-controls {
        display: flex;
        width: 50%;
        align-items: flex-start;
        gap: 1.2rem;
        min-width: 0;

        width: 100%;

        .day-picker {
            min-width: 0;
            grid-template-columns: minmax(0, 1fr);
        }

        .day-picker .day-options {
            flex-wrap: nowrap;
            overflow-x: auto;
            overscroll-behavior-x: contain;
            padding: 0.3rem;
        }

        .day-option {
            flex: none;
        }
        /* @media (width < 720px) {
        } */

        .day-picker {
            display: grid;
            gap: 0.8rem;
            width: 100%;
        }

        .day-picker > span {
            color: var(--color-text-muted);
            font-size: 1.3rem;
            font-weight: 800;
            text-transform: uppercase;
        }

        .day-options {
            display: flex;
            flex-wrap: wrap;
            gap: 0.7rem;
        }

        .day-option.variant {
            width: auto;
            max-width: 100%;
            height: auto;
            min-height: 4rem;
            padding: 0.7rem 1.2rem;
            overflow-wrap: anywhere;
        }

        .day-option {
            display: grid;
            place-items: center;
            width: 4rem;
            height: 4rem;
            border: 1px solid var(--color-border-2);
            border-radius: 0.8rem;
            background: var(--color-surface);
            color: var(--color-text);
            cursor: pointer;
            font-weight: 800;
            transition:
                background-color 160ms ease,
                border-color 160ms ease,
                transform 160ms ease;

            &:hover {
                transform: translateY(-1px);
            }

            &.current {
                border-color: var(--color-text);
                background: var(--color-bg);
                box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-text) 16%, transparent);
            }

            &.complete {
                color: var(--color-text-alt);
                background: var(--color-text);
            }
        }
    }

    .image-wrap {
        overflow: hidden;
        border: 1px solid var(--color-border);
        border-radius: var(--panel-radius, 0.8rem);
        corner-shape: var(--surface-corner);
        background: var(--color-surface);
        box-shadow: 0 2.4rem 5rem color-mix(in srgb, var(--black) 12%, transparent);
    }

    .description-image {
        display: block;
        width: 100%;
        max-height: 42rem;
        object-fit: cover;
    }

    .prayer-card {
        padding: 5.2rem;
        border: 1px solid var(--color-border);
        border-radius: var(--reader-radius, 0.8rem);
        corner-shape: var(--surface-corner);
        background: var(--color-surface);
        box-shadow: 0 1.8rem 4rem color-mix(in srgb, var(--black) 8%, transparent);

        &.from-prayer-tile {
            animation: prayer-card-expand 420ms cubic-bezier(0.2, 0.72, 0.22, 1);
        }
    }

    .prayer-byline {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 1rem;
        padding-block: 1.6rem;
        border-bottom: 1px solid var(--color-border);
        border-top: 1px solid var(--color-border);
        font-size: 1.4rem;

        strong {
            overflow-wrap: anywhere;
        }

        .prayer-count {
            color: var(--color-text-muted);
            white-space: nowrap;
        }

        time {
            margin-left: auto;
            color: var(--color-text-muted);
            white-space: nowrap;
        }
    }

    .creator-icon {
        display: grid;
        place-items: center;
        flex: none;
        width: 3.2rem;
        height: 3.2rem;
        border-radius: 50%;
        background: var(--color-text);
        color: var(--color-text-alt);
        font-size: 1.2rem;
        font-weight: 800;
    }

    .prayer-content {
        display: grid;
        gap: 2.2rem;
    }

    .content-image {
        display: block;
        width: 100%;
        max-height: 52rem;
        border-radius: var(--panel-radius, 0.8rem);
        corner-shape: var(--surface-corner);
        object-fit: contain;
        background: var(--color-surface-2);
    }

    .prayer-body,
    .prayer-section .formatted-prayer,
    .prayer-section p,
    .day-content p {
        overflow-wrap: anywhere;
        color: var(--color-text);
        font-size: 2.4rem;
        line-height: 1.62;
        white-space: pre-wrap;

        @media (width < 560px) {
            font-size: 2rem;
        }

        @supports (-webkit-touch-callout: none) and (font: -apple-system-body) {
            font: -apple-system-body;
            font-family: inherit;
            line-height: 1.62;
        }
    }

    .prayer-content p.dynamic {
        padding-left: 2rem;
        border-left: 3px solid var(--color-border-2);
    }

    .prayer-search-match {
        border-radius: 0.2rem;
        background: color-mix(in srgb, var(--color-text) 12%, transparent);
        box-shadow: 0 0 0 0.3rem color-mix(in srgb, var(--color-text) 12%, transparent);
    }

    .prayer-search-active {
        outline: 2px solid var(--color-text);
        outline-offset: 0.3rem;
    }

    .day-content {
        margin-top: 3rem;
        padding-top: 3rem;
        border-top: 1px solid var(--color-border);
    }

    .completion-actions {
        display: flex;
        align-items: center;
        gap: 1rem;
    }

    .undo-prayer {
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        color: var(--color-text-muted);
        background: transparent;
        border: none;
        cursor: pointer;
    }

    .prayer-completion {
        margin-top: 2.4rem;
        padding-top: 2rem;
        border-top: 1px solid var(--color-border);
        display: flex;
        flex-flow: row-reverse wrap;
        align-items: flex-start;
        gap: 1.2rem;

        small {
            flex: 1 1 16rem;
            text-align: left;
            overflow-wrap: anywhere;
            font-size: 1.4rem;
        }
    }

    .done-btn,
    .sign-in-btn {
        min-height: 5.6rem;
        padding: 1.4rem 2.2rem;
        border-radius: 0.8rem;
        cursor: pointer;
        font-weight: 800;
        transition:
            filter 160ms ease,
            transform 160ms ease;

        &:hover {
            filter: brightness(0.88);
            transform: translateY(-1px);
        }
    }

    .sign-in-btn {
        display: inline-flex;
        align-items: center;
        border: 1px solid var(--color-text);
        background: var(--color-text);
        color: var(--color-text-alt);
        text-decoration: none;
    }

    .actions {
        display: flex;
        justify-content: flex-end;
    }

    .done-btn {
        border: 1px solid var(--color-text);
        background: var(--color-text);
        color: var(--color-text-alt);

        &.complete {
            border-color: var(--color-border-2);
            background: var(--color-surface);
            color: var(--color-text);
        }
    }

    @media (width < 720px) {
        background: var(--color-surface);

        .prayer-step {
        display: none;
        position: fixed;
        top: 50%;
        transform: translateY(-50%);
        width: 5.2rem;
        height: 5.2rem;
        place-items: center;
        border: 1px solid var(--color-border);
        border-radius: 50%;
        background: var(--color-surface);
        color: var(--color-text-muted);
        cursor: pointer;

        &.previous { right: calc(50% + 480px); }
        &.previous svg { transform: rotate(180deg); }
        &.next { left: calc(50% + 480px); }

        &:hover, &:focus-visible {
            color: var(--color-text);
            border-color: currentColor;
        }

        @media (width >= 1400px) and (any-pointer: fine) {
            display: grid;
        }
    }

    .prayer-shell {
            padding-inline: 2rem;
        }

        .prayer-card {
            padding: 0;
            border: 0;
            border-radius: 0;
            box-shadow: none;
        }
    }

    @media (width < 560px) {
        .prayer-step {
        display: none;
        position: fixed;
        top: 50%;
        transform: translateY(-50%);
        width: 5.2rem;
        height: 5.2rem;
        place-items: center;
        border: 1px solid var(--color-border);
        border-radius: 50%;
        background: var(--color-surface);
        color: var(--color-text-muted);
        cursor: pointer;

        &.previous { right: calc(50% + 480px); }
        &.previous svg { transform: rotate(180deg); }
        &.next { left: calc(50% + 480px); }

        &:hover, &:focus-visible {
            color: var(--color-text);
            border-color: currentColor;
        }

        @media (width >= 1400px) and (any-pointer: fine) {
            display: grid;
        }
    }

    .prayer-shell {
            gap: 1.8rem;
            padding-top: 0;
        }

        h1 {
            font-size: 4.4rem;
        }

        .section-name {
            font-size: 3.4rem;
        }

        .section-title {
            font-size: 2.8rem;
        }

        .actions {
            align-items: stretch;
        }

        .sign-in-btn {
            width: 100%;
        }
    }
}

html:has(.prayer-details[open]) {
    overflow: hidden;
}

@keyframes show-prayer-details {
    from {
        transform: translateY(100%);
    }
}

::highlight(prayer-search-matches) {
    background-color: color-mix(in srgb, var(--color-text) 20%, transparent);
}

::highlight(prayer-search-active) {
    background-color: var(--color-text);
    color: var(--color-text-alt);
}

@keyframes prayer-card-expand {
    from {
        opacity: 0.84;
        transform: translateY(1.6rem) scale(0.985);
    }

    to {
        opacity: 1;
        transform: translateY(0) scale(1);
    }
}

@media (prefers-reduced-motion: reduce) {
    .v-prayers .prayer,
    .v-prayer .prayer-card {
        transition: none;
        animation: none;
    }
}
</style>

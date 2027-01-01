<template>
    <component
        :is="creatorId ? 'div' : 'main'"
        class="v-public-prayers"
        :class="creatorId ? 'profile-feed' : 'container'"
        @click="closePrayerMenu()"
    >
        <PrayerNavigation
            v-if="!creatorId"
            active="public"
            searchable
            :search-query="searchQuery"
            @search="searchQuery = $event"
            @dismiss-overlays="previewOpen = false"
        />

        <header v-if="!creatorId" class="discovery">
            <h1>Explore prayers</h1>
            <label class="search">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" /></svg>
                <input v-model="searchQuery" type="search" aria-label="Search public prayers" placeholder="Search prayers or creators" />
            </label>
        </header>
        <nav v-if="!creatorId" class="categories" aria-label="Prayer categories">
            <button v-for="name in categories" :key="name" type="button" :aria-pressed="category === name" @click="category = name">
                {{ name }}
            </button>
        </nav>
        <p v-if="actionError" role="alert">{{ actionError }}</p>
        <div v-if="error" class="empty-state" role="alert">
            Could not load prayers. <button type="button" @click="refresh()">Try again</button>
        </div>
        <section v-else-if="tiles.length" class="gallery" aria-label="Public prayers">
            <PublicPrayerTile
                v-for="(prayer, index) in tiles"
                :key="prayer.id"
                :class="{ wide: creatorId || index % 5 === 0 }"
                :prayer="prayer"
                :logged-in="loggedIn"
                :updating="updatingPrayerId !== null"
                @preview="onSelectPrayer(prayer.id)"
                @toggle="onTogglePrayer(prayer)"
            >
                <div class="public-prayer-menu" @click.stop>
                    <button
                        class="public-prayer-menu__trigger"
                        type="button"
                        :aria-label="`Prayer actions for ${prayer.title}`"
                        aria-haspopup="menu"
                        :aria-expanded="openMenuId === prayer.id"
                        :aria-controls="`public-prayer-menu-${prayer.id}`"
                        @click.stop="togglePrayerMenu(prayer.id, $event.currentTarget as HTMLButtonElement)"
                    >
                        <SvgDots type="horizontal" size="24" />
                    </button>
                    <div
                        v-if="openMenuId === prayer.id"
                        :id="`public-prayer-menu-${prayer.id}`"
                        class="public-prayer-menu__menu"
                        role="menu"
                        :aria-label="`Actions for ${prayer.title}`"
                        @keydown.esc.stop.prevent="closePrayerMenu(true)"
                    >
                        <button
                            v-if="loggedIn"
                            class="public-prayer-menu__item"
                            type="button"
                            role="menuitem"
                            :disabled="updatingPrayerId !== null"
                            @click.stop="onPrayerMenuToggle(prayer)"
                        >
                            {{ prayerActionLabel(prayer) }}
                        </button>
                        <NuxtLink
                            v-if="loggedIn && showPublicPrayerEdit(prayer)"
                            class="public-prayer-menu__item"
                            :to="editPrayerLocation(prayer.id)"
                            role="menuitem"
                            @click.stop="closePrayerMenu()"
                        >
                            Edit prayer
                        </NuxtLink>
                        <a
                            v-if="!loggedIn"
                            class="public-prayer-menu__item"
                            href="/auth/google"
                            role="menuitem"
                            @click.stop="closePrayerMenu()"
                        >
                            Sign in to add
                        </a>
                    </div>
                </div>
            </PublicPrayerTile>
        </section>
        <div v-else class="empty-state" role="status">
            <template v-if="publicPrayers.length">
                No matching prayers.
                <button type="button" @click="category = 'All'; searchQuery = ''">Clear filters</button>
            </template>
            <template v-else>No public prayers yet.</template>
        </div>
        <div v-if="tiles.length < filteredPublicPrayers.length" ref="sentinel" class="more" aria-hidden="true"></div>
        <SlideUpPanel
            :open="previewOpen && Boolean(selectedPrayer)"
            :label="previewTitle"
            desktop-dialog
            @close="previewOpen = false"
        >
            <template v-if="selectedPrayer">
                <div class="prayer-preview">
                    <NuxtLink class="eyebrow" :to="`/profile/${selectedPrayer.creatorId}`">{{ selectedPrayer.creatorName || 'Prayer List' }}</NuxtLink>
                    <p>Prayer author · {{ selectedPrayer.author || selectedPrayer.creatorName || 'Prayer List' }}
                        <span v-if="selectedPrayer.century"> · {{ centuryLabel(selectedPrayer.century) }}</span>
                    </p>
                    <a v-if="selectedPrayer.attribution" :href="selectedPrayer.attribution" target="_blank" rel="noopener noreferrer">Prayer source ↗</a>
                    <p v-if="selectedPrayer.description" class="intro">{{ selectedPrayer.description }}</p>
                    <PublicPrayerContent
                        :title="selectedPrayer.title"
                        :has-variants="selectedPrayer.hasVariants"
                        :total-days="selectedPrayer.totalDays"
                        :detail="selectedPrayerDetail"
                        :loading="previewPending"
                        :failed="previewFailed"
                        @day-change="onPreviewDayChange"
                    />
                    <p v-if="actionError" role="alert">{{ actionError }}</p>
                    <div class="actions">
                        <button v-if="loggedIn" type="button" class="secondary-btn"
                            :disabled="selectedPrayer.isPrayed || updatingPrayerId !== null || !selectedPrayerDetail || previewPending"
                            @click="markPrayed(selectedPrayer)">
                            {{ selectedPrayer.isPrayed ? '✓ Prayed today' : 'Mark prayed' }}
                        </button>
                        <button
                            v-if="loggedIn"
                            class="primary-btn"
                            type="button"
                            :disabled="updatingPrayerId !== null"
                            @click="onTogglePrayer(selectedPrayer)"
                        >
                            {{ prayerActionLabel(selectedPrayer) }}
                        </button>
                        <button
                            v-if="loggedIn && showPublicPrayerEdit(selectedPrayer)"
                            class="secondary-btn"
                            type="button"
                            @click="onEditPrayer(selectedPrayer.id)"
                        >
                            Edit prayer
                        </button>
                        <a
                            v-if="!loggedIn"
                            class="primary-btn"
                            href="/auth/google"
                        >
                            Sign in to add
                        </a>
                    </div>
                </div>
            </template>
        </SlideUpPanel>
    </component>
</template>

<script setup lang="ts">
import { nextTick } from 'vue';
import { showPublicPrayerEdit } from '~~/shared/prayer/navigation';
import { centuryLabel, formatPrayerTitle, prayerCategories } from '~~/shared/prayer';
import type { PrayerPreviewDetail, PublicPrayerSummary } from '~~/shared/prayer';

const interactionFetch = useInteractionFetch();

const { creatorId } = defineProps<{ creatorId?: string }>();
const route = useRoute();
const router = useRouter();
const { loggedIn } = useUserSession();
const { data, refresh, error } = await useFetch<PublicPrayerSummary[]>('/api/prayers/public', {
    $fetch: import.meta.client ? interactionFetch : undefined,
    query: creatorId ? {
        creatorId,
    } : {},
});
const publicPrayers = computed<PublicPrayerSummary[]>(() => data.value || []);
const searchQuery = ref('');
const category = ref('All');
const categories = computed(() => {
    const items = publicPrayers.value;
    const names = new Set(items.map((item) => item.category));
    return ['All', ...(items.some((item) => !item.hasVariants && item.totalDays > 1) ? ['Multi-day'] : []),
        ...prayerCategories.filter((name) => names.has(name))];
});
const filteredPublicPrayers = computed(() => {
    const query = searchQuery.value.trim().toLocaleLowerCase();
    return publicPrayers.value.filter((prayer) => {
        const matches = category.value === 'All' || (category.value === 'Multi-day'
            ? !prayer.hasVariants && prayer.totalDays > 1 : prayer.category === category.value);
        return matches && (!query || [prayer.title, prayer.description, prayer.creatorName, prayer.category, prayer.author, ...prayer.tags]
            .some((text) => text?.toLocaleLowerCase().includes(query)));
    });
});
const limit = ref(18);
const sentinel = ref<HTMLElement | null>(null);
watch(sentinel, (element, _, onCleanup) => {
    if (!element) {
        return;
    }

    const observer = new IntersectionObserver(([entry]) => {
        if (entry?.isIntersecting) {
            limit.value += 18;
        }
    }, {
        rootMargin: '400px',
    });
    observer.observe(element);
    onCleanup(() => observer.disconnect());
});
usePrayerReset(() => void refresh());
const tiles = computed(() => {
    const items = filteredPublicPrayers.value.slice(0, limit.value);
    if (creatorId) {
        return items;
    }

    // Give an illustrated prayer the wide slot in each group without changing filter membership.
    for (let start = 0; start < items.length; start += 5) {
        const offset = items.slice(start, start + 5).findIndex((item) => item.imageUrl);
        if (offset > 0) {
            items.splice(start, 0, ...items.splice(start + offset, 1));
        }
    }

    return items;
});
watch([category, searchQuery], () => {
    limit.value = 18;
    closePrayerMenu();
});
const actionError = ref('');

const selectedPrayerId = ref<string | null>(null);
const previewOpen = ref(false);
watch(previewOpen, (open) => {
    if (!open) {
        selectedPrayerId.value = null;
    }
});
const updatingPrayerId = ref<string | null>(null);
const markingPrayer = ref(false);
const openMenuId = ref<string | null>(null);
const openMenuTrigger = ref<HTMLButtonElement | null>(null);
const selectedPreviewDay = ref<number | null>(null);
const restoredPreviewId = ref<string | null>(null);
const selectedPrayerDetail = ref<PrayerPreviewDetail | null>(null);
const previewTitle = computed(() => formatPrayerTitle(selectedPrayer.value?.title || 'Prayer preview', selectedPrayerDetail.value?.selectedDayTitle));
const previewPending = ref(false);
const previewFailed = ref(false);

watch(selectedPrayerId, () => {
    selectedPreviewDay.value = null;
});

watch(
    [selectedPrayerId, selectedPreviewDay],
    async ([prayerId, dayNumber], [previousId], onCleanup) => {
        if (prayerId !== previousId) {
            selectedPrayerDetail.value = null;
        }

        previewFailed.value = false;

        if (!prayerId) {
            previewPending.value = false;
            return;
        }

        const controller = new AbortController();
        onCleanup(() => controller.abort());
        previewPending.value = true;

        try {
            selectedPrayerDetail.value = await interactionFetch<PrayerPreviewDetail>(`/api/prayer/${prayerId}`, {
                query: dayNumber ? {
                    day: dayNumber,
                } : {},
                signal: controller.signal,
            });
        } catch {
            if (!controller.signal.aborted) {
                previewFailed.value = true;
            }
        } finally {
            if (!controller.signal.aborted) {
                previewPending.value = false;
            }
        }
    },
    {
        immediate: true,
    },
);

watch(
    [filteredPublicPrayers, () => route.query.preview],
    ([items]) => {
        const requestedPreviewId = typeof route.query.preview === 'string' ? route.query.preview : null;
        const requestedPrayer = requestedPreviewId ? items.find((item) => item.id === requestedPreviewId) : null;

        if (requestedPrayer && requestedPreviewId !== restoredPreviewId.value) {
            restoredPreviewId.value = requestedPreviewId;
            selectedPrayerId.value = requestedPrayer.id;
            previewOpen.value = true;
            return;
        }

        if (!items.length) {
            selectedPrayerId.value = null;
            previewOpen.value = false;
            return;
        }

        if (!items.some((item) => item.id === selectedPrayerId.value)) {
            selectedPrayerId.value = null;
            previewOpen.value = false;
        }
    },
    {
        immediate: true,
    },
);

const selectedPrayer = computed(() => filteredPublicPrayers.value.find((item) => item.id === selectedPrayerId.value));

function togglePrayerMenu(prayerId: string, trigger: HTMLButtonElement) {
    if (openMenuId.value === prayerId) {
        closePrayerMenu();
        return;
    }

    openMenuId.value = prayerId;
    openMenuTrigger.value = trigger;
}

function closePrayerMenu(returnFocus = false) {
    const trigger = openMenuTrigger.value;
    openMenuId.value = null;
    openMenuTrigger.value = null;

    if (returnFocus) {
        void nextTick(() => trigger?.focus());
    }
}

function prayerActionLabel(prayer: PublicPrayerSummary) {
    if (!markingPrayer.value && updatingPrayerId.value === prayer.id) {
        return prayer.isAdded ? 'Removing' : 'Adding';
    }

    return prayer.isAdded ? 'Remove from prayers' : 'Add to my prayers';
}

function onSelectPrayer(prayerId: string) {
    selectedPrayerId.value = prayerId;
    previewOpen.value = true;
}

function onPreviewDayChange(dayNumber: number) {
    selectedPreviewDay.value = dayNumber;
}

async function markPrayed(prayer: PublicPrayerSummary) {
    if (updatingPrayerId.value || !selectedPrayerDetail.value) {
        return;
    }

    updatingPrayerId.value = prayer.id;
    markingPrayer.value = true;
    actionError.value = '';
    try {
        await interactionFetch('/api/prayer/' + prayer.id + '/progress', {
            method: 'POST',
            body: {
                dayNumber: selectedPrayerDetail.value.selectedDayNumber,
                isComplete: true,
            },
        });
        await refresh();
    } catch {
        actionError.value = 'Could not mark prayer. Please try again.';
    } finally {
        markingPrayer.value = false;
        updatingPrayerId.value = null;
    }
}

async function onTogglePrayer(prayer: PublicPrayerSummary) {
    if (!loggedIn.value) {
        return navigateTo('/auth/google', {
            external: true,
        });
    }

    actionError.value = '';
    if (updatingPrayerId.value !== null) {
        return;
    }

    updatingPrayerId.value = prayer.id;

    try {
        if (prayer.isAdded) {
            if (prayer.isOwner) {
                await interactionFetch(`/api/prayer/${prayer.id}/remove`, {
                    method: 'delete',
                });
            } else {
                await interactionFetch('/api/prayer', {
                    method: 'delete',
                    query: {
                        id: prayer.id,
                    },
                });
            }
        } else {
            await interactionFetch(`/api/prayer/${prayer.id}/add`, {
                method: 'post',
                body: {
                    listName: 'default',
                },
            });
        }

        await refresh();
    } catch {
        actionError.value = 'Could not update your list. Please try again.';
    } finally {
        updatingPrayerId.value = null;
    }
}

async function onPrayerMenuToggle(prayer: PublicPrayerSummary) {
    closePrayerMenu(true);
    await onTogglePrayer(prayer);
}

function onEditPrayer(prayerId: string) {
    closePrayerMenu();
    previewOpen.value = false;
    void router.push(editPrayerLocation(prayerId));
}

function editPrayerLocation(prayerId: string) {
    return {
        path: `/prayer/${prayerId}/edit`,
        query: {
            returnTo: `/prayers/public?preview=${encodeURIComponent(prayerId)}`,
        },
    };
}
</script>

<style scoped>
.v-public-prayers {
    --ink: color-mix(in srgb, firebrick 64%, var(--color-text));
    font-size: 1.8rem;
    &:not(.profile-feed) {
        min-height: 100vh;
        padding-block: 0 6rem;
    }

    &.profile-feed {
        line-height: normal;
        .gallery { grid-template-columns: minmax(0, 1fr); }
        .gallery > .wide { grid-column: 1; }
    }

    .primary-btn {
        min-height: 4.8rem;
        padding: 1rem 1.4rem;
        border-radius: 0.8rem;
        cursor: pointer;
        font-weight: 800;
    }

    .secondary-btn {
        display: inline-flex;
        min-height: 4.8rem;
        align-items: center;
        justify-content: center;
        padding: 1rem 1.4rem;
        border: 1px solid var(--color-border-2);
        border-radius: 0.8rem;
        background: var(--color-surface);
        color: var(--color-text);
        cursor: pointer;
        font-weight: 800;
        text-decoration: none;
    }

    .primary-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border: 1px solid var(--color-text);
        background: var(--color-text);
        color: var(--color-text-alt);
        text-decoration: none;
    }

    .primary-btn:disabled {
        cursor: not-allowed;
        opacity: 0.58;
    }

    .public-prayer-menu {
        position: absolute;
        top: 0.8rem;
        right: 0.8rem;
        z-index: 5;
    }

    .public-prayer-menu__trigger {
        display: grid;
        width: 4.6rem;
        height: 4.6rem;
        place-items: center;
        border: 0;
        border-radius: 999px;
        background: var(--color-surface);
        color: var(--color-text);
        cursor: pointer;
    }

    .public-prayer-menu__trigger:hover,
    .public-prayer-menu__trigger:focus-visible,
    .public-prayer-menu__trigger[aria-expanded='true'] {
        background: var(--color-surface-2);
    }

    .public-prayer-menu__trigger:focus-visible {
        outline: 2px solid var(--color-text);
        outline-offset: 2px;
    }

    .public-prayer-menu__menu {
        position: absolute;
        top: calc(100% + 0.4rem);
        right: 0;
        z-index: 6;
        width: max-content;
        min-width: 18rem;
        padding: 0.6rem;
        border: 1px solid var(--color-border-2);
        border-radius: var(--panel-radius, 0.8rem);
        corner-shape: var(--surface-corner);
        background: var(--color-surface-2);
        box-shadow: 0 1.2rem 2.4rem color-mix(in srgb, var(--black) 22%, transparent);
    }

    .public-prayer-menu__item {
        display: flex;
        width: 100%;
        min-height: 4rem;
        align-items: center;
        padding: 0.8rem 1rem;
        border: 0;
        border-radius: 0.6rem;
        background: transparent;
        color: var(--color-text);
        cursor: pointer;
        font: inherit;
        text-align: left;
        text-decoration: none;
    }


    .public-prayer-menu__item:hover, .public-prayer-menu__item:focus-visible {
        background: var(--color-surface);
    }
    .discovery, .categories, .actions, .search {
        display: flex;
        align-items: center;
        gap: 1rem;
    }
    .discovery {
        justify-content: space-between;
        margin: 2.8rem 0;
    }
    h1 {
        font: 700 clamp(4rem, 4vw, 6rem)/1.05 Georgia, serif;
        letter-spacing: -0.02em;
    }
    .search {
        border: 1px solid var(--color-border-2);
        background: var(--color-surface);
        border-radius: 999px;
        min-height: 5.2rem;
        padding: 0 2rem;
        width: min(42rem, 45%);
    }
    .search:focus-within { outline: 2px solid var(--color-text); }
    .search svg { width: 2.3rem; stroke: currentColor; stroke-width: 1.8; fill: none; }
    .search input { font-size: max(16px, 1.6rem); flex: 1; min-width: 0; background: transparent; color: inherit; outline: none; border: 0; }
    .categories {
        overflow-x: auto;
        padding: 0.5rem 0.3rem 1.8rem;
        margin-bottom: 1.2rem;
        scrollbar-width: thin;
    }
    .categories button {
        white-space: nowrap;
        border-radius: 999px;
        padding: 1.1rem 2rem;
        min-height: 44px;
        border: 1px solid var(--color-border-2);
        font-size: 1.65rem;
        font-weight: 650;
    }
    .categories button:hover { border-color: var(--color-text); }
    .categories button[aria-pressed="true"] {
        background: var(--color-text);
        border-color: var(--color-text);
        color: var(--color-text-alt);
    }
    .gallery {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 2.4rem;
    }
    .more { height: 1px; display: flex; margin: 3rem auto; }
    .empty-state { text-align: center; padding: 7rem 1rem; }
    .empty-state button { text-decoration: underline; }
    .actions { flex-wrap: wrap; margin-top: 1rem; }
    .prayer-preview { display: grid; gap: 1.6rem; min-width: 0; }
    .intro { color: var(--color-text-muted); line-height: 1.6; overflow-wrap: anywhere; }
    .eyebrow { font-size: 1.45rem; font-weight: 700; color: var(--ink); }
    @media (width < 1400px) {
        &:not(.profile-feed) { padding-bottom: calc(11rem + env(safe-area-inset-bottom)); }
        .search { display: none; }
    }
    @media (width < 1024px) {
        .gallery { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.6rem; }
    }
    @media (width < 640px) {
        .gallery { grid-template-columns: minmax(0, 1fr); }
        .discovery { margin: 2.4rem 0 1.6rem; }
        .categories { margin-bottom: 0.4rem; }
    }
}
</style>

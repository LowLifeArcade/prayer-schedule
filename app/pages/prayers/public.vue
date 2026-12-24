<template>
    <main
        class="v-public-prayers container"
        @click="closePrayerMenu()"
    >
        <PrayerNavigation
            active="public"
            searchable
            :search-query="searchQuery"
            @search="searchQuery = $event"
            @dismiss-overlays="mobilePreviewOpen = false"
        />

        <section class="library-shell">
            <aside
                v-if="filteredPublicPrayers.length"
                class="prayer-list"
            >
                <article
                    v-for="prayer in filteredPublicPrayers"
                    :key="prayer.id"
                    class="prayer-row"
                    :class="{ selected: prayer.id === selectedPrayerId }"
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
                            <SvgDots alt="" height="22" width="22" />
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
                                v-if="loggedIn && prayer.isOwner"
                                class="public-prayer-menu__item"
                                :to="`/prayer/${prayer.id}/edit`"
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
                    <button
                        class="prayer-row__select"
                        type="button"
                        :aria-label="`Preview ${prayer.title}`"
                        :aria-describedby="`prayer-preview-${prayer.id} prayer-meta-${prayer.id}`"
                        @click="onSelectPrayer(prayer.id)"
                    >
                        <strong>{{ prayer.title }}</strong>
                        <span
                            :id="`prayer-preview-${prayer.id}`"
                            class="prayer-row__preview"
                        >{{ prayer.readPreview || prayer.preview }}</span>
                        <span
                            :id="`prayer-meta-${prayer.id}`"
                            class="prayer-row__meta"
                        >
                            <span>{{ prayer.totalDays }} {{ prayer.totalDays === 1 ? 'day' : 'days' }}</span>
                            <span
                                v-if="prayer.isAdded"
                                class="prayer-chip"
                            >In my prayers</span>
                        </span>
                    </button>
                </article>
            </aside>
            <aside
                v-else-if="publicPrayers.length"
                class="prayer-list search-empty"
                aria-live="polite"
            >
                No prayers match “{{ searchQuery }}”.
            </aside>

            <article
                v-if="selectedPrayer"
                class="prayer-reader"
            >
                <p class="eyebrow">{{ selectedPrayer.creatorName || 'Prayer List' }}</p>
                <h2>{{ previewTitle }}</h2>
                <PublicPrayerContent
                    :title="selectedPrayer.title"
                    :total-days="selectedPrayer.totalDays"
                    :detail="selectedPrayerDetail"
                    :loading="previewPending"
                    :failed="previewFailed"
                    @day-change="onPreviewDayChange"
                />
                <div class="actions">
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
                        v-if="selectedPrayer.isOwner"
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
            </article>

            <section
                v-else
                class="empty-state"
            >
                <h2>{{ publicPrayers.length ? 'No matching prayers' : 'No public prayers yet' }}</h2>
                <p>{{ publicPrayers.length ? 'Try a different search.' : 'When someone makes a prayer public, it will appear here for others to pray with.' }}</p>
            </section>

            <SlideUpPanel
                :open="mobilePreviewOpen && Boolean(selectedPrayer)"
                :label="previewTitle"
                panel-class="prayer-preview-panel"
                @close="mobilePreviewOpen = false"
            >
                <template v-if="selectedPrayer">
                    <div class="mobile-prayer-preview">
                        <p class="eyebrow">{{ selectedPrayer.creatorName || 'Prayer List' }}</p>
                        <PublicPrayerContent
                            :title="selectedPrayer.title"
                            :total-days="selectedPrayer.totalDays"
                            :detail="selectedPrayerDetail"
                            :loading="previewPending"
                            :failed="previewFailed"
                            @day-change="onPreviewDayChange"
                        />
                        <div class="actions">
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
                                v-if="selectedPrayer.isOwner"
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
        </section>
    </main>
</template>

<script setup lang="ts">
import { nextTick } from 'vue';
import { formatPrayerTitle } from '~~/shared/prayer';
import type { PrayerPreviewDetail, PublicPrayerSummary } from '~~/shared/prayer';

const route = useRoute();
const router = useRouter();
const { loggedIn } = useUserSession();
const { data, refresh } = await useFetch<PublicPrayerSummary[]>('/api/prayers/public');
const publicPrayers = computed<PublicPrayerSummary[]>(() => data.value || []);
const searchQuery = ref('');
const filteredPublicPrayers = computed<PublicPrayerSummary[]>(() => {
    const query = searchQuery.value.trim().toLocaleLowerCase();
    return query ? publicPrayers.value.filter((prayer) => prayer.title.toLocaleLowerCase().includes(query)) : publicPrayers.value;
});
const selectedPrayerId = ref<string | null>(null);
const mobilePreviewOpen = ref(false);
const updatingPrayerId = ref<string | null>(null);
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
    async ([prayerId, dayNumber], _, onCleanup) => {
        selectedPrayerDetail.value = null;
        previewFailed.value = false;

        if (!prayerId) {
            previewPending.value = false;
            return;
        }

        const controller = new AbortController();
        onCleanup(() => controller.abort());
        previewPending.value = true;

        try {
            selectedPrayerDetail.value = await $fetch<PrayerPreviewDetail>(`/api/prayer/${prayerId}`, {
                query: dayNumber ? { day: dayNumber } : {},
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
    { immediate: true },
);

watch(
    [filteredPublicPrayers, () => route.query.preview],
    ([items]) => {
        const requestedPreviewId = typeof route.query.preview === 'string' ? route.query.preview : null;
        const requestedPrayer = requestedPreviewId ? items.find((item) => item.id === requestedPreviewId) : null;

        if (requestedPrayer && requestedPreviewId !== restoredPreviewId.value) {
            restoredPreviewId.value = requestedPreviewId;
            selectedPrayerId.value = requestedPrayer.id;
            mobilePreviewOpen.value = import.meta.client && window.matchMedia('(width < 1400px)').matches;
            return;
        }

        if (!items.length) {
            selectedPrayerId.value = null;
            mobilePreviewOpen.value = false;
            return;
        }

        if (!items.some((item) => item.id === selectedPrayerId.value)) {
            selectedPrayerId.value = items[0]?.id ?? null;
            mobilePreviewOpen.value = false;
        }
    },
    { immediate: true },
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
    if (updatingPrayerId.value === prayer.id) {
        return prayer.isAdded ? 'Removing' : 'Adding';
    }

    return prayer.isAdded ? 'Remove from prayers' : 'Add to my prayers';
}

function onSelectPrayer(prayerId: string) {
    selectedPrayerId.value = prayerId;
    mobilePreviewOpen.value = import.meta.client && window.matchMedia('(width < 1400px)').matches;
}

function onPreviewDayChange(dayNumber: number) {
    selectedPreviewDay.value = dayNumber;
}

async function onTogglePrayer(prayer: PublicPrayerSummary) {
    if (updatingPrayerId.value !== null) {
        return;
    }

    updatingPrayerId.value = prayer.id;

    try {
        if (prayer.isAdded) {
            if (prayer.isOwner) {
                await $fetch(`/api/prayer/${prayer.id}/remove`, { method: 'delete' });
            } else {
                await $fetch('/api/prayer', {
                    method: 'delete',
                    query: { id: prayer.id },
                });
            }
        } else {
            await $fetch(`/api/prayer/${prayer.id}/add`, {
                method: 'post',
                body: {
                    listName: 'default',
                },
            });
        }
        await refresh();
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
    mobilePreviewOpen.value = false;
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
    min-height: 100vh;
    padding-block: 0 6rem;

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

    .library-shell {
        display: grid;
        grid-template-columns: minmax(24rem, 34rem) minmax(0, 1fr);
        gap: 2rem;
        align-items: start;
        margin-top: 2rem;
    }

    .prayer-list,
    .prayer-reader,
    .empty-state {
        border: 1px solid var(--color-border);
        border-radius: var(--card-radius, 0.8rem);
        corner-shape: var(--surface-corner);
        background: var(--color-surface);
    }

    .prayer-list {
        display: grid;
        gap: 1rem;
        overflow: visible;
    }

    .search-empty {
        padding: 1.6rem;
        color: var(--color-text-muted);
        font-size: 1.5rem;
    }

    .prayer-row {
        position: relative;
        display: grid;
        gap: 0.5rem;
        border-bottom: 1px solid var(--color-border);
        background: transparent;
        color: var(--color-text);
        text-align: left;
    }

    .prayer-row:has(.public-prayer-menu__trigger[aria-expanded='true']) {
        z-index: 2;
    }

    .public-prayer-menu {
        position: absolute;
        top: 0.8rem;
        right: 0.8rem;
        z-index: 5;
    }

    .public-prayer-menu__trigger {
        display: grid;
        width: 3.8rem;
        height: 3.8rem;
        place-items: center;
        border: 0;
        border-radius: 999px;
        background: transparent;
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

    .public-prayer-menu__item:hover,
    .public-prayer-menu__item:focus-visible {
        background: var(--color-surface);
    }

    .public-prayer-menu__item:focus-visible {
        outline: 2px solid var(--color-text);
        outline-offset: -2px;
    }

    .public-prayer-menu__item:disabled {
        cursor: not-allowed;
        opacity: 0.6;
    }

    .prayer-row__select {
        display: grid;
        width: 100%;
        gap: 0.5rem;
        padding: 1.4rem 5.6rem 0.4rem 1.4rem;
        border: 0;
        background: transparent;
        color: inherit;
        cursor: pointer;
        font: inherit;
        text-align: left;
    }

    .prayer-row__select:focus-visible {
        outline: 2px solid var(--color-text);
        outline-offset: -2px;
    }

    .prayer-row .prayer-row__preview {
        display: -webkit-box;
        overflow: hidden;
        color: var(--color-text-muted);
        font-size: 1.45rem;
        font-weight: 400;
        line-height: 1.45;
        text-transform: none;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
    }

    .prayer-row .prayer-row__meta {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.8rem;
        color: var(--color-text-muted);
        font-size: 1.2rem;
        font-weight: 800;
        text-transform: uppercase;
    }

    .prayer-row .prayer-chip {
        padding: 0.3rem 0.7rem;
        border: 1px solid var(--color-border-2);
        border-radius: 999px;
        background: var(--color-surface-2);
        color: var(--color-text);
        font-size: 1.05rem;
        line-height: 1.3;
        text-transform: none;
    }

    .prayer-row.selected {
        background: var(--color-surface-2);
    }

    .prayer-row span,
    .eyebrow {
        color: var(--color-text-muted);
        font-size: 1.3rem;
        font-weight: 800;
        text-transform: uppercase;
    }

    .prayer-reader,
    .empty-state {
        display: grid;
        gap: 1.4rem;
        padding: 2.4rem;
    }

    @media (width >= 1400px) {
        .prayer-reader {
            position: sticky;
            top: 2rem;
            align-self: start;
            max-height: calc(100dvh - 4rem);
            overflow-y: auto;
            overscroll-behavior: contain;
        }
    }

    h2 {
        font-size: 4rem;
        line-height: 1.08;
    }

    .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem;
        margin-top: 1rem;
    }

    .mobile-prayer-preview {
        display: grid;
        gap: 1.2rem;
    }

    @media (width < 1400px) {
        .library-shell {
            grid-template-columns: 1fr;
        }

        .prayer-reader {
            display: none;
        }
    }

    :deep(.slide-up-panel.prayer-preview-panel) {
        z-index: 29;
    }

    @media (width < 1400px) {
        padding-bottom: calc(11rem + env(safe-area-inset-bottom));
    }
}
</style>

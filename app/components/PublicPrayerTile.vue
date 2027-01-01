<template>
    <article class="tile" :class="{ illustrated: hasCover }">
        <slot />
        <button
            class="preview"
            type="button"
            :aria-label="`Preview ${prayer.title}`"
            @click="emit('preview')"
        >
            <span v-if="hasCover" class="cover">
                <img :src="prayer.imageUrl || undefined" alt="" loading="lazy"
                    referrerpolicy="no-referrer" @error="failedCover = prayer.imageUrl" />
            </span>
            <span class="copy">
                <span class="meta">
                    {{ prayer.category || (!prayer.hasVariants && prayer.totalDays > 1 ? 'Multi-day prayer' : 'Prayer') }}
                    <span v-if="prayer.totalDays > 1"> · {{ prayer.totalDays }} {{ prayer.hasVariants ? 'variants' : 'days' }}</span>
                </span>
                <strong>{{ prayer.title }}</strong>
                <span v-if="prayer.showDescription && prayer.description" class="summary">{{ prayer.description }}</span>
                <span v-if="excerpt" class="excerpt" :class="{ extra: prayer.showDescription && prayer.description }">{{ excerpt }}</span>
                <span v-if="prayer.isAdded" class="saved">✓ <span>In my prayers</span></span>
                <span v-else-if="showContributor" class="saved">Contributor</span>
            </span>
        </button>
        <PrayerTags class="public-tags" :tags="prayer.tags" />
        <footer>
            <NuxtLink class="author" :to="`/profile/${prayer.creatorId}`">
                <span class="avatar">
                    {{ author.charAt(0).toLocaleUpperCase() }}
                    <img v-if="prayer.creatorAvatar && !failedAvatar" :src="prayer.creatorAvatar"
                        alt="" loading="lazy" referrerpolicy="no-referrer" @error="failedAvatar = true" />
                </span>
                <span class="name">{{ author }}</span>
            </NuxtLink>
            <span class="prayer-count" :class="{ prayed: prayer.isPrayed }" role="img" :aria-label="countLabel" :title="countLabel">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m2 18 4-5 3.5-10a1.3 1.3 0 0 1 2.5.5V15l-5 6zM12 9q-2-1-2.5 1L8 14m-3 1 4 3" />
                    <path transform="translate(24 0) scale(-1 1)" d="m2 18 4-5 3.5-10a1.3 1.3 0 0 1 2.5.5V15l-5 6zM12 9q-2-1-2.5 1L8 14m-3 1 4 3" />
                </svg>
                <span v-if="prayer.isPrayed" aria-hidden="true">✓</span>{{ prayer.prayerCount }}
            </span>
            <button type="button" :aria-label="`${listLabel} · ${prayer.listCount} lists`"
                :title="listLabel" :aria-pressed="prayer.isAdded" :disabled="updating" @click="emit('toggle')">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <g v-if="showContributor">
                        <circle cx="8" cy="7" r="4" />
                        <path d="M2 21v-2a5 5 0 0 1 5-5h4M12 22l1-4 7-7 3 3-7 7zM18 13l3 3M19 2v6m-3-3h6" />
                    </g>
                    <path v-else d="M3 5h17M3 11h10M3 17h6M17 12v10m-5-5h10" />
                </svg>
                {{ prayer.listCount }}
            </button>
        </footer>
    </article>
</template>

<script setup lang="ts">
import { tileExcerpt, type PublicPrayerSummary } from '~~/shared/prayer';

const { prayer, loggedIn } = defineProps<{
    prayer: PublicPrayerSummary;
    loggedIn: boolean;
    updating: boolean;
}>();
const emit = defineEmits<{ preview: []; toggle: [] }>();
const failedAvatar = ref(false);
const failedCover = ref<string | null>(null);
const hasCover = computed(() => prayer.imageUrl && prayer.imageUrl !== failedCover.value);
const author = computed(() => prayer.creatorName || 'Prayer List');
const excerpt = computed(() => tileExcerpt(prayer));
const countLabel = computed(() => `Prayed ${prayer.prayerCount} ${prayer.prayerCount === 1 ? 'time' : 'times'}${prayer.isPrayed ? ' · Prayed today' : ''}`);
const showContributor = computed(() => loggedIn && prayer.isCollaborator && !prayer.isAdded);
const listLabel = computed(function getListLabel() {
    if (!loggedIn) {
        return 'Sign in to add';
    }

    if (showContributor.value) {
        return 'Add to my prayers · You’re a contributor and can edit this prayer';
    }

    return prayer.isAdded ? 'Remove from prayers' : 'Add to my prayers';
});
</script>

<style scoped>
.tile {
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--card-radius, 1.6rem);
    corner-shape: var(--surface-corner);
    transition: box-shadow 160ms ease, border-color 160ms ease;
    overflow-wrap: anywhere;
}
.tile:hover, .tile:focus-within {
    border-color: var(--color-border-2);
    box-shadow: 0 1rem 3rem rgb(0 0 0 / 6%);
}
.tile:has([aria-expanded="true"]) { z-index: 5; }
.preview {
    display: flex;
    flex: 1;
    flex-direction: column;
    text-align: left;
    border-radius: inherit;
    corner-shape: inherit;
    overflow: hidden;
    width: 100%;
}
.cover { position: relative; width: 100%; height: 23rem; overflow: hidden; }
.cover img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 24%; }
.copy {
    display: flex;
    flex: 1;
    width: 100%;
    min-width: 0;
    flex-direction: column;
    align-items: flex-start;
    gap: 1.5rem;
    padding: 2.8rem;
}
.meta {
    padding-right: 3rem;
    color: var(--ink);
    font-size: 1.35rem;
    font-weight: 800;
    letter-spacing: 0.09em;
    text-transform: uppercase;
}
strong {
    font: 700 clamp(2.8rem, 2vw, 3.8rem)/1.1 Georgia, serif;
    letter-spacing: -0.01em;
    text-wrap: balance;
}
.summary, .excerpt {
    font-size: 1.9rem;
    line-height: 1.55;
}
.excerpt {
    color: var(--color-text-muted);
    font-family: Georgia, serif;
    font-size: 2.1rem;
    display: -webkit-box;
    -webkit-line-clamp: 5;
    -webkit-box-orient: vertical;
    overflow: hidden;
    white-space: pre-line;
}
.extra {
    font-style: italic;
    padding-left: 1.4rem;
    border-left: 2px solid var(--color-border-2);
    -webkit-line-clamp: 3;
}
.saved { color: var(--ink); font-weight: 700; font-size: 1.45rem; }
footer, .author, footer button, .prayer-count, .avatar {
    display: flex;
    align-items: center;
    gap: 0.8rem;
}
footer {
    margin: 0 2.8rem;
    padding-block: 1.2rem;
    border-top: 1px solid var(--color-border);
    font-size: 1.55rem;
    font-weight: 600;
}
.author:hover .name { text-decoration: underline; }
.author { color: inherit; min-width: 0; margin-right: auto; }
.name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.avatar {
    position: relative;
    flex: none;
    justify-content: center;
    width: 3.6rem;
    height: 3.6rem;
    border-radius: 50%;
    background: var(--color-surface-2);
    overflow: hidden;
}
.avatar img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
footer button, .prayer-count {
    color: var(--color-text-muted);
    justify-content: center;
    min-height: 44px;
    min-width: 44px;
    font-variant-numeric: tabular-nums;
}
.public-tags { margin-inline: 2.8rem; }
footer button[aria-pressed="true"] { color: var(--ink); }
.prayer-count.prayed { color: var(--ink); }
svg { width: 2.6rem; height: 2.6rem; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
@media (width >= 1024px) {
    .wide { grid-column: span 2; }
    .wide .preview { flex-direction: row; }
    .wide .cover { width: 45%; min-height: 32rem; height: auto; align-self: stretch; border-radius: 0 0 2rem 0; }
    .wide .copy { padding: 3.6rem; justify-content: center; }
    .wide strong { font-size: clamp(3.6rem, 3vw, 5.6rem); }
    .wide:not(.illustrated) {
        background: color-mix(in srgb, var(--ink) 5%, var(--color-surface));
    }
    .wide:not(.illustrated) .excerpt { font-size: 2.5rem; }
}
@media (width < 640px) {
    .copy { padding: 2.2rem; }
    footer { margin-inline: 2.2rem; }
}
</style>

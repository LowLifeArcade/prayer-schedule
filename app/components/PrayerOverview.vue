<template>
    <button
        v-if="position"
        type="button"
        class="position"
        aria-haspopup="dialog"
        :aria-label="`My Prayers, ${position} of ${items.length}`"
        @click="openOverview"
    >
        {{ position }} of {{ items.length }}
    </button>
    <Teleport to="body">
        <dialog
            ref="overview"
            aria-label="My Prayers"
            @click.self="overview?.close()"
        >
            <div class="panel">
                <header>
                    <div>
                        <strong>My Prayers</strong>
                        <p>{{ completed }} of {{ items.length }} prayed today</p>
                    </div>
                    <button
                        type="button"
                        @click="overview?.close()"
                    >
                        Close
                    </button>
                </header>
                <div class="list">
                    <NuxtLink
                        v-for="item in items"
                        :key="item.id"
                        replace
                        :to="`/prayer/${item.id}?day=${item.currentDayNumber || 1}`"
                        :aria-current="item.id === prayerId ? 'step' : undefined"
                        @click.capture="selectPrayer($event, item.id)"
                    >
                        <span
                            :aria-label="item.isPrayed ? 'Prayed' : 'Not prayed'"
                            role="img"
                        >
                            {{ item.isPrayed ? '✓' : '○' }}
                        </span>
                        <span>{{ item.title }}</span>
                        <small v-if="item.id === prayerId">Here</small>
                    </NuxtLink>
                </div>
            </div>
        </dialog>
    </Teleport>
</template>

<script setup lang="ts">
import type { PrayerSummary } from '~~/shared/prayer';

const props = defineProps<{
    items: PrayerSummary[];
    prayerId: string;
}>();
const overview = ref<HTMLDialogElement>();
const position = computed(() => props.items.findIndex((item) => item.id === props.prayerId) + 1);
const completed = computed(() => props.items.filter((item) => item.isPrayed).length);

function openOverview() {
    overview.value?.showModal();
    overview.value?.querySelector('[aria-current]')?.scrollIntoView({
        block: 'center',
    });
}

function selectPrayer(event: MouseEvent, id: string) {
    if (id === props.prayerId) {
        event.preventDefault();
    }

    overview.value?.close();
}
</script>

<style scoped>
.position,
button {
    color: var(--color-text);
    padding: 1rem;
    white-space: nowrap;
    font-size: 1.45rem;
}
dialog {
    padding: 0;
    margin: auto;
    width: min(46rem, 100%);
    background: var(--color-surface, white);
    color: var(--color-text);
    border: none;
    border-radius: 2rem;
}
dialog::backdrop {
    background: rgb(0 0 0 / 35%);
}
.panel {
    display: flex;
    flex-direction: column;
    max-height: 76dvh;
    padding: 1.6rem 1.6rem max(1.6rem, env(safe-area-inset-bottom));
}
header,
a {
    display: flex;
    align-items: center;
    gap: 1.2rem;
    padding: 1.4rem 1rem;
    color: inherit;
    font-size: 1.7rem;
    text-decoration: none;
    border-radius: 1rem;
    overflow-wrap: anywhere;
}
header {
    justify-content: space-between;
}
p,
small {
    color: var(--color-text-muted);
    font-size: 1.4rem;
    margin: 0;
}
small {
    margin-left: auto;
}
.list {
    overflow: auto;
    overscroll-behavior: contain;
}
a:hover,
a[aria-current],
button:hover {
    background: var(--color-surface-2);
}
@media (max-width: 760px) {
    dialog {
        max-width: 100%;
        margin: auto 0 0;
        border-radius: 2rem 2rem 0 0;
    }
}
</style>

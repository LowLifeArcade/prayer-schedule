<template>
    <div
        v-if="position"
        class="daily-progress"
    >
        <span>Prayer {{ position }} of {{ list.length }}</span>
        <span>{{ prayed }} prayed today</span>
        <progress
            aria-label="Prayers prayed today"
            :value="prayed"
            :max="list.length"
        />
    </div>
</template>

<script setup lang="ts">
import type { PrayerSummary } from '~~/shared/prayer';

const props = defineProps<{
    prayerId: string;
    prayers: PrayerSummary[];
}>();
const list = computed(() => props.prayers.filter((item) => !item.isDraft).sort((a, b) => a.pos - b.pos));
const position = computed(() => list.value.findIndex((item) => item.id === props.prayerId) + 1);
const prayed = computed(() => list.value.filter((item) => item.isPrayed).length);
</script>

<style scoped>
.daily-progress {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.8rem;
    width: 100%;
    margin-bottom: 1.4rem;
    font-size: 1.4rem;
    color: var(--color-text-muted);
}
progress {
    width: 100%;
    height: 0.4rem;
    accent-color: currentColor;
}
</style>

<template>
    <div
        v-if="visible && tags?.length"
        class="prayer-tags"
    >
        <span
            v-for="tag in tags"
            :key="tag"
            >{{ tag }}</span
        >
    </div>
</template>
<script setup lang="ts">
defineProps<{ tags?: string[] }>();
const visible = useTagVisibility();
</script>
<style scoped>
.prayer-tags {
    display: flex;
    gap: 0.5rem;
    overflow-x: auto;
    flex: none;
    padding-block: 0.5rem;
    max-width: 100%;
}
span {
    font-size: 1.35rem;
    white-space: nowrap;
    border-radius: 2rem;
    padding: 0.35rem 0.9rem;
    background: var(--color-surface-2);
    color: var(--color-text);
}
</style>

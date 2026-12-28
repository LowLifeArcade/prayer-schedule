<template>
    <ul class="chips" aria-label="Interests">
        <li v-for="tag in tags" :key="tag">
            <button v-if="editable" type="button" :aria-label="`Remove ${tag}`" @click="emit('remove', tag)">
                {{ tag }} <span aria-hidden="true">×</span>
            </button>
            <span v-else>{{ tag }}</span>
        </li>
    </ul>
</template>

<script setup lang="ts">
defineProps<{ tags: string[]; editable?: boolean }>();
const emit = defineEmits<{ remove: [tag: string] }>();
</script>

<style scoped>
.chips { display: flex; flex-wrap: wrap; gap: 1rem; list-style: none; padding: 0; }
li {
    border: 1px solid var(--color-border-2);
    border-radius: 1.6rem;
    corner-shape: var(--surface-corner);
    background: var(--color-surface);
    font-size: 1.85rem;
    font-weight: 600;
    overflow-wrap: anywhere;
    max-width: 100%;
}
li > * { display: block; padding: 0.9rem 1.6rem; }
button { min-height: 44px; }
button span { margin-left: 0.6rem; }
button:hover { text-decoration: line-through; }
</style>

<template>
    <span
        v-if="color"
        aria-hidden="true"
        :style="{ backgroundColor: color }"
    />
</template>

<script setup lang="ts">
defineProps<{ color?: string }>();
</script>

<style scoped>
span {
    display: inline-block;
    flex: none;
    width: 0.75em;
    height: 0.75em;
    border-radius: 50%;
    border: 1px solid color-mix(in srgb, currentColor 35%, transparent);
}
</style>

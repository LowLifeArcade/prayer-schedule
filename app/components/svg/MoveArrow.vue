<template>
    <svg
        aria-hidden="true"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
    >
        <path :d="direction === 'up' ? 'M12 20V4 M5 11L12 4L19 11' : 'M12 4V20 M5 13L12 20L19 13'" />
    </svg>
</template>

<script setup lang="ts">
defineProps<{ direction: 'up' | 'down' }>();
</script>

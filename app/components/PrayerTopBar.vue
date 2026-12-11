<template>
    <PrayerNavigation
        active="context"
        :title="title"
        :searchable="searchable"
        :show-mark-all-not-prayed="showMarkAllNotPrayed"
        show-back
        @back="emit('back')"
        @search="emit('search', $event)"
        @mark-all-not-prayed="emit('markAllNotPrayed')"
    />
</template>

<script setup lang="ts">
defineProps<{
    title: string;
    searchable?: boolean;
    showMarkAllNotPrayed?: boolean;
}>();

const emit = defineEmits<{
    back: [];
    search: [query: string];
    markAllNotPrayed: [];
}>();
</script>

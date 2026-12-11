<template>
    <PrayerNavigation
        active="context"
        :title="title"
        :searchable="searchable"
        :show-mark-all-not-prayed="showMarkAllNotPrayed"
        :context-actions="contextActions"
        show-back
        @back="emit('back')"
        @search="emit('search', $event)"
        @mark-all-not-prayed="emit('markAllNotPrayed')"
        @context-action="emit('contextAction', $event)"
    />
</template>

<script setup lang="ts">
defineProps<{
    title: string;
    searchable?: boolean;
    showMarkAllNotPrayed?: boolean;
    contextActions?: Array<{ id: string; label: string }>;
}>();

const emit = defineEmits<{
    back: [];
    search: [query: string];
    markAllNotPrayed: [];
    contextAction: [id: string];
}>();
</script>

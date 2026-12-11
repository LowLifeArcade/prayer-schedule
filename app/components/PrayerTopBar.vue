<template>
    <PrayerNavigation
        active="context"
        :title="title"
        :searchable="searchable"
        show-back
        @back="emit('back')"
        @search="emit('search', $event)"
    />
</template>

<script setup lang="ts">
defineProps<{
    title: string;
    searchable?: boolean;
}>();

const emit = defineEmits<{
    back: [];
    search: [query: string];
}>();
</script>

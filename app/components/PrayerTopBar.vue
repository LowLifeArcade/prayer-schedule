<template>
    <PrayerNavigation
        active="context"
        :title="title"
        :searchable="searchable"
        :search-query="searchQuery"
        show-search-results
        :search-match-count="searchMatchCount"
        :active-search-match="activeSearchMatch"
        :context-actions="contextActions"
        :back-on-title="backOnTitle"
        show-back
        @home="emit('home')"
        @back="emit('back')"
        @search="emit('search', $event)"
        @previous-search-match="emit('previousSearchMatch')"
        @next-search-match="emit('nextSearchMatch')"
        @context-action="emit('contextAction', $event)"
    >
        <template #reader-position>
            <slot name="reader-position" />
        </template>
        <template #bookmark>
            <slot name="bookmark" />
        </template>
        <template #reader-actions>
            <slot name="reader-actions" />
        </template>
        <template #compact-actions>
            <slot name="compact-actions" />
        </template>
    </PrayerNavigation>
</template>

<script setup lang="ts">
defineProps<{
    title: string;
    backOnTitle?: boolean;
    searchable?: boolean;
    searchQuery?: string;
    searchMatchCount?: number;
    activeSearchMatch?: number;
    contextActions?: Array<{ id: string; label: string }>;
}>();

const emit = defineEmits<{
    back: [];
    home: [];
    search: [query: string];
    previousSearchMatch: [];
    nextSearchMatch: [];
    contextAction: [id: string];
}>();
</script>

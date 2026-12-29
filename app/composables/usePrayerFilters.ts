import type { PrayerFilter } from '~~/shared/prayer/filters';

export function usePrayerFilters() {
    const { user } = useUserSession();
    return useFetch<PrayerFilter[]>('/api/filters', {
        key: computed(() => 'prayer-filters-' + user.value?.uid),
        immediate: Boolean(user.value),
        default: () => [],
    });
}

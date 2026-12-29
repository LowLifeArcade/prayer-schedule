import { matchesFilter } from '~~/shared/prayer/filters';
import { nextUnprayed, orderedPrayers } from '~~/shared/prayer/navigation';
import type { PrayerSummary } from '~~/shared/prayer';

export function usePrayerNavigation(prayerId: string) {
    const router = useRouter();
    const { loggedIn } = useUserSession();
    const { prefetchPrayerDetail } = usePrayerDetailCache();
    const { data: prayers, pending: loadingList, refresh: refreshList } = useFetch<PrayerSummary[]>('/api/prayers', {
        immediate: loggedIn.value,
    });
    usePrayerReset(function refreshToday() {
        if (loggedIn.value) {
            void refreshList();
        }
    });

    const previousOnly = useState('previous-prayers-only', () => false);
    const { data: filters } = usePrayerFilters();
    const activeId = useState('active-prayer-filter', () => '');
    const readerPrayers = computed(() => {
        const all = loggedIn.value ? orderedPrayers(prayers.value ?? []) : [];
        const filter = filters.value.find(item => item.id === activeId.value);
        const items = filter && all.some(item => item.id === prayerId && matchesFilter(item, filter))
            ? all.filter(item => matchesFilter(item, filter))
            : all;
        if (previousOnly.value && items.some(item => item.id === prayerId && item.previousDate)) {
            return items.filter(item => item.previousDate);
        }

        return items;
    });
    const neighbors = computed(function getNeighbors() {
        const items = readerPrayers.value;
        const index = items.findIndex((item) => item.id === prayerId);
        if (index < 0) {
            return {};
        }

        return {
            previous: items[index - 1],
            next: items[index + 1],
            unprayed: nextUnprayed(items, prayerId),
        };
    });

    if (import.meta.client) {
        watchEffect(function preloadNextPrayer() {
            const target = neighbors.value.unprayed;
            if (target) {
                void prefetchPrayerDetail(target.id, target.currentDayNumber).catch(function onPrefetchError(error) {
                    console.warn('Could not preload next prayer', error);
                });
            }
        });
    }

    function move(direction: 'previous' | 'next' | 'unprayed') {
        const target = neighbors.value[direction];
        if (!target) {
            return;
        }

        return router.replace({
            name: 'prayer-prayerId',
            params: {
                prayerId: target.id,
            },
            query: {
                day: target.currentDayNumber || 1,
            },
        });
    }

    let start: Touch | undefined;

    function onTouchStart(event: TouchEvent) {
        start = undefined;
        if (event.touches.length !== 1 || !(event.target instanceof Element)) {
            return;
        }

        if (event.target.closest('button, a, input, textarea, select, .day-controls, [role="menu"]')) {
            return;
        }

        const touch = event.touches[0];
        if (touch && touch.clientX > 24 && touch.clientX < window.innerWidth - 24) {
            start = touch;
        }
    }

    function cancelSwipe() {
        start = undefined;
    }

    function onTouchEnd(event: TouchEvent) {
        const origin = start;
        cancelSwipe();
        const end = event.changedTouches[0];
        if (!origin || !end || event.touches.length || !window.getSelection()?.isCollapsed) {
            return;
        }

        const horizontalDistance = end.clientX - origin.clientX;
        const verticalDistance = end.clientY - origin.clientY;
        if (Math.abs(horizontalDistance) >= 64 && Math.abs(horizontalDistance) > 2 * Math.abs(verticalDistance)) {
            void move(horizontalDistance < 0 ? 'next' : 'previous');
        }
    }

    return {
        readerPrayers,
        neighbors,
        loadingList,
        refreshList,
        move,
        onTouchStart,
        onTouchEnd,
        cancelSwipe,
    };
}

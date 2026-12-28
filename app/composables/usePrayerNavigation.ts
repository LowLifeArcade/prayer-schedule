import type { PrayerSummary } from '~~/shared/prayer';

export function usePrayerNavigation(prayerId: string) {
    const router = useRouter();
    const { loggedIn } = useUserSession();
    const { data: prayers } = useFetch<PrayerSummary[]>('/api/prayers', {
        immediate: loggedIn.value,
    });
    const neighbors = computed(function getNeighbors() {
        if (!loggedIn.value) {
            return {};
        }

        const items = prayers.value?.filter(item => !item.isDraft).sort((first, second) => first.pos - second.pos) ?? [];
        const index = items.findIndex(item => String(item.id) === prayerId);
        return index < 0 ? {} : { previous: items[index - 1], next: items[index + 1] };
    });

    function move(direction: 'previous' | 'next') {
        const target = neighbors.value[direction];
        if (!target) {
            return;
        }

        return router.replace({
            name: 'prayer-prayerId',
            params: { prayerId: target.id },
            query: { day: target.currentDayNumber || 1 },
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

    return { neighbors, move, onTouchStart, onTouchEnd, cancelSwipe };
}

import { prayerDate } from '~~/shared/prayer';

export function useReadingPosition(prayerId: string, day: Ref<number>, ready: Ref<boolean>) {
    const { user } = useUserSession();
    const returnId = useState<string | null>('return-prayer', () => null);
    let frame = 0;
    let offset = 0;
    let restored = false;

    function savePosition() {
        if (!restored || !user.value || !ready.value) {
            return;
        }

        try {
            localStorage.setItem(
                `reading-position:${user.value.uid}`,
                JSON.stringify({
                    prayerId,
                    day: day.value,
                    date: prayerDate(new Date()),
                    offset,
                }),
            );
        } catch {
            // Reading must still work when browser storage is disabled.
        }
    }

    function trackScroll() {
        if (restored) {
            offset = window.scrollY;
        }
    }

    function restorePosition() {
        if (!ready.value || restored || !user.value) {
            return;
        }

        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(function restoreAfterNavigation() {
            if (!ready.value || !user.value) {
                return;
            }

            try {
                const saved = JSON.parse(localStorage.getItem(`reading-position:${user.value.uid}`) || 'null');
                if (
                    saved?.prayerId === prayerId &&
                    saved.day === day.value &&
                    saved.date === prayerDate(new Date()) &&
                    Number.isFinite(saved.offset)
                ) {
                    window.scrollTo(0, saved.offset);
                }
            } catch {
                // Ignore unavailable storage or an unreadable position.
            }

            restored = true;
            trackScroll();
        });
    }

    watch(day, function resetDay() {
        restored = false;
    });
    watch([ready, day], restorePosition, {
        flush: 'post',
    });
    onMounted(function startTracking() {
        restorePosition();
        window.addEventListener('scroll', trackScroll);
        window.addEventListener('pagehide', savePosition);
        document.addEventListener('visibilitychange', savePosition);
    });
    onBeforeRouteLeave(function rememberReader(to) {
        savePosition();
        returnId.value = to.path === '/' ? prayerId : null;
    });
    onBeforeUnmount(function stopTracking() {
        cancelAnimationFrame(frame);
        window.removeEventListener('scroll', trackScroll);
        window.removeEventListener('pagehide', savePosition);
        document.removeEventListener('visibilitychange', savePosition);
    });
}

import { nextPrayerReset, prayerDate } from '~~/shared/prayer';

export function usePrayerReset(refresh: () => void) {
    let timer: ReturnType<typeof setTimeout>;
    let previous = prayerDate(new Date());

    function checkDate() {
        clearTimeout(timer);
        const now = new Date();
        const current = prayerDate(now);
        if (current !== previous) {
            previous = current;
            refresh();
        }

        timer = setTimeout(checkDate, nextPrayerReset(now) - now.getTime() + 100);
    }

    onMounted(() => {
        checkDate();
        document.addEventListener('visibilitychange', checkDate);
        window.addEventListener('pageshow', checkDate);
    });
    onBeforeUnmount(() => {
        clearTimeout(timer);
        document.removeEventListener('visibilitychange', checkDate);
        window.removeEventListener('pageshow', checkDate);
    });
}

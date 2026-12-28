import { prayerDate } from '~~/shared/prayer';

interface PrayerBookmark {
    id: string;
    day: number;
    offset: number;
    autoDate?: string;
}

export function usePrayerBookmark() {
    const { user } = useUserSession();
    const bookmark = ref<PrayerBookmark | null>(null);
    const key = computed(() => user.value?.uid && `prayer-bookmark:${user.value.uid}`);

    function load() {
        bookmark.value = null;
        if (!key.value) {
            return;
        }

        try {
            const saved = JSON.parse(localStorage.getItem(key.value) || 'null');
            if (
                typeof saved?.id === 'string' &&
                Number.isInteger(saved.day) &&
                saved.day > 0 &&
                Number.isFinite(saved.offset) &&
                (!saved.autoDate || saved.autoDate === prayerDate(new Date()))
            ) {
                bookmark.value = saved;
            }
        } catch {
            // Storage may be disabled or unreadable.
        }
    }

    onMounted(load);
    watch(key, load);
    usePrayerReset(load);

    function save(place: PrayerBookmark | null, silent = false) {
        if (!key.value) {
            return;
        }

        try {
            if (place) {
                localStorage.setItem(key.value, JSON.stringify(place));
            } else {
                localStorage.removeItem(key.value);
            }

            bookmark.value = place;
        } catch {
            if (!silent) {
                window.alert('Could not update the bookmark. Check that this browser allows site storage.');
            }
        }
    }

    function bookmarkOnLeave(id: string, day: number, offset: number) {
        // An explicit bookmark stays pinned until it is removed or completed.
        if (bookmark.value && !bookmark.value.autoDate) {
            return;
        }

        save(
            {
                id,
                day,
                offset,
                autoDate: prayerDate(new Date()),
            },
            true,
        );
    }

    function clearBookmark(id: string, day?: number) {
        if (bookmark.value?.id === id && (day === undefined || bookmark.value.day === day)) {
            save(null);
        }
    }

    function toggleBookmark(id: string, day: number, offset = 0) {
        if (bookmark.value?.id === id && bookmark.value.day === day) {
            save(null);
            return;
        }

        save({
            id,
            day,
            offset,
        });
    }

    return {
        bookmark,
        bookmarkOnLeave,
        toggleBookmark,
        clearBookmark,
    };
}

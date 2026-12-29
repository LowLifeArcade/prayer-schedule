export function useReaderWakeLock(editing: Ref<boolean>) {
    const enabled = useState('reader-wake-lock', () => false);
    const supported = ref(false);
    const failed = ref(false);
    let lock: WakeLockSentinel | undefined;
    let version = 0;

    function release() {
        version++;
        void lock?.release();
        lock = undefined;
    }

    async function update() {
        release();
        failed.value = false;

        if (!enabled.value || !supported.value || document.hidden || editing.value) {
            return;
        }

        const request = version;
        try {
            const result = await navigator.wakeLock.request('screen');
            if (request !== version) {
                await result.release();
                return;
            }

            lock = result;
        } catch {
            if (request === version) {
                enabled.value = false;
                failed.value = true;
            }
        }
    }

    onMounted(function start() {
        supported.value = 'wakeLock' in navigator;
        document.addEventListener('visibilitychange', update);
        void update();
    });

    watch([editing, enabled], function refresh() {
        if (!enabled.value && failed.value) {
            return;
        }

        void update();
    });

    onBeforeUnmount(function stop() {
        document.removeEventListener('visibilitychange', update);
        release();
    });

    return {
        enabled,
        failed,
        supported,
    };
}

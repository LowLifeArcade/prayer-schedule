<template>
    <div
        v-if="completion"
        class="prayer-undo"
        role="status"
    >
        <span>{{ failed ? 'Unable to undo' : 'Marked prayed' }}</span>
        <button
            type="button"
            :disabled="saving"
            :aria-label="`Undo marking ${completion.title} prayed`"
            @click="undo"
        >
            Undo
        </button>
    </div>
</template>

<script setup lang="ts">
import { prayerDate } from '~~/shared/prayer';

const interactionFetch = useInteractionFetch();

const completion = usePrayerUndo();
const { user } = useUserSession();
const router = useRouter();
const saving = ref(false);
const failed = ref(false);

function dismiss() {
    completion.value = null;
}

watch(router.currentRoute, dismiss);
watch(() => user.value?.uid, dismiss);
watch(completion, function scheduleDismissal(value, previous, cleanup) {
    failed.value = false;
    if (!value) {
        return;
    }

    const timeout = setTimeout(dismiss, 8000);
    cleanup(() => clearTimeout(timeout));
});

async function undo() {
    const item = completion.value;
    if (!item || item.uid !== user.value?.uid || item.date !== prayerDate(new Date())) {
        dismiss();
        return;
    }

    saving.value = true;
    try {
        await interactionFetch(`/api/prayer/${item.prayerId}/progress`, {
            method: 'post',
            body: {
                dayNumber: 1,
                isComplete: false,
            },
        });
        if (completion.value === item) {
            dismiss();
            await router.replace(`/prayer/${item.prayerId}`);
        }
    } catch {
        failed.value = true;
    } finally {
        saving.value = false;
    }
}
</script>

<style scoped>
.prayer-undo {
    position: fixed;
    z-index: 45;
    bottom: calc(8rem + max(1.2rem, env(safe-area-inset-bottom)));
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 0.75rem;
    white-space: nowrap;
    border-radius: 1rem;
    padding: 0 0.75rem 0 1.5rem;
    background: var(--color-surface);
    color: var(--color-text);
    box-shadow: 0 2px 14px #0003;
    font-size: 1.6rem;
}

button {
    color: inherit;
    background: transparent;
    text-decoration: underline;
    min-height: 44px;
    padding: 0 1rem;
}
</style>

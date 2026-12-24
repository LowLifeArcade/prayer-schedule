<template>
    <div
        v-if="loggedIn"
        class="v-prayer-edit"
    >
        <PrayerTopBar
            :title="prayer.title || 'Untitled prayer'"
            @back="onBack"
            @home="onHome"
        >
            <template #compact-actions>
                <button type="button" class="bar-action" :disabled="saving" @click="discardTarget = 'back'">
                    Cancel
                </button>
                <button type="submit" form="edit-prayer" class="bar-action bar-save" :disabled="saving">
                    {{ saving ? 'Saving…' : 'Save' }}
                </button>
            </template>
        </PrayerTopBar>

        <form
            id="edit-prayer"
            class="prayer-form"
            @submit.prevent="onSave"
        >
            <div class="edit-fields">
                <PrayerEditorFields :editor="editor" hide-options />
            </div>
            <aside class="edit-panel" aria-label="Editing prayer">
                <header class="edit-mode">
                    <p>Editing</p>
                    <h2>{{ prayer.title || 'Untitled prayer' }}</h2>
                    <dl class="edit-dates">
                        <div v-for="(timestamp, label) in dates" :key="label">
                            <dt>{{ label }}</dt>
                            <dd>
                                <NuxtTime v-if="timestamp" :datetime="new Date(timestamp * 1000)" date-style="medium" />
                                <template v-else>—</template>
                            </dd>
                        </div>
                    </dl>
                    <div class="edit-options">
                        <PrayerEditorOptions :editor="editor" />
                    </div>
                </header>
                <p v-if="errorMessage" role="alert" class="error">{{ errorMessage }}</p>
                <div class="btns">
                    <button type="submit" class="btn form" :disabled="saving">
                        {{ saving ? 'Saving' : 'Save Changes' }}
                    </button>
                    <button type="button" class="btn cancel" :disabled="saving" @click="discardTarget = 'back'">
                        Cancel
                    </button>
                </div>
            </aside>
        </form>
        <ConfirmModal
            :open="Boolean(discardTarget)"
            title="Discard changes?"
            message="Your edits to this prayer have not been saved."
            confirm-label="Discard"
            cancel-label="Keep editing"
            @confirm="confirmCancelEdit"
            @cancel="discardTarget = null"
        />
    </div>
</template>

<script setup>
definePageMeta({
    middleware: 'auth',
});

const route = useRoute();
const router = useRouter();
const prayerId = route.params.prayerId;
const { loggedIn } = useUserSession();
const { data } = await useFetch(`/api/prayer/${prayerId}`);
const dates = computed(() => ({ Created: data.value?.created_at, 'Last edited': data.value?.updated_at }));
const saving = ref(false);
const errorMessage = ref('');
const discardTarget = ref(null);
let initialPrayer;

const editor = usePrayerEditor();
const { prayer, load: loadPrayerEditor, buildPrayerPayload } = editor;

watch(
    data,
    (value) => {
        if (!value?.id) return;
        loadPrayerEditor(value);
        initialPrayer = JSON.stringify(prayer);
    },
    { immediate: true },
);

async function onSave() {
    if (saving.value) return;
    saving.value = true;
    errorMessage.value = '';

    try {
        await $fetch(`/api/prayer/${prayerId}`, {
            method: 'put',
            body: buildPrayerPayload(),
        });
        await returnFromEdit();
    } catch (error) {
        console.error({ error });
        errorMessage.value = 'Could not save this prayer.';
    } finally {
        saving.value = false;
    }
}

function onHome() {
    if (saving.value) return;
    if (JSON.stringify(prayer) === initialPrayer) return router.push('/');
    discardTarget.value = 'home';
}

function confirmCancelEdit() {
    const destination = discardTarget.value;
    discardTarget.value = null;
    if (destination === 'home') return router.push('/');
    void returnFromEdit();
}

function onBack() {
    void returnFromEdit();
}

function returnFromEdit() {
    const returnTo = route.query.returnTo;

    if (typeof returnTo === 'string' && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
        return router.replace(returnTo);
    }

    if (window.history.state?.back) {
        return router.back();
    }

    return router.push(`/prayer/${prayerId}`);
}
</script>

<style scoped>
.v-prayer-edit {
    min-height: 100vh;
    padding-bottom: calc(6rem + env(safe-area-inset-bottom));

    @media (width < 1400px) {
        padding-bottom: calc(11rem + env(safe-area-inset-bottom));
    }

    .bar-action {
        min-height: 4.4rem;
        padding-inline: 1rem;
        border-radius: 0.7rem;
        font-size: 1.5rem;
        font-weight: 700;
        color: var(--color-text);
    }

    .bar-save {
        padding-inline: 1.6rem;
        background: var(--action);
        color: var(--action-text);
    }

    .edit-fields {
        display: flex;
        flex-direction: column;
        gap: 3rem;
        min-width: 0;
    }

    .edit-panel {
        display: contents;
    }

    .edit-dates {
        display: grid;
        gap: 1rem;
        margin: 0;
        padding-block: 1.6rem;
        border-block: 1px solid var(--color-border-2);
        font-size: 1.5rem;

        div {
            display: flex;
            justify-content: space-between;
            gap: 1rem;
        }

        dt {
            color: var(--color-text-muted);
        }

        dd {
            margin: 0;
            font-weight: 600;
        }
    }

    .edit-options {
        display: grid;
        gap: 1rem;
        font-size: 1.5rem;

        :deep(.toggle-row) {
            padding: 0.8rem 0;
            border: none;
            gap: 0.8rem;
        }

        :deep(.toggle-row input) {
            right: 0;
        }
    }

    .prayer-form {
        display: flex;
        flex-direction: column;
        gap: 3rem;
        max-width: 800px;
        padding-top: 2.8rem;
        padding-inline: 1rem;
        margin-inline: auto;
    }

    .edit-mode {
        order: -1;
        overflow-wrap: anywhere;
        display: grid;
        gap: 1.2rem;
        padding: 1.4rem 1.6rem;
        border: 1px solid var(--color-border-2);
        border-left: 0.6rem solid firebrick;
        border-radius: var(--panel-radius, 0.8rem);
        corner-shape: var(--surface-corner);
        background: var(--color-surface);

        p {
            color: var(--color-text-muted);
            font-size: 1.3rem;
            font-weight: 800;
            text-transform: uppercase;
        }

        h2 {
            font-size: 2.4rem;
            line-height: 1.15;
        }
    }

    .error {
        color: var(--danger);
        font-weight: 700;
    }

    .btns {
        display: flex;
        gap: 1rem;
        justify-content: flex-end;
    }

    @media (width >= 1400px) {
        .prayer-form {
            display: grid;
            grid-template-columns: minmax(0, 1fr) 320px;
            max-width: calc(1120px + 3rem);
            align-items: start;
        }

        .edit-panel {
            display: grid;
            position: sticky;
            top: 2.8rem;
            gap: 2rem;
            padding: 2.4rem;
            max-height: calc(100dvh - 5.6rem);
            overflow: auto;
            border: 1px solid var(--color-border-2);
            border-top: 0.4rem solid firebrick;
            border-radius: var(--card-radius, 1rem);
            corner-shape: var(--surface-corner);
            background: var(--color-surface);
        }

        .edit-mode {
            padding: 0;
            border: 0;
        }

        .btns {
            flex-direction: column;
        }
    }

    @media (width < 560px) {
        .edit-mode h2 {
            font-size: 2rem;
        }

        .btns {
            flex-direction: column;
        }
    }
}
</style>

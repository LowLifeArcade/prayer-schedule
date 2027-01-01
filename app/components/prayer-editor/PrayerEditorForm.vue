<template>
    <div class="prayer-editor">
        <PrayerTopBar
            :title="editor.prayer.title || 'Untitled prayer'"
            @back="emit('back')"
            @home="emit('home')"
        >
            <template #compact-actions>
                <button type="button" class="bar-action" :disabled="saving" @click="emit('cancel')">
                    Cancel
                </button>
                <button v-if="creating" type="button" class="bar-action" :disabled="saving" aria-label="Save draft" @click="emit('saveDraft')">
                    Save draft
                </button>
                <button type="submit" :form="formId" class="bar-action bar-save" :disabled="saving">
                    {{ saving ? busyLabel : creating ? 'Create' : 'Save' }}
                </button>
            </template>
        </PrayerTopBar>

        <form
            :id="formId"
            class="prayer-form"
            @submit.prevent="emit('submit')"
        >
            <div class="edit-fields">
                <PrayerEditorFields :editor="editor" />
            </div>
            <aside class="edit-panel" :aria-label="creating ? 'New prayer' : 'Editing prayer'">
                <header class="edit-mode">
                    <p>{{ creating ? (dates ? 'Draft' : 'Creating') : 'Editing' }}</p>
                    <h2>{{ editor.prayer.title || 'Untitled prayer' }}</h2>
                    <dl v-if="dates" class="edit-dates">
                        <div v-for="(timestamp, label) in dates" :key="label">
                            <dt>{{ label }}</dt>
                            <dd>
                                <NuxtTime v-if="timestamp" :datetime="new Date(timestamp * 1000)" date-style="medium" />
                                <template v-else>—</template>
                            </dd>
                        </div>
                    </dl>
                    <span v-if="creating && editor.prayer.isPublic" class="draft-note">
                        This draft stays private to you and any contributors until you select Create.
                    </span>
                    <div class="edit-options">
                        <PrayerEditorOptions :editor="editor" :contributor="contributor" />
                    </div>
                    <slot />
                </header>
                <p
                    v-if="errorMessage"
                    ref="alert"
                    role="alert"
                    tabindex="-1"
                    class="error"
                >
                    {{ errorMessage }}
                </p>
                <div class="btns">
                    <button type="submit" class="btn form" :disabled="saving">
                        {{ saving ? busyLabel : creating ? 'Create' : 'Save Changes' }}
                    </button>
                    <button v-if="creating" type="button" class="btn draft" :disabled="saving" @click="emit('saveDraft')">
                        Save draft
                    </button>
                    <button type="button" class="btn cancel" :disabled="saving" @click="emit('cancel')">
                        Cancel
                    </button>
                </div>
            </aside>
        </form>
    </div>
</template>

<script setup lang="ts">
const { creating = false } = defineProps<{
    editor: ReturnType<typeof usePrayerEditor>;
    creating?: boolean;
    contributor?: boolean;
    saving: boolean;
    errorMessage: string;
    dates?: Record<string, number | null | undefined>;
}>();
const emit = defineEmits<{ submit: []; saveDraft: []; cancel: []; back: []; home: [] }>();
const alert = ref<HTMLElement>();
watch(alert, function showSaveError(element) {
    element?.focus();
});

const formId = useId();
const busyLabel = computed(() => creating ? 'Creating…' : 'Saving…');
</script>

<style scoped>
.prayer-editor {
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

    .draft {
        border: 1px solid var(--color-border-2);
        background: var(--color-surface-2);
        font-weight: 700;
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

    .draft-note {
        font-size: 1.5rem;
        color: var(--color-text-muted);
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

<template>
    <SlideUpPanel
        :open="open"
        desktop-dialog
        :label="filter ? 'Edit filter' : 'Create filter'"
        @close="close"
    >
        <form
            class="filter-form"
            @submit.prevent="submit(false)"
        >
            <label
                >Filter name<input
                    v-model="draft.name"
                    required
                    maxlength="40"
                    placeholder="e.g. Marian prayers"
            /></label>
            <p>Choose at least one condition. Prayers must match every condition and all selected tags.</p>
            <label
                >Author<input
                    v-model="draft.author"
                    maxlength="160"
                    list="filter-authors"
                    placeholder="Any author"
            /></label>
            <datalist id="filter-authors">
                <option
                    v-for="author in authors"
                    :key="author"
                    :value="author"
                />
            </datalist>
            <label
                >Century<select v-model="draft.century">
                    <option :value="null">Any century</option>
                    <option
                        v-for="n in 21"
                        :key="n"
                        :value="n"
                    >
                        {{ centuryLabel(n) }}
                    </option>
                </select></label
            >
            <fieldset>
                <legend>Tags</legend>
                <div class="options">
                    <label
                        v-for="tag in tags"
                        :key="tag"
                        ><input
                            v-model="draft.tags"
                            type="checkbox"
                            :value="tag"
                            :disabled="draft.tags.length >= 20 && !draft.tags.includes(tag)"
                        />{{ tag }}</label
                    >
                    <span v-if="!tags.length">No tags in your prayers yet.</span>
                </div>
            </fieldset>
            <p aria-live="polite">{{ count }} {{ count === 1 ? 'prayer' : 'prayers' }} in your list</p>
            <p
                v-if="failed"
                role="alert"
            >
                Could not update filters. Please try again.
            </p>
            <footer>
                <button
                    v-if="filter"
                    type="button"
                    :disabled="busy"
                    @click="submit(true)"
                >
                    Delete filter
                </button>
                <button
                    type="submit"
                    :disabled="busy || !parseFilter(draft)"
                >
                    {{ filter ? 'Save changes' : 'Create filter' }}
                </button>
            </footer>
        </form>
    </SlideUpPanel>
</template>
<script setup lang="ts">
import { centuryLabel, normalizeTags, type PrayerSummary } from '~~/shared/prayer';
import { matchesFilter, parseFilter, type PrayerFilter } from '~~/shared/prayer/filters';

const props = defineProps<{ filter: PrayerFilter | null; prayers: PrayerSummary[] }>();
const emit = defineEmits<{
    close: [];
    saved: [filter: PrayerFilter];
    removed: [id: string];
}>();
const draft = reactive<PrayerFilter>({
    id: props.filter?.id ?? crypto.randomUUID(),
    name: props.filter?.name ?? '',
    author: props.filter?.author ?? '',
    century: props.filter?.century ?? null,
    tags: [...(props.filter?.tags ?? [])],
});
const authors = computed(() => [...new Set(props.prayers.map((item) => item.author).filter(Boolean))].sort());
const tags = computed(() =>
    normalizeTags([...(props.filter?.tags ?? []), ...props.prayers.flatMap((item) => item.tags ?? [])]).sort(),
);
const count = computed(() => props.prayers.filter((item) => matchesFilter(item, draft)).length);
const open = ref(false);
onMounted(() => {
    open.value = true;
});

const busy = ref(false);
const failed = ref(false);

function close() {
    if (!busy.value) {
        open.value = false;
        nextTick(() => emit('close'));
    }
}

async function submit(remove: boolean) {
    if (busy.value || (remove && !confirm('Delete this saved filter?'))) {
        return;
    }

    busy.value = true;
    failed.value = false;
    try {
        if (remove) {
            await $fetch('/api/filters', {
                method: 'DELETE',
                query: {
                    id: draft.id,
                },
            });
            emit('removed', draft.id);
        } else {
            const saved = await $fetch('/api/filters', {
                method: 'PUT',
                body: draft,
            });
            emit('saved', saved);
        }

        open.value = false;
        nextTick(() => emit('close'));
    } catch {
        failed.value = true;
    } finally {
        busy.value = false;
    }
}
</script>
<style scoped>
.filter-form,
label {
    display: grid;
    gap: 0.7rem;
}
.filter-form {
    gap: 1.7rem;
    font-size: 1.6rem;
}
label,
legend,
button {
    font-weight: 600;
}
input:not([type='checkbox']),
select,
.options label,
button {
    padding: 1rem 1.3rem;
    border: 1px solid var(--color-border-2);
    border-radius: 1.2rem;
    background: var(--color-surface);
    color: var(--color-text);
    min-width: 0;
    font: inherit;
}
fieldset {
    border: 0;
    padding: 0;
    min-width: 0;
}
.options,
footer,
.options label {
    display: flex;
    gap: 0.8rem;
    align-items: center;
}
.options {
    flex-wrap: wrap;
    margin-top: 0.7rem;
    max-height: 18rem;
    overflow: auto;
}
.options label {
    cursor: pointer;
    overflow-wrap: anywhere;
}
.options input {
    appearance: auto;
    width: 1.6rem;
    height: 1.6rem;
    flex: none;
}
button[type='submit'],
.options label:has(:checked) {
    background: var(--color-text);
    color: var(--color-bg);
}
button[type='submit'] {
    margin-left: auto;
}
button:disabled {
    opacity: 0.45;
}
</style>

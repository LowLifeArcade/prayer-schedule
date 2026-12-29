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
            <fieldset>
                <legend>Filter color</legend>
                <div class="colors">
                    <button
                        type="button"
                        aria-label="No color"
                        :aria-pressed="!draft.color"
                        @click="draft.color = undefined"
                    >
                        ∅
                    </button>
                    <button
                        v-for="(color, name) in colors"
                        :key="name"
                        type="button"
                        :aria-label="name"
                        :aria-pressed="draft.color === color"
                        :style="{ backgroundColor: color }"
                        @click="draft.color = color"
                    />
                    <label
                        class="custom-color"
                        :class="{ selected: draft.color && !Object.values(colors).includes(draft.color) }"
                        :style="{ '--custom-color': draft.color }"
                    >
                        <span aria-hidden="true">+</span>
                        <input
                            type="color"
                            aria-label="Custom filter color"
                            :value="draft.color ?? '#5379bc'"
                            @input="draft.color = ($event.target as HTMLInputElement).value"
                        />
                    </label>
                </div>
            </fieldset>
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
                    >
                        <input
                            v-model="draft.tags"
                            type="checkbox"
                            :value="tag"
                            :disabled="draft.tags.length >= 20 && !draft.tags.includes(tag)"
                        />
                        <span>{{ tag }}</span>
                    </label>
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

const interactionFetch = useInteractionFetch();

const props = defineProps<{ filter: PrayerFilter | null; prayers: PrayerSummary[] }>();
const emit = defineEmits<{
    close: [];
    saved: [filter: PrayerFilter];
    removed: [id: string];
}>();
const colors = {
    Rose: '#c85368',
    Gold: '#cf902e',
    Green: '#398368',
    Blue: '#5379bc',
    Violet: '#8965ba',
};
const draft = reactive<PrayerFilter>({
    id: props.filter?.id ?? crypto.randomUUID(),
    color: props.filter?.color,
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
            await interactionFetch('/api/filters', {
                method: 'DELETE',
                query: {
                    id: draft.id,
                },
            });
            emit('removed', draft.id);
        } else {
            const saved = await interactionFetch('/api/filters', {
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
input:not([type]),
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
.colors {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    padding: 0.9rem 0.4rem 0.4rem;
}
.colors button,
.custom-color {
    display: grid;
    place-items: center;
    position: relative;
    width: 3.4rem;
    height: 3.4rem;
    border-radius: 50%;
    padding: 0;
    cursor: pointer;
    font-size: 2rem;
}
.colors [aria-pressed='true'],
.custom-color.selected,
.custom-color:has(:focus-visible) {
    outline: 2px solid var(--color-text);
    outline-offset: 2px;
}
.custom-color {
    background: conic-gradient(#c85368, #cf902e, #398368, #5379bc, #8965ba, #c85368);
    color: white;
}
.custom-color.selected {
    background: var(--custom-color);
    text-shadow: 0 0 3px black;
}
.custom-color input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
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
    position: relative;
    max-width: 100%;
    min-height: 3.6rem;
    padding: 0.6rem 1.2rem;
    gap: 0.5rem;
    border-radius: 999px;
    background: var(--color-surface-2);
    font-size: 1.45rem;
    font-weight: 500;
    cursor: pointer;
    overflow-wrap: anywhere;
}
.options input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
}
.options label::before {
    content: '#';
    width: 1em;
    flex: none;
    text-align: center;
    color: var(--color-text-muted);
}
.options label:has(:checked)::before {
    content: '✓';
    color: inherit;
}
.options label:has(:focus-visible) {
    outline: 2px solid var(--color-text);
    outline-offset: -2px;
    box-shadow: inset 0 0 0 4px var(--color-bg);
}
.options label:has(:disabled) {
    opacity: 0.45;
    cursor: default;
}
.options label:has(:checked),
.options label:hover:has(:enabled) {
    border-color: var(--color-text);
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

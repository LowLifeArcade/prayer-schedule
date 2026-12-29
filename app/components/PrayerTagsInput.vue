<template>
    <div class="tag-input">
        <label :for="id">{{ personal ? 'My tags' : 'Prayer tags' }}</label>
        <small>{{
            personal ? 'Only you can see these changes.' : 'These tags are shared when you publish this prayer.'
        }}</small>
        <div v-if="tags.length">
            <button
                v-for="tag in tags"
                :key="tag"
                type="button"
                :aria-label="'Remove ' + tag"
                @click="tags = tags.filter((value) => value !== tag)"
            >
                {{ tag }} ×
            </button>
        </div>
        <input
            :id="id"
            v-model="draft"
            :list="id + '-options'"
            maxlength="40"
            :disabled="tags.length >= 20"
            placeholder="Choose or type a tag, then press Enter"
            @keydown.enter.prevent="add"
            @keydown.,.prevent="add"
            @change="add"
        />
        <datalist :id="id + '-options'">
            <option
                v-for="name in suggestions"
                :key="name"
                :value="name"
            />
        </datalist>
    </div>
</template>

<script setup lang="ts">
import { normalizeTags } from '~~/shared/prayer';

defineProps<{ personal?: boolean }>();
const tags = defineModel<string[]>({
    required: true,
});
const id = useId();
const draft = ref('');
const { data: suggestions } = useFetch<string[]>('/api/prayers/tags');

function add() {
    tags.value = normalizeTags([...tags.value, ...draft.value.split(',')]).slice(0, 20);
    draft.value = '';
}
</script>

<style scoped>
.tag-input {
    display: grid;
    gap: 0.8rem;
    min-width: 0;
    font-size: 1.65rem;
}
label {
    font-weight: 700;
}
small {
    color: var(--color-text-muted);
}
button {
    background: var(--color-surface-2);
    border-radius: 2rem;
    padding: 0.6rem 1rem;
    margin: 0.3rem;
    overflow-wrap: anywhere;
}
input {
    min-width: 0;
    width: 100%;
    border: 1px solid var(--color-border-2);
    border-radius: 0.8rem;
    padding: 1rem;
    color: inherit;
    background: var(--color-surface);
    font-size: 16px;
}
</style>

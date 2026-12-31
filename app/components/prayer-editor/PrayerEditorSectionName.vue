<template>
    <div class="section-name">
        <input
            ref="field"
            v-model.lazy="name"
            type="text"
            :placeholder="image ? 'Optional image title' : 'Dynamic section name'"
            :disabled="locked"
            @focus="editing = true"
            @blur="editing = false"
            @keydown.enter.prevent="field?.blur()"
        />
        <button
            v-if="locked"
            type="button"
            :aria-label="renameLabel"
            :title="renameLabel"
            ref="trigger"
            @click="confirming = true"
        >
            ×
        </button>
    </div>
    <ConfirmModal
        :open="confirming"
        :title="image ? 'Rename image?' : 'Rename section?'"
        cancel-label="Cancel"
        :confirm-label="image ? 'Rename image' : 'Rename section'"
        @cancel="cancelRename"
        @confirm="rename"
    >
        Markdown references to “{{ name }}” in this prayer will update automatically.
    </ConfirmModal>
</template>

<script setup lang="ts">
const props = defineProps<{ image?: boolean }>();
const renameLabel = computed(() => props.image ? 'Rename image' : 'Rename dynamic section');
const name = defineModel<string>({
    required: true,
});
const field = ref<HTMLInputElement>();
const confirming = ref(false);
const trigger = ref<HTMLButtonElement>();
const editing = ref(false);
const locked = computed(() => !editing.value && Boolean(name.value.trim()));

function cancelRename() {
    confirming.value = false;
    trigger.value?.focus();
}

async function rename() {
    confirming.value = false;
    editing.value = true;
    await nextTick();
    field.value?.focus();
    field.value?.select();
}
</script>

<style scoped>
.section-name {
    display: flex;
    align-items: center;
    position: relative;

    input {
        width: 100%;
        min-width: 0;
    }

    input:disabled {
        padding-right: 4.8rem;
        background: var(--color-surface-2);
        opacity: 0.7;
    }

    button {
        position: absolute;
        right: 0;
        width: 4.4rem;
        height: 4.4rem;
        font-size: 2.4rem;
        color: var(--color-text);
        cursor: pointer;
    }
}
</style>

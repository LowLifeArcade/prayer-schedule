<template>
    <label class="toggle-row">
        <span>{{ label }}</span>
        <input v-model="enabled" type="checkbox" :role="role" :aria-label="label" @change="emit('change')" />
        <span class="toggle-track"></span>
    </label>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ label: string; role?: 'switch' | 'checkbox' }>(), { role: 'switch' });
const enabled = defineModel<boolean>({ required: true });
const emit = defineEmits<{ change: [] }>();
</script>

<style scoped>
.toggle-row {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1.5rem;
    width: 100%;
    padding: 1.4rem 1.6rem;
    border: 1px solid var(--color-border-2);
    border-radius: 0.8rem;
    corner-shape: var(--surface-corner);
    background: var(--color-surface);
    cursor: pointer;

    input {
        position: absolute;
        right: 1.6rem;
        width: 5rem;
        height: 3rem;
        opacity: 0;
        cursor: pointer;
    }

    .toggle-track {
        position: relative;
        width: 5rem;
        height: 3rem;
        flex: 0 0 auto;
        border: 1px solid var(--color-border-2);
        border-radius: 999px;
        background: var(--color-surface-2);
        transition:
            background-color 160ms ease,
            border-color 160ms ease;

        &::after {
            content: '';
            position: absolute;
            top: 0.3rem;
            left: 0.3rem;
            width: 2.2rem;
            height: 2.2rem;
            border-radius: 999px;
            background: var(--color-text-alt);
            box-shadow: 0 1px 4px rgba(0 0 0 / 0.25);
            transition: transform 160ms ease;
        }
    }

    input:checked + .toggle-track {
        border-color: var(--color-text);
        background: var(--color-text);

        &::after {
            transform: translateX(2rem);
        }
    }

    input:focus-visible + .toggle-track {
        outline: 2px solid var(--color-text);
        outline-offset: 3px;
    }
}
</style>

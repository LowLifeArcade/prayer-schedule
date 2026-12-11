<script setup>
const { theme, setTheme } = useTheme();
</script>

<template>
    <div
        class="theme-toggle"
        role="group"
        aria-label="Color theme"
    >
        <button
            type="button"
            :class="{ active: theme === 'light' }"
            :aria-pressed="theme === 'light'"
            @click="setTheme('light')"
        >
            Light
        </button>
        <button
            type="button"
            :class="{ active: theme === 'dark' }"
            :aria-pressed="theme === 'dark'"
            @click="setTheme('dark')"
        >
            Dark
        </button>
        <button
            type="button"
            :class="{ active: theme === 'system' }"
            :aria-pressed="theme === 'system'"
            @click="setTheme('system')"
        >
            System
        </button>
    </div>
</template>

<style scoped>
.theme-toggle {
    display: flex;
    width: max-content;
    max-width: 100%;
    justify-self: end;
    align-self: start;
    gap: 0.2rem;
    padding: 0.25rem;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 999px;
}

button {
    min-height: 3.4rem;
    padding: 0.35rem 1rem;
    border: none;
    border-radius: 999px;
    background: transparent;
    color: var(--color-text-muted);
    cursor: pointer;
    font-size: 1rem;
    white-space: nowrap;
}

button.active {
    background: var(--color-bg);
    color: var(--color-text);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

button:focus-visible {
    outline: 2px solid var(--color-text);
    outline-offset: 2px;
}
</style>

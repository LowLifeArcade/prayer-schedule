<script setup>
const { theme, setTheme } = useTheme();
</script>

<template>
    <div class="theme-toggle pannel" role="group" aria-label="Color theme">
        <button type="button" :aria-pressed="theme === 'light'" @click="setTheme('light')">
            <svg aria-hidden="true" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
            </svg>
            Light
        </button>
        <button type="button" :aria-pressed="theme === 'dark'" @click="setTheme('dark')">
            <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z" />
            </svg>
            Dark
        </button>
        <button type="button" :aria-pressed="theme === 'system'" @click="setTheme('system')">
            <svg aria-hidden="true" viewBox="0 0 24 24">
                <rect x="2" y="4" width="20" height="14" rx="2" />
                <path d="M12 18v3m-4 0h8" />
            </svg>
            System
        </button>
    </div>
</template>

<style scoped>
.theme-toggle {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.4rem;
    padding: 0.4rem;
    border-radius: 1.5rem;
    background: color-mix(in srgb, var(--color-text) 7%, transparent);
}
button {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 0.7rem;
    min-height: 4.6rem;
    border-radius: 1.1rem;
    color: var(--color-text-muted);
    font-size: 1.5rem;
    font-weight: 600;
}
button:hover {
    color: var(--color-text);
}
button[aria-pressed='true'] {
    color: var(--color-text);
    background: var(--color-surface);
    box-shadow: 0 1px 4px #0002;
}
svg {
    width: 2rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
}
@media (width < 420px) {
    button {
        flex-direction: column;
        gap: 0.4rem;
        min-height: 6.4rem;
    }
}
</style>

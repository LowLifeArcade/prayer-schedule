<template>
    <main class="info-page container">
        <PrayerNavigation
            active="context"
            title="Contact"
        />
        <article class="info-card">
            <p class="eyebrow">Contact</p>
            <h1>Get in touch</h1>
            <p>Public contact details for the Prayer Schedule team are not available yet. This page will share them when they are ready.</p>
        </article>
    </main>
</template>

<style scoped>
.info-page {
    min-height: 100vh;
    padding-bottom: calc(11rem + env(safe-area-inset-bottom));
}

.info-card {
    display: grid;
    gap: 1.4rem;
    max-width: 82rem;
    margin: 5rem auto;
    padding: clamp(2rem, 5vw, 5rem);
    border: 1px solid var(--color-border);
    border-radius: var(--card-radius, 1.2rem);
    corner-shape: var(--surface-corner);
    background: var(--color-surface);
}

.eyebrow {
    color: var(--color-text-muted);
    font-size: 1.3rem;
    font-weight: 800;
    text-transform: uppercase;
}

h1 {
    font-size: clamp(3.2rem, 7vw, 5.6rem);
}

.info-card p:last-child {
    max-width: 64rem;
    font-size: 2rem;
    line-height: 1.55;
}

@media (min-width: 1400px) {
    .info-page {
        padding-bottom: 4rem;
    }
}
</style>

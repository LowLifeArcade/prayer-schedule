<template>
    <div class="container">
        <PrayerNavigation active="context" :title="section" />
        <main class="info-page">
            <h1 v-if="heading">{{ heading }}</h1>
            <slot />
        </main>
    </div>
</template>

<script setup lang="ts">
defineProps<{ section: string; heading?: string }>();
</script>

<style scoped>
.info-page {
    max-width: 98rem;
    margin: 0 auto;
    padding: clamp(3rem, 5vw, 9rem) 2rem calc(14rem + env(safe-area-inset-bottom));
    font-size: 2rem;
    line-height: 1.65;
    color: var(--color-text);
}
h1 {
    margin-bottom: 3.5rem;
    font: 700 clamp(3.8rem, 4vw, 5.4rem)/1.1 Georgia, serif;
    letter-spacing: -0.035em;
}
.info-page :deep(a) {
    color: inherit;
    text-decoration: underline;
    text-decoration-color: #b45248;
    text-underline-offset: 0.22em;
    text-decoration-thickness: 1px;
}
.info-page :deep(a:hover) { text-decoration-thickness: 2px; }
@media (width < 640px) {
    .info-page {
        padding: 0;
        margin-bottom: calc(11rem + env(safe-area-inset-bottom));
    }
}
</style>

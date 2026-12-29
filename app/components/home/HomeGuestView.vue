<template>
    <main class="guest">
        <div>
            <h1>Your daily prayers, in one place.</h1>
            <p>
                Write your own prayers or choose from Catholic devotions others have shared. Check off each prayer as
                you go. Your list starts fresh each morning, and your novenas pick up where you left off.
            </p>
            <div class="actions">
                <a href="/auth/google">Sign in with Google</a>
                <NuxtLink to="/prayers/public">Browse public prayers <span aria-hidden="true">→</span></NuxtLink>
            </div>
        </div>

        <section aria-labelledby="sample-heading">
            <img
                src="/images/christ-and-saints-fresco.png"
                alt="Christ surrounded by the saints"
            />
            <header>
                <h2 id="sample-heading">Sample prayer list</h2>
                <small aria-live="polite">{{ completed.length }} of {{ prayers.length }} prayed</small>
            </header>
            <label
                v-for="prayer in prayers"
                :key="prayer"
            >
                <input
                    v-model="completed"
                    type="checkbox"
                    :value="prayer"
                />
                {{ prayer }}
            </label>
        </section>
    </main>
</template>

<script setup lang="ts">
const prayers = ['Morning Offering', 'Novena to St. Joseph · Day 4', 'The Angelus', 'The Holy Rosary'] as const;
const completed = ref<string[]>([prayers[0]]);
</script>

<style scoped>
.guest {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: center;
    gap: clamp(4rem, 7vw, 11rem);
    max-width: 120rem;
    margin: auto;
    padding: clamp(4rem, 9vh, 12rem) 2rem calc(14rem + env(safe-area-inset-bottom));
    font-size: 2rem;
    line-height: 1.65;
}
h1 {
    font:
        700 clamp(4.4rem, 5vw, 7.2rem) / 1.04 Georgia,
        serif;
    letter-spacing: -0.04em;
    margin-bottom: 2.4rem;
}
.actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1rem 2rem;
    margin-top: 3rem;
}
a {
    display: inline-flex;
    align-items: center;
    gap: 0.8rem;
    min-height: 5.4rem;
    color: inherit;
    font-size: 1.7rem;
    font-weight: 700;
    text-decoration: none;
}
a:first-child {
    padding-inline: 2.4rem;
    border-radius: 999px;
    background: var(--color-text);
    color: var(--color-bg);
}
a:hover {
    text-decoration: underline;
    text-underline-offset: 0.25em;
}
section {
    overflow: hidden;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--card-radius, 2rem);
    corner-shape: var(--surface-corner);
    padding-bottom: 1rem;
}
img {
    display: block;
    width: 100%;
    aspect-ratio: 2.4;
    object-fit: cover;
    object-position: center 35%;
}
header,
label {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem 1.4rem;
    margin-inline: 2.4rem;
    padding-block: 1.6rem;
}
header {
    justify-content: space-between;
}
h2 {
    font:
        bold 2.5rem Georgia,
        serif;
}
small {
    color: var(--color-text-muted);
}
label {
    flex-wrap: nowrap;
    cursor: pointer;
    border-top: 1px solid var(--color-border);
    font-size: 1.8rem;
    font-weight: 600;
}
input {
    flex: none;
    width: 2.4rem;
    height: 2.4rem;
    accent-color: var(--color-text);
    cursor: inherit;
}
@media (width < 800px) {
    .guest {
        max-width: 64rem;
        grid-template-columns: 1fr;
        padding-top: 4rem;
    }
}
</style>

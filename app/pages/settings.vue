<template>
    <InfoPage section="Account">
        <div class="settings">
            <h1>Settings</h1>
            <section>
                <h2>Appearance</h2>
                <ThemeToggle />
            </section>
            <section v-if="loggedIn">
                <h2>Prayer progress</h2>
                <p v-if="error">Couldn’t load settings. Please reload the page.</p>
                <div v-else-if="data" class="panel">
                    <button
                        type="button"
                        role="switch"
                        aria-labelledby="reset-label"
                        aria-describedby="reset-time"
                        :aria-checked="data.nightlyReset"
                        :disabled="busy"
                        @click="update(!data.nightlyReset)"
                    >
                        <span>
                            <span id="reset-label">Reset prayed prayers every night</span>
                            <small id="reset-time">At 2 a.m. Pacific time</small>
                        </span>
                        <span class="track" aria-hidden="true"></span>
                    </button>
                    <button type="button" class="reset" :disabled="busy" @click="update()">
                        <svg aria-hidden="true" viewBox="0 0 24 24">
                            <path d="M3 4v6h6 M3 10a9 9 0 1 1 2 8" />
                        </svg>
                        Mark all not prayed
                    </button>
                </div>
                <p role="status">{{ message }}</p>
            </section>
        </div>
    </InfoPage>
</template>

<script setup lang="ts">

const interactionFetch = useInteractionFetch();
const { loggedIn, user } = useUserSession();
const { data, error } = await useFetch('/api/settings', {
    key: 'settings-' + user.value?.uid,
    immediate: loggedIn.value,
});
const busy = ref(false);
const message = ref('');

async function update(nightlyReset?: boolean) {
    if (!data.value || busy.value) {
        return;
    }

    busy.value = true;
    message.value = '';
    try {
        if (nightlyReset === undefined) {
            await interactionFetch('/api/settings', {
                method: 'DELETE',
            });
            message.value = 'All prayers marked not prayed.';
        } else {
            await interactionFetch('/api/settings', {
                method: 'PUT',
                body: {
                    nightlyReset,
                },
            });
            data.value.nightlyReset = nightlyReset;
            message.value = 'Settings saved.';
        }
    } catch {
        message.value = 'Couldn’t save changes. Please try again.';
    } finally {
        busy.value = false;
    }
}
</script>

<style scoped>
.settings {
    max-width: 58rem;
    margin: 0 auto;
    padding: 1rem;
    line-height: 1.4;
}
h1 {
    font: 700 clamp(3.6rem, 5vw, 4.6rem)/1.1 Georgia, serif;
    letter-spacing: -0.035em;
}
section {
    margin-top: 3.6rem;
}
h2 {
    margin-bottom: 1.2rem;
    font-size: 1.8rem;
    font-weight: 700;
}
.panel {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 1.6rem;
    padding-inline: clamp(1.6rem, 4vw, 2.4rem);
}
button {
    display: flex;
    align-items: center;
    width: 100%;
    padding-block: 2rem;
    gap: 1.6rem;
    text-align: left;
    font-size: 1.6rem;
    font-weight: 600;
}
small,
p {
    display: block;
    margin-top: 0.5rem;
    color: var(--color-text-muted);
    font-size: 1.4rem;
    font-weight: 400;
}
p {
    margin-top: 1rem;
}
.track {
    flex: none;
    margin-left: auto;
    width: 4.8rem;
    padding: 0.3rem;
    border-radius: 999px;
    background: var(--color-text-muted);
}
.track::before {
    content: '';
    display: block;
    width: 2.2rem;
    height: 2.2rem;
    background: white;
    box-shadow: 0 1px 3px #0003;
    border-radius: 50%;
}
[aria-checked='true'] .track {
    background: #357450;
}
[aria-checked='true'] .track::before {
    transform: translateX(2rem);
}
@media (prefers-reduced-motion: no-preference) {
    .track::before {
        transition: transform 160ms ease;
    }
}
.reset {
    border-top: 1px solid var(--color-border);
    gap: 1rem;
    font-size: 1.5rem;
}
.reset:hover {
    text-decoration: underline;
    text-underline-offset: 0.3rem;
}
svg {
    width: 1.9rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
}
</style>

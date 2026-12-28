<template>
    <InfoPage section="Contact" heading="Contact Prayer Schedule">
        <p>
            Found a mistake in a prayer? Please send us the link and the correction.
            You can use the same address for questions and suggestions.
        </p>
        <dl>
            <dt>Email</dt>
            <dd><a href="mailto:info@prayerschedule.com">info@prayerschedule.com</a></dd>
            <dt>Mailing address</dt>
            <dd>
                <address>{{ mailingAddress }}</address>
                <button type="button" @click="copyAddress">Copy address</button>
                <span role="status">{{ copyStatus }}</span>
            </dd>
        </dl>
    </InfoPage>
</template>

<script setup lang="ts">
useSeoMeta({
    title: 'Contact | Prayer Schedule',
    description: 'Contact Prayer Schedule by email or mail in Fair Oaks, California.',
});

const mailingAddress = 'Prayer Schedule\n5430 Dewey Drive\nPMB 310-375\nFair Oaks, CA 95628';
const copyStatus = ref('');

async function copyAddress() {
    try {
        await navigator.clipboard.writeText(mailingAddress);
        copyStatus.value = 'Copied';
    } catch {
        copyStatus.value = 'Select the address to copy it manually.';
    }
}
</script>

<style scoped>
p { max-width: 62ch; }
dl {
    display: grid;
    grid-template-columns: 30% 1fr;
    margin-top: 4rem;
}
dt, dd {
    padding: 2.8rem 0;
    border-top: 1px solid var(--color-border-2);
}
dt { font-weight: 700; }
dd { font: 400 clamp(2.25rem, 2.6vw, 3rem)/1.4 Georgia, serif; overflow-wrap: anywhere; }
address { white-space: pre-line; font-style: normal; user-select: all; }
button, span { font: 500 1.8rem/1.4 system-ui, sans-serif; }
button {
    min-height: 44px;
    margin: 1rem 1.5rem 0 0;
    text-decoration: underline;
    text-underline-offset: 0.2em;
}
@media (width < 640px) {
    dl { grid-template-columns: 1fr; }
    dt { padding: 2rem 0 0; }
    dd { border: 0; padding-top: 0.5rem; }
}
</style>

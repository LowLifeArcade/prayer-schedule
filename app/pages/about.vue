<template>
    <InfoPage section="About" heading="About Prayer Schedule">
        <div class="note">
            <div>
                <p>
                    A morning offering, the Angelus at noon, a prayer for someone who’s ill.
                    Each of us has a slightly different list.
                </p>
                <p>
                    Prayer Schedule is a place to keep yours. Put your prayers in the order
                    you say them and check them off as you go. Each morning you’ll have
                    a fresh list.
                </p>
                <p>
                    If you’re in the middle of a novena, you can pick up where you left off.
                    The days you’ve finished stay marked.
                </p>
                <p>
                    You can write your own prayers or
                    <NuxtLink to="/prayers/public">browse prayers others have shared</NuxtLink>.
                </p>
                <NuxtLink to="/contact">Contact us</NuxtLink>
            </div>
            <img src="/images/christ-and-saints-fresco.png" alt="Christ surrounded by the saints" />
        </div>
    </InfoPage>
</template>

<script setup lang="ts">
useSeoMeta({
    title: 'About | Prayer Schedule',
    description: 'Keep your daily Catholic prayers together, follow a novena, and discover devotions shared by others.',
});
</script>

<style scoped>
.note {
    display: grid;
    grid-template-columns: 1.35fr 1fr;
    gap: 5rem;
    align-items: start;
}
p { margin-bottom: 2rem; }
img {
    width: 100%;
    aspect-ratio: 0.85;
    object-fit: cover;
    object-position: 64% center;
    border-radius: 50% 50% 0 0;
}
@media (width < 740px) {
    .note { grid-template-columns: 1fr; gap: 3rem; }
    img { aspect-ratio: 1.65; object-position: 80% center; }
}
</style>

<template>
    <InfoPage section="Profile">
        <p v-if="error">Profile unavailable.</p>
        <template v-else-if="profile">
            <h1 v-if="profile.private">Private</h1>
            <template v-else-if="'name' in profile">
                <header>
                    <ProfilePicture :src="profile.picture" :name="profile.name" />
                    <h1>{{ profile.name || 'Anonymous' }}</h1>
                </header>
                <p v-if="profile.bio">{{ profile.bio }}</p>
                <section v-if="profile.tags.length">
                    <h2>Interests</h2>
                    <ProfileTags :tags="profile.tags" />
                </section>
            </template>
            <ProfileFilters v-if="user?.uid === route.params.uid" />
            <footer v-if="user?.uid === route.params.uid">
                <NuxtLink to="/profile/edit">Edit profile</NuxtLink>
                <button type="button" @click="copyLink">{{ copied ? 'Link copied' : 'Copy profile link' }}</button>
                <input v-if="fallback" readonly :value="fallback" aria-label="Profile link" @focus="($event.target as HTMLInputElement).select()" />
            </footer>
        </template>
    </InfoPage>
</template>

<script setup lang="ts">
const route = useRoute();
const { user } = useUserSession();
const { data: profile, error } = await useFetch(() => `/api/profile/${encodeURIComponent(String(route.params.uid))}` as const);
const copied = ref(false);
const fallback = ref('');

async function copyLink() {
    const url = location.origin + location.pathname;
    try {
        await navigator.clipboard.writeText(url);
        copied.value = true;
    } catch { fallback.value = url; }
}

useSeoMeta({ title: 'Profile | Prayer Schedule', robots: 'noindex' });
</script>

<style scoped>
header, footer { display: flex; gap: 2.5rem; align-items: center; }
h1 { font: 700 clamp(3.4rem, 4vw, 5.4rem)/1.1 Georgia, serif; overflow-wrap: anywhere; }
p { max-width: 60ch; white-space: pre-line; overflow-wrap: anywhere; margin-top: 3rem; }
section, footer { margin-top: 4rem; padding-top: 2.5rem; border-top: 1px solid var(--color-border-2); }
h2 { margin-bottom: 1.6rem; font: 700 2.7rem Georgia, serif; }
footer { flex-wrap: wrap; font-size: 1.8rem; }
button { text-decoration: underline; text-underline-offset: 0.22em; }
</style>

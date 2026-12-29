<template>
    <InfoPage class="profile" section="Profile">
        <p v-if="error">Profile unavailable.</p>
        <template v-else-if="profile">
            <header>
                <template v-if="!profile.private && 'name' in profile">
                    <ProfilePicture :src="profile.picture" :name="profile.name" />
                    <div class="identity">
                        <h1>{{ profile.name || 'Anonymous' }}</h1>
                        <time :datetime="profile.memberSince">
                            Member since {{ dateFormat.format(new Date(profile.memberSince)) }}
                        </time>
                    </div>
                </template>
                <h1 v-else>Private</h1>
                <NuxtLink
                    v-if="user?.uid === route.params.uid"
                    class="edit-profile"
                    to="/profile/edit"
                >
                    Edit profile
                </NuxtLink>
            </header>
            <template v-if="!profile.private && 'name' in profile">
                <p v-if="profile.bio">{{ profile.bio }}</p>
                <div v-if="profile.tags.length" class="interests">
                    <ProfileTags :tags="profile.tags" />
                </div>
            </template>
            <section v-if="!profile.private">
                <h2>Prayers created</h2>
                <PublicPrayerGallery
                    :key="String(route.params.uid)"
                    :creator-id="String(route.params.uid)"
                />
            </section>
        </template>
    </InfoPage>
</template>

<script setup lang="ts">
const dateFormat = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeZone: 'UTC',
});
const route = useRoute();
const { user } = useUserSession();
const { data: profile, error } = await useFetch(() => `/api/profile/${encodeURIComponent(String(route.params.uid))}` as const);

useSeoMeta({
    title: 'Profile | Prayer Schedule',
    robots: 'noindex',
});
</script>

<style scoped>
.profile :deep(.info-page) {
    max-width: 84rem;

    @media (width >= 640px) {
        padding-top: clamp(2rem, 4vw, 4rem);
    }
}

header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1rem 1.6rem;
}

header .portrait {
    width: clamp(6rem, 10vw, 8rem);
    font-size: 3rem;
}

.identity, header > h1 {
    flex: 1;
    min-width: 0;
}

time {
    display: block;
    margin-top: 0.4rem;
    color: var(--color-text-muted);
    font-size: 1.4rem;
    line-height: 1.3;
}

h1 {
    font: 700 clamp(2.8rem, 4vw, 3.8rem)/1.1 Georgia, serif;
    overflow-wrap: anywhere;
}

.edit-profile {
    display: inline-flex;
    align-items: center;
    min-height: 4.4rem;
    font-size: 1.55rem;
    font-weight: 600;
}

header + p {
    padding-block: 1.6rem;
    font-size: 1.8rem;
    line-height: 1.5;
    white-space: pre-line;
    overflow-wrap: anywhere;
}

header + .interests { margin-top: 1.4rem; }
.interests :deep(.chips) { gap: 0.6rem; }
.interests :deep(li) { font-size: 1.5rem; font-weight: 500; }
.interests :deep(li > span) { padding: 0.3rem 1.1rem; }

section {
    margin-top: 2.4rem;
    padding-top: 2rem;
    border-top: 1px solid var(--color-border-2);
}

section h2 { padding-bottom: 2.4rem; font: 700 2.5rem Georgia, serif; }
section :deep(.empty-state) { padding: 0.5rem 0; text-align: left; color: var(--color-text-muted); }
</style>

<template>
    <div class="account-menu-content">
        <div
            v-if="loggedIn"
            class="account-identity"
        >
            <img
                v-if="user?.picture"
                :src="user.picture"
                alt=""
                class="avatar"
            />
            <span>{{ user?.given_name || user?.name || 'Your account' }}</span>
        </div>
        <a
            v-else
            class="menu-link"
            href="/auth/google"
        >Sign in</a>
        <template v-if="loggedIn && user?.uid">
            <NuxtLink class="menu-link" :to="`/profile/${user.uid}`">View profile</NuxtLink>
            <NuxtLink class="menu-link" to="/profile/edit">Edit profile</NuxtLink>
        </template>
        <nav class="info-links" aria-label="About and contact">
            <NuxtLink class="menu-link" to="/about">About</NuxtLink>
            <NuxtLink class="menu-link" to="/contact">Contact</NuxtLink>
        </nav>
        <div class="theme-section">
            <span class="menu-heading">Appearance</span>
            <ThemeToggle />
        </div>
        <button
            v-if="loggedIn"
            type="button"
            class="menu-link logout-link"
            @click="emit('logout')"
        >Sign out</button>
    </div>
</template>

<script setup lang="ts">
defineProps<{
    loggedIn: boolean;
    user?: {
        uid?: string;
        picture?: string;
        given_name?: string;
        name?: string;
    } | null;
}>();

const emit = defineEmits<{
    logout: [];
}>();
</script>

<style scoped>
.account-menu-content {
    display: grid;
    gap: 1.2rem;
}

@media (width >= 1400px) {
    .info-links { display: none; }
}

.account-identity {
    display: flex;
    align-items: center;
    gap: 1rem;
    font-size: 1.5rem;
    font-weight: 800;
}

.avatar {
    display: block;
    width: 3.2rem;
    height: 3.2rem;
    border-radius: 50%;
    object-fit: cover;
}

.theme-section {
    display: grid;
    gap: 0.7rem;
}

.menu-heading {
    color: var(--color-text-muted);
    font-size: 1.2rem;
    font-weight: 800;
    text-transform: uppercase;
}

.menu-link {
    display: flex;
    align-items: center;
    min-height: 4rem;
    padding: 0.8rem;
    border: 0;
    border-radius: 0.8rem;
    background: transparent;
    color: var(--color-text);
    cursor: pointer;
    font-size: 1.5rem;
    font-weight: 800;
    text-align: left;
    text-decoration: none;
}

.menu-link:hover,
.menu-link:focus-visible {
    background: var(--color-surface-2);
}

.logout-link {
    width: 100%;
}
</style>

<template>
    <div class="account-menu-content">
        <NuxtLink
            v-if="loggedIn && user?.uid"
            :to="`/profile/${user.uid}`"
            class="account-identity menu-link"
        >
            <img
                v-if="user?.picture"
                :src="user.picture"
                alt=""
                class="avatar"
            />
            <span>{{ user?.given_name || user?.name || 'Your account' }}</span>
        </NuxtLink>
        <a
            v-else
            class="menu-link"
            href="/auth/google"
        >Sign in</a>
        <template v-if="loggedIn && user?.uid">
            <NuxtLink class="menu-link" to="/profile/edit">Edit profile</NuxtLink>
        </template>
        <NuxtLink class="menu-link" to="/settings">Settings</NuxtLink>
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
    gap: 0.2rem;
}

.account-identity {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-bottom: 0.6rem;
    overflow-wrap: anywhere;
}

.account-identity::after {
    content: '';
    width: 0.8rem;
    height: 0.8rem;
    flex: none;
    margin-left: auto;
    border: solid var(--color-text-muted);
    border-width: 2px 2px 0 0;
    transform: rotate(45deg);
}

.avatar {
    display: block;
    width: 3.2rem;
    height: 3.2rem;
    border-radius: 50%;
    object-fit: cover;
}

.menu-link {
    display: flex;
    align-items: center;
    min-height: 4.4rem;
    padding: 0.8rem;
    border: 0;
    border-radius: 0.8rem;
    background: transparent;
    color: var(--color-text);
    cursor: pointer;
    font-size: 1.5rem;
    font-weight: 600;
    text-align: left;
    text-decoration: none;
}

.menu-link:hover,
.menu-link:focus-visible {
    background: var(--color-surface-2);
}

.logout-link {
    margin-top: 0.6rem;
    color: var(--color-text-muted);
    width: 100%;
}
</style>

<template>
    <main class="invite">
        <h1>Prayer invitation</h1>
        <p v-if="!token">Open the full invitation link shared with you.</p>
        <template v-else-if="loggedIn">
            <p>
                You’re signed in as <strong>{{ user?.email }}</strong
                >.
            </p>
            <p>
                Accept to edit this prayer and add it to your prayer list. The owner will see your email and public name.
            </p>
            <button
                type="button"
                class="btn form"
                :disabled="busy"
                @click="accept"
            >
                Accept invitation
            </button>
        </template>
        <template v-else>
            <p>Sign in to accept this one-time invitation. Signing in won’t use the link.</p>
            <button
                type="button"
                class="btn form"
                @click="signIn"
            >
                Sign in with Google
            </button>
        </template>
        <p
            v-if="message"
            role="alert"
        >
            {{ message }}
        </p>
        <NuxtLink to="/">Back to my prayers</NuxtLink>
    </main>
</template>

<script setup lang="ts">
const { loggedIn, user } = useUserSession();
const token = ref('');
const message = ref('');
const busy = ref(false);
const returnCookie = useCookie('return-to-invitation', {
    maxAge: 600,
    sameSite: 'lax',
    path: '/',
});

onMounted(function loadInvitation() {
    const fragment = location.hash.slice(1);
    const pending = sessionStorage.getItem('prayer-invitation');
    sessionStorage.removeItem('prayer-invitation');
    token.value = fragment || pending || '';
    if (!fragment && pending) {
        history.replaceState(history.state, '', '/invite#' + encodeURIComponent(pending));
    }
});

function signIn() {
    sessionStorage.setItem('prayer-invitation', token.value);
    returnCookie.value = '1';
    return navigateTo('/auth/google', {
        external: true,
    });
}

async function accept() {
    if (busy.value) {
        return;
    }

    busy.value = true;
    message.value = '';
    try {
        const result = await $fetch('/api/accept-invitation', {
            method: 'POST',
            body: {
                token: token.value,
            },
        });
        await navigateTo(`/prayer/${result.id}/edit`, {
            replace: true,
        });
    } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 429) {
            message.value = 'Too many attempts. Please try again later.';
        } else if (status === 404) {
            message.value = 'This invitation is unavailable or you already have access. Ask the owner for help.';
        } else {
            message.value = 'Could not accept the invitation. Please try again.';
        }
    } finally {
        busy.value = false;
    }
}
</script>

<style scoped>
.invite {
    display: grid;
    gap: 2rem;
    width: min(48rem, 92vw);
    margin: 10vh auto;
    padding: 2.4rem;
    background: var(--color-surface);
    border-radius: 1.6rem;
    line-height: 1.45;
    overflow-wrap: anywhere;

    h1 {
        font-size: 2.6rem;
    }

    a {
        text-decoration: underline;
    }
}
</style>

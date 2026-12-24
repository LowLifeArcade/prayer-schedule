<template>
    <div v-if="loggedIn">
        <PrayerEditorForm
            :editor="editor"
            :dates="dates"
            :saving="saving"
            :error-message="errorMessage"
            @submit="onSave"
            @cancel="discardTarget = 'back'"
            @back="onBack"
            @home="onHome"
        />
        <ConfirmModal
            :open="Boolean(discardTarget)"
            title="Discard changes?"
            message="Your edits to this prayer have not been saved."
            confirm-label="Discard"
            cancel-label="Keep editing"
            @confirm="confirmCancelEdit"
            @cancel="discardTarget = null"
        />
    </div>
</template>

<script setup>
definePageMeta({
    middleware: 'auth',
});

const route = useRoute();
const router = useRouter();
const prayerId = route.params.prayerId;
const { loggedIn } = useUserSession();
const { data } = await useFetch(`/api/prayer/${prayerId}`);
const dates = computed(() => ({ Created: data.value?.created_at, 'Last edited': data.value?.updated_at }));
const saving = ref(false);
const errorMessage = ref('');
const discardTarget = ref(null);
let initialPrayer;

const editor = usePrayerEditor();
const { prayer, load: loadPrayerEditor, buildPrayerPayload } = editor;

watch(
    data,
    (value) => {
        if (!value?.id) return;
        loadPrayerEditor(value);
        initialPrayer = JSON.stringify(prayer);
    },
    { immediate: true },
);

async function onSave() {
    if (saving.value) return;
    saving.value = true;
    errorMessage.value = '';

    try {
        await $fetch(`/api/prayer/${prayerId}`, {
            method: 'put',
            body: buildPrayerPayload(),
        });
        await returnFromEdit();
    } catch (error) {
        console.error({ error });
        errorMessage.value = 'Could not save this prayer.';
    } finally {
        saving.value = false;
    }
}

function onHome() {
    if (saving.value) return;
    if (JSON.stringify(prayer) === initialPrayer) return router.push('/');
    discardTarget.value = 'home';
}

function confirmCancelEdit() {
    const destination = discardTarget.value;
    discardTarget.value = null;
    if (destination === 'home') return router.push('/');
    void returnFromEdit();
}

function onBack() {
    void returnFromEdit();
}

function returnFromEdit() {
    const returnTo = route.query.returnTo;

    if (typeof returnTo === 'string' && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
        return router.replace(returnTo);
    }

    if (window.history.state?.back) {
        return router.back();
    }

    return router.push(`/prayer/${prayerId}`);
}
</script>

<template>
    <p v-if="loggedIn && !data?.canEdit" role="alert">This prayer is unavailable or you don’t have edit access.</p>
    <div v-else-if="loggedIn">
        <PrayerEditorForm
            :editor="editor"
            :dates="dates"
            :saving="saving"
            :error-message="errorMessage"
            :creating="data?.isDraft && data?.isOwner"
            :contributor="!data?.isOwner"
            @submit="onSave()"
            @save-draft="onSave(true)"
            @cancel="discardTarget = 'back'"
            @back="onBack"
            @home="onHome"
        >
            <PrayerContributors v-if="data?.isOwner" :prayer-id="String(prayerId)" />
            <p v-else>You’re a contributor. Only the owner can publish or change visibility.</p>
        </PrayerEditorForm>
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

const interactionFetch = useInteractionFetch();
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
        if (!value?.id) {
            return;
        }

        loadPrayerEditor({ ...value, visibility: value.draft_visibility ?? value.visibility });
        initialPrayer = JSON.stringify(prayer);
    },
    { immediate: true },
);

async function onSave(isDraft = false) {
    if (saving.value) {
        return;
    }

    saving.value = true;
    errorMessage.value = '';

    try {
        await interactionFetch(`/api/prayer/${prayerId}`, {
            method: 'put',
            body: {
                ...buildPrayerPayload(),
                isDraft: data.value?.isOwner ? isDraft : data.value?.isDraft,
            },
        });
        await returnFromEdit();
    } catch (error) {
        errorMessage.value = prayerSaveMessage(error, 'Could not save this prayer.');
    } finally {
        saving.value = false;
    }
}

function onHome() {
    if (saving.value) {
        return;
    }

    if (JSON.stringify(prayer) === initialPrayer) {
        return router.push('/');
    }

    discardTarget.value = 'home';
}

function confirmCancelEdit() {
    const destination = discardTarget.value;
    discardTarget.value = null;
    if (destination === 'home') {
        return router.push('/');
    }

    void returnFromEdit();
}

function onBack() {
    if (data.value?.isDraft) {
        return onHome();
    }

    void returnFromEdit();
}

function returnFromEdit() {
    if (data.value?.isDraft) {
        return router.replace('/');
    }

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

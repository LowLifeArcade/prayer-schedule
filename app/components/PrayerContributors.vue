<template>
    <button
        type="button"
        class="btn"
        @click="open"
    >
        Contributors
    </button>
    <Teleport to="body">
        <dialog
            ref="dialog"
            aria-labelledby="contributors-title"
            class="contributors"
            @click.self="closeOnBackdrop"
        >
            <header>
                <h2 id="contributors-title">Contributors</h2>
                <button
                    type="button"
                    @click="dialog?.close()"
                >
                    Close
                </button>
            </header>
            <p>
                You can invite contributors to private prayers and drafts. Share each link privately. The first
                person to accept can edit this prayer. Links expire after 24 hours.
            </p>
            <div class="invite-actions">
                <button
                    type="button"
                    class="btn form"
                    :disabled="busy || people.length >= 10"
                    @click="invite()"
                >
                    Create one-time link
                </button>
                <template v-if="link">
                    <input
                        readonly
                        aria-label="Invitation link"
                        :value="link"
                        @focus="selectLink"
                    />
                    <button
                        type="button"
                        @click="copyLink"
                    >
                        Copy invitation link
                    </button>
                </template>
                <button
                    v-if="!confirmRevoke"
                    type="button"
                    :disabled="busy"
                    @click="confirmRevoke = true"
                >
                    Revoke unused links
                </button>
                <template v-else>
                    <p>Revoke all unused links for this prayer? Current contributors will keep access.</p>
                    <button
                        type="button"
                        :disabled="busy"
                        @click="invite(true)"
                    >
                        Revoke all unused links
                    </button>
                    <button
                        type="button"
                        :disabled="busy"
                        @click="confirmRevoke = false"
                    >
                        Cancel
                    </button>
                </template>
            </div>
            <p role="status">{{ message }}</p>
            <strong>Contributors ({{ people.length }}/10)</strong>
            <ul>
                <li
                    v-for="person in people"
                    :key="person.uid"
                >
                    <span>
                        <strong v-if="person.name">{{ person.name }}</strong>
                        {{ person.email }}
                    </span>
                    <button
                        type="button"
                        :disabled="busy"
                        :aria-label="'Remove ' + person.email"
                        @click="update(person.uid)"
                    >
                        Remove
                    </button>
                </li>
            </ul>
        </dialog>
    </Teleport>
</template>

<script setup lang="ts">
const props = defineProps<{
    prayerId: string;
}>();
const dialog = ref<HTMLDialogElement>();
const people = ref<{ uid: string; email: string; name: string | null }[]>([]);
const link = ref('');
const confirmRevoke = ref(false);
const message = ref('');
const busy = ref(false);
const request = useInteractionFetch();

function open() {
    dialog.value?.showModal();
    confirmRevoke.value = false;
    void update();
}

function closeOnBackdrop(event: MouseEvent) {
    const element = dialog.value;
    if (!element) {
        return;
    }

    const { left, right, top, bottom } = element.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
        element.close();
    }
}

async function update(uid?: string) {
    if (busy.value) {
        return;
    }

    busy.value = true;
    message.value = '';
    try {
        const endpoint = `/api/prayer/${props.prayerId}/collaborators` as const;
        if (uid) {
            people.value = await request(endpoint, {
                method: 'DELETE',
                body: {
                    uid,
                },
            });
            message.value = 'Contributor removed.';
        } else {
            people.value = await request(endpoint);
        }
    } catch {
        message.value = 'Could not manage contributors. Please try again.';
    } finally {
        busy.value = false;
    }
}

async function invite(revoke = false) {
    if (busy.value) {
        return;
    }

    busy.value = true;
    message.value = '';
    try {
        const endpoint = `/api/prayer/${props.prayerId}/invitations` as const;
        if (revoke) {
            await request(endpoint, {
                method: 'DELETE',
            });
            link.value = '';
            confirmRevoke.value = false;
            message.value = 'Unused links revoked.';
            return;
        }

        const result = await request(endpoint, {
            method: 'POST',
        });
        if (result) {
            link.value = `${location.origin}/invite#${result.token}`;
            await copyLink();
        }
    } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 429) {
            message.value = 'Too many attempts. Please try again later.';
        } else if (status === 409) {
            message.value = 'All 10 places are taken. Remove a contributor or revoke unused links.';
        } else {
            message.value = 'Could not manage invitations. Please try again.';
        }
    } finally {
        busy.value = false;
    }
}

function selectLink(event: FocusEvent) {
    if (event.target instanceof HTMLInputElement) {
        event.target.select();
    }
}

async function copyLink() {
    try {
        await navigator.clipboard.writeText(link.value);
        message.value = 'Invitation link copied to clipboard.';
    } catch {
        message.value = 'Link created. Automatic copying was blocked. Use Copy invitation link or copy it manually.';
    }
}
</script>

<style scoped>
.contributors {
    margin: auto;
    width: min(44rem, 92vw);
    padding: 2.4rem;
    background: var(--color-surface);
    color: inherit;
    border: 1px solid var(--color-border-2);
    border-radius: 1.2rem;
    overflow-wrap: anywhere;
    font-size: 1.9rem;
    line-height: 1.45;

    h2 {
        font-size: 2.6rem;
        line-height: 1.1;
    }

    p {
        font-size: 1.6rem;
    }

    button {
        font-size: inherit;
    }

    &::backdrop {
        background: rgb(0 0 0 / 45%);
    }

    header,
    li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
    }

    .invite-actions,
    ul {
        display: grid;
        gap: 1rem;
        padding: 0;
    }

    p,
    ul {
        margin-block: 1.6rem;
    }

    strong {
        display: block;
    }

    input {
        font-size: max(16px, 1.9rem);
        min-width: 0;
        padding: 1rem;
        border: 1px solid var(--color-border-2);
        border-radius: 0.6rem;
    }

    button:not(.btn) {
        text-decoration: underline;
        cursor: pointer;
    }
}
</style>

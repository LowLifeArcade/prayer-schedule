<template>
    <InfoPage section="Profile" heading="Edit profile">
        <a v-if="!user" href="/auth/google">Sign in to edit your profile</a>
        <p v-else-if="error">Couldn’t load your profile. Please reload the page.</p>
        <form v-else-if="form" @submit.prevent="save">
            <div class="identity">
                <ProfilePhotoEditor v-model="form.picture" :name="form.name" :google="user.picture" />
                <label>Display name
                    <input v-model="form.name" required maxlength="80" />
                </label>
            </div>
            <label>About me
                <textarea v-model="form.bio" rows="4" :maxlength="bioLength" />
                <small>{{ form.bio.length }} / {{ bioLength }}</small>
            </label>
            <section>
                <label for="interest">Interests</label>
                <p>Add up to {{ tagLimit }} tags. Pick one below or write your own.</p>
                <ProfileTags v-if="form.tags.length" :tags="form.tags" editable
                    @remove="tag => form && form.tags.splice(form.tags.indexOf(tag), 1)" />
                <template v-if="form.tags.length < tagLimit">
                    <div class="row">
                        <input id="interest" v-model="entry" placeholder="Search or write a tag" :maxlength="tagLength"
                            @keydown.enter.prevent="addTag(entry)" />
                        <button type="button" :disabled="!entry.trim()" @click="addTag(entry)">Add tag</button>
                    </div>
                    <div v-if="!entry.trim()" class="groups" role="group" aria-label="Browse tags">
                        <button v-for="group in groups" :key="group" type="button"
                            :aria-pressed="active === group" @click="active = group">{{ group }}</button>
                    </div>
                    <div v-if="choices.length" class="choices">
                        <button v-for="tag in choices" :key="tag" type="button" @click="addTag(tag)">+ {{ tag }}</button>
                    </div>
                    <button v-if="matches.length > choices.length" type="button" class="more" @click="limit += 12">
                        Show more ({{ matches.length - choices.length }} left)
                    </button>
                </template>
            </section>
            <div class="privacy">
                <label><input v-model="form.private" type="checkbox" /> Private profile</label>
                <p>Anyone with your link can see your profile unless you make it private. A private profile hides your name and photo on public prayers too. The prayers stay public.</p>
            </div>
            <p v-if="message" role="alert">{{ message }}</p>
            <div class="row">
                <button type="submit" :disabled="saving">Save profile</button>
                <NuxtLink :to="`/profile/${user.uid}`">Cancel</NuxtLink>
            </div>
        </form>
    </InfoPage>
</template>

<script setup lang="ts">
import { bioLength, tagLength, tagLimit } from '~~/shared/profile';

import { canonicalTag, catalog, featuredTags, normalizeTag, searchKey, tagGroups, uniqueTags } from '~~/shared/profile-tags';

const interactionFetch = useInteractionFetch();

useSeoMeta({ title: 'Edit profile | Prayer Schedule' });
const { user } = useUserSession();
const { data: form, error } = await useFetch('/api/profile', { deep: true, immediate: Boolean(user.value) });
const entry = ref('');
const message = ref('');
const saving = ref(false);
const query = ref('');
let timer: ReturnType<typeof setTimeout>;
watch(entry, value => {
    clearTimeout(timer);
    timer = setTimeout(() => { query.value = normalizeTag(value); }, 250);
});
onBeforeUnmount(() => clearTimeout(timer));
const { data: suggestions } = await useFetch('/api/profile-tags', { query: { q: query }, immediate: Boolean(user.value) });
const groups = ['Suggested', ...Object.keys(tagGroups), 'Community'];
const active = ref('Suggested');
const limit = ref(12);
watch([entry, active], () => { limit.value = 12; });

function hasTag(tag: string) {
    return form.value?.tags.some(item => item.toLowerCase() === tag.toLowerCase());
}

const matches = computed(() => {
    const term = searchKey(entry.value);
    const community = suggestions.value ?? [];
    let tags: string[];
    if (term) {
        tags = uniqueTags([...catalog, ...community]);
    } else if (active.value === 'Suggested') {
        tags = uniqueTags([...featuredTags, ...community.slice(0, 6)]);
    } else {
        tags = active.value === 'Community' ? community : tagGroups[active.value] ?? [];
    }

    return tags.filter(tag => !hasTag(tag) && searchKey(tag).includes(term));
});
const choices = computed(() => matches.value.slice(0, limit.value));

function addTag(value: string) {
    const tag = canonicalTag(value);
    if (!form.value || !tag || form.value.tags.length >= tagLimit) {
        return;
    }

    if (!hasTag(tag)) {
        form.value.tags.push(tag);
    }

    entry.value = '';
}

async function save() {
    if (!form.value || !user.value || saving.value) {
        return;
    }

    if (!form.value.name.trim()) {
        message.value = 'Please enter a display name.';
        return;
    }

    addTag(entry.value);
    saving.value = true;
    message.value = '';
    try {
        await interactionFetch('/api/profile', { method: 'PUT', body: form.value });
        await navigateTo(`/profile/${user.value.uid}`);
    } catch {
        message.value = 'Couldn’t save your profile. Check your details and try again.';
    } finally { saving.value = false; }
}
</script>

<style scoped>
form, section, label { display: grid; gap: 1rem; min-width: 0; }
form { max-width: 72rem; gap: 2.6rem; }
label { font-weight: 700; }
.identity, .row, .choices, .privacy label { display: flex; align-items: center; gap: 1.6rem; }
.identity label, .row input { flex: 1; }
input:not([type=checkbox]), textarea {
    width: 100%;
    min-width: 0;
    border: 1px solid var(--color-border-2);
    border-radius: 1rem;
    padding: 1.3rem;
    font: 400 16px/1.5 system-ui, sans-serif;
    background: var(--color-surface);
    color: inherit;
}
small, p, .choices { font-size: 1.75rem; font-weight: 400; }
small { text-align: right; }
.groups, .choices { display: flex; flex-wrap: wrap; gap: 0.8rem; }
.groups { margin-block: 0.8rem; gap: 0 1.8rem; font-size: 1.7rem; }
.groups [aria-pressed=true] { text-decoration: underline 2px #b45248; text-underline-offset: 0.5rem; }
.choices button { padding: 0.6rem 1.2rem; border: 1px solid var(--color-border-2); border-radius: 1.4rem; font-weight: 500; overflow-wrap: anywhere; }
.choices button:hover { background: var(--color-surface-2); }
.more { justify-self: start; font-size: 1.7rem; }
button { font-weight: 700; min-height: 44px; }
.row button { padding: 1rem 2rem; border-radius: 1rem; background: var(--color-surface-2); }
.row button[type=submit] { background: #922721; color: white; }
button:disabled { opacity: 0.55; }
.privacy { border-top: 1px solid var(--color-border-2); padding-top: 2rem; }
.privacy label { margin-bottom: 1rem; }
input[type=checkbox] { width: 20px; height: 20px; accent-color: firebrick; }
</style>

<template>
    <div class="photo-editor">
        <button type="button" class="trigger" aria-label="Edit profile picture" aria-haspopup="dialog"
            :aria-expanded="open" @click="open = true">
            <ProfilePicture :src="preview" :name="name" />
            <span class="edit" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
                    <path d="M3 21l1-5L17 3a2.8 2.8 0 0 1 4 4L8 20zM14 6l4 4" />
                </svg>
            </span>
        </button>
        <input ref="picker" type="file" hidden accept="image/jpeg,image/png,image/webp" aria-label="Choose profile image" @change="upload" />
        <SlideUpPanel :open="open" label="Profile picture" desktop-dialog @close="close">
            <div class="actions">
                <ProfilePicture :src="preview" :name="name" />
                <p>JPG, PNG or WebP up to 10 MB. Photos are cropped to a square.</p>
                <button type="button" :disabled="busy" @click="picker?.click()">{{ busy ? 'Preparing photo…' : 'Upload image' }}</button>
                <button v-if="google" type="button" :disabled="busy" @click="select('')">Use Google photo</button>
                <button type="button" :disabled="busy" @click="select(removedPhoto)">Remove image</button>
                <p v-if="error" role="alert">{{ error }}</p>
            </div>
        </SlideUpPanel>
    </div>
</template>

<script setup lang="ts">
import { maxPhotoLength, removedPhoto } from '~~/shared/profile';

const props = defineProps<{ name: string; google?: string }>();
const picture = defineModel<string>({ required: true });
const preview = computed(() => picture.value === removedPhoto ? '' : picture.value || props.google);
const picker = ref<HTMLInputElement>();
const open = ref(false);
const busy = ref(false);
const error = ref('');
let selection = 0;

function close() {
    selection++;
    open.value = false;
    busy.value = false;
    error.value = '';
}

function select(value: string) {
    picture.value = value;
    close();
}

async function upload() {
    const file = picker.value?.files?.[0];
    if (!file || !picker.value) {
        return;
    }

    picker.value.value = '';
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
        error.value = 'Choose a JPG, PNG or WebP file up to 10 MB.';
        return;
    }

    const current = ++selection;
    busy.value = true;
    error.value = '';
    const url = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        if (selection !== current) {
            return;
        }

        const side = Math.min(image.naturalWidth, image.naturalHeight);
        const canvas = document.createElement('canvas');
        const size = Math.min(side, 384);
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx || !size) {
            throw new Error();
        }

        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, size, size);
        const photo = canvas.toDataURL('image/jpeg', 0.82);
        if (photo.length > maxPhotoLength) {
            throw new Error();
        }

        select(photo);
    } catch {
        if (current === selection) {
            error.value = 'Couldn’t read that photo. Try a different image.';
        }
    } finally {
        URL.revokeObjectURL(url);
        if (current === selection) {
            busy.value = false;
        }
    }
}
</script>

<style scoped>
.trigger { display: block; position: relative; border-radius: 50%; }
.edit {
    position: absolute;
    bottom: 0;
    right: 0;
    display: grid;
    place-items: center;
    background: var(--color-text);
    color: var(--color-bg);
    border: 2px solid var(--color-bg);
    border-radius: 50%;
    width: 34px;
    height: 34px;
}
.edit svg { width: 17px; }
@media (hover: hover) and (pointer: fine) {
    .trigger:not(:hover, :focus-visible, [aria-expanded=true]) .edit { opacity: 0; }
}
.actions { display: grid; justify-items: center; gap: 1rem; text-align: center; padding: 1rem 0 2rem; }
.actions p { font-size: 1.7rem; margin-block: 1rem; }
.actions button { width: 100%; min-height: 46px; font-size: 1.9rem; font-weight: 700; border-radius: 1rem; }
.actions button:first-of-type { color: white; background: #922721; }
.actions button:hover { text-decoration: underline; }
</style>

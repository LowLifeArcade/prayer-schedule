<template>
    <div class="entry-fields">
        <PrayerTextEditor
            v-model="entry.body"
            v-model:markdown="entry.markdown"
            :images="images"
            :placeholder="`Content for this ${unit}`"
        />
        <label
            class="image-drop compact"
            @dragover.prevent
            @drop.prevent="editor.onImageDrop($event, (file) => editor.addTextFromImage(file, day, block))"
        >
            <span>Read image as this {{ unit }}'s text</span>
            <input
                type="file"
                accept="image/*"
                @change="editor.onDynamicTextImageFile($event, day, block)"
            />
        </label>
    </div>
</template>

<script setup lang="ts">
import type { PrayerEditorContentBlock, PrayerEditorDay } from '~~/shared/prayer';

const { editor, day, block, images, unit } = defineProps<{
    editor: ReturnType<typeof usePrayerEditor>;
    day: PrayerEditorDay;
    block: PrayerEditorContentBlock;
    images: PrayerEditorContentBlock[];
    unit: string;
}>();
const entry = computed(() => editor.getDynamicDay(block, day.dayNumber));
</script>

<style scoped>
.entry-fields {
    display: grid;
    gap: 0.8rem;
}
</style>

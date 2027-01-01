<template>
    <PrayerEditorToggle v-if="!contributor" v-model="prayer.isPublic" label="Public prayer" />
    <PrayerEditorToggle v-model="prayer.showTitleInThumbnail" label="Show title in thumbnail" />
    <PrayerEditorToggle v-model="prayer.isMultiDay" label="Multi day prayer" @change="selectMode(false)" />
    <PrayerEditorToggle v-model="prayer.hasVariants" label="Prayer variants" @change="selectMode(true)" />
    <div v-if="prayer.isMultiDay || prayer.hasVariants" class="day-count">
        <label for="day-count">{{ prayer.hasVariants ? 'Variants' : 'Days' }}</label>
        <div class="day-stepper">
            <button
                type="button"
                :aria-label="prayer.hasVariants ? 'Remove a variant' : 'Remove a day'"
                :disabled="prayer.dayCount <= 2"
                @click="changeDayCount(-1)"
            >
                -
            </button>
            <input
                v-model.number="prayer.dayCount"
                type="number"
                id="day-count"
                name="dayCount"
                inputmode="numeric"
                min="2"
                @input="syncDays"
            />
            <button
                type="button"
                :aria-label="prayer.hasVariants ? 'Add a variant' : 'Add a day'"
                @click="changeDayCount(1)"
            >
                +
            </button>
        </div>
    </div>
</template>

<script setup lang="ts">
const { editor } = defineProps<{ contributor?: boolean; editor: ReturnType<typeof usePrayerEditor> }>();
const { prayer, onMultiDayToggle, syncDays, changeDayCount } = editor;

function selectMode(variants: boolean) {
    if (variants) {
        prayer.isMultiDay = false;
    } else {
        prayer.hasVariants = false;
    }

    onMultiDayToggle();
}
</script>

<style scoped>
.day-count {
    display: grid;
    gap: 0.8rem;
    font-weight: 700;
}

.day-stepper {
    display: grid;
    grid-template-columns: 5rem minmax(0, 1fr) 5rem;
    gap: 0.8rem;

    button,
    input {
        min-height: 5rem;
    }

    button {
        display: grid;
        place-items: center;
        border: 1px solid var(--color-border-2);
        border-radius: 0.8rem;
        background: var(--color-surface-2);
        font-size: 2.4rem;
        font-weight: 700;
        line-height: 1;

        &:disabled {
            cursor: not-allowed;
            opacity: 0.45;
        }
    }

    input {
        text-align: center;
    }
}
</style>

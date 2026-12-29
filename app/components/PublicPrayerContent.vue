<template>
    <div class="public-prayer-content">
        <div
            v-if="totalDays > 1"
            class="preview-day-picker"
            role="group"
            :aria-label="hasVariants ? 'Prayer variant' : 'Prayer day'"
        >
            <button
                v-for="dayNumber in dayNumbers"
                :key="dayNumber"
                class="preview-day-picker__day"
                :class="{ current: dayNumber === detail?.selectedDayNumber }"
                type="button"
                :aria-pressed="dayNumber === detail?.selectedDayNumber"
                :disabled="loading"
                @click="emit('dayChange', dayNumber)"
            >
                {{ hasVariants ? variantLabel(dayNumber, detail?.days[dayNumber - 1]?.variantName) : `Day ${dayNumber}` }}
            </button>
        </div>

        <p
            v-if="loading"
            class="public-prayer-content__status"
            aria-live="polite"
        >
            Loading prayer…
        </p>
        <p
            v-else-if="failed || !detail"
            class="public-prayer-content__status"
            role="status"
        >
            Unable to load this prayer right now.
        </p>
        <template v-else>
            <figure
                v-if="detail.selectedDayImageUrl"
                class="public-prayer-content__image-wrap"
            >
                <img
                    class="public-prayer-content__image"
                    :src="detail.selectedDayImageUrl"
                    :alt="detail.selectedDayTitle || title"
                />
            </figure>

            <div
                v-if="detail.selectedBlocks.length"
                class="public-prayer-content__blocks"
            >
                <section
                    v-for="block in detail.selectedBlocks"
                    :key="block.id"
                    class="public-prayer-content__block"
                    :class="{ dynamic: block.type === 'dynamic' }"
                >
                    <h3 v-if="block.name">{{ block.name }}</h3>
                    <component :is="block.name ? 'h4' : 'h3'" v-if="block.title">{{ block.title }}</component>
                    <img
                        v-if="block.type === 'image' && block.imageUrl"
                        class="public-prayer-content__image"
                        :src="block.imageUrl"
                        :alt="block.alt || block.title || title"
                    />
                    <PrayerText
                        v-if="block.body"
                        :body="block.body"
                        :markdown="block.markdown"
                    />
                </section>
            </div>
            <p
                v-else
                class="public-prayer-content__body"
            >
                {{ detail.body }}
            </p>

            <section
                v-if="detail.selectedDayBody && !detail.selectedBlocks.length"
                class="public-prayer-content__day-body"
            >
                <p>{{ detail.selectedDayBody }}</p>
            </section>
        </template>
    </div>
</template>

<script setup lang="ts">
import { variantLabel, type PrayerPreviewDetail } from '~~/shared/prayer';

const props = defineProps<{
    title: string;
    hasVariants?: boolean;
    totalDays: number;
    detail: PrayerPreviewDetail | null;
    loading: boolean;
    failed: boolean;
}>();

const emit = defineEmits<{
    dayChange: [dayNumber: number];
}>();

const dayNumbers = computed(() => Array.from({ length: props.totalDays }, (_, index) => index + 1));
</script>

<style scoped>
.public-prayer-content {
    display: grid;
    gap: 1.6rem;
    min-width: 0;
}

.preview-day-picker {
    display: flex;
    gap: 0.7rem;
    overflow-x: auto;
    padding: 0.2rem 0 0.6rem;
}

.preview-day-picker__day {
    flex: none;
    min-height: 3.8rem;
    padding: 0.7rem 1.1rem;
    border: 1px solid var(--color-border-2);
    border-radius: 999px;
    background: var(--color-surface-2);
    color: var(--color-text);
    cursor: pointer;
    font: inherit;
    font-size: 1.3rem;
    font-weight: 800;
}

.preview-day-picker__day.current {
    border-color: var(--color-text);
    background: var(--color-text);
    color: var(--color-text-alt);
}

.preview-day-picker__day:disabled {
    cursor: wait;
    opacity: 0.6;
}

.public-prayer-content__status {
    color: var(--color-text-muted);
    font-size: 1.6rem;
}

.public-prayer-content__image-wrap {
    overflow: hidden;
    border: 1px solid var(--color-border);
    border-radius: var(--panel-radius, 0.8rem);
    corner-shape: var(--surface-corner);
    background: var(--color-surface-2);
}

.public-prayer-content__image {
    display: block;
    width: 100%;
    max-height: 42rem;
    object-fit: contain;
}

.public-prayer-content__block h3,
.public-prayer-content__block h4 {
    margin: 0;
}

.public-prayer-content__blocks {
    display: grid;
    gap: 2rem;
}

.public-prayer-content__block {
    display: grid;
    gap: 1rem;
}

.public-prayer-content__body,
.public-prayer-content__block .formatted-prayer,
.public-prayer-content__block p,
.public-prayer-content__day-body p {
    margin: 0;
    color: var(--color-text);
    font-size: clamp(1.7rem, 1.2vw, 2.2rem);
    line-height: 1.62;
    white-space: pre-wrap;
    overflow-wrap: anywhere;

    @supports (-webkit-touch-callout: none) and (font: -apple-system-body) {
        font: -apple-system-body;
        font-family: inherit;
        line-height: 1.62;
    }
}

.public-prayer-content__day-body {
    padding-top: 1.8rem;
    border-top: 1px solid var(--color-border);
}
</style>

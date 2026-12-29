<template>
    <fieldset class="listing">
        <legend>Prayer details</legend>
        <label class="category"
            >Prayer author
            <input
                v-model="prayer.author"
                maxlength="160"
                placeholder="Defaults to your profile name"
            />
        </label>
        <label class="category"
            >Century
            <select v-model="prayer.century">
                <option :value="null">Unknown</option>
                <option
                    v-for="value in 21"
                    :key="value"
                    :value="value"
                >
                    {{ centuryLabel(value) }}
                </option>
            </select>
        </label>
        <label class="category"
            >Attribution link
            <input
                v-model.trim="prayer.attribution"
                type="url"
                maxlength="2048"
                placeholder="https://"
            />
        </label>
        <PrayerTagsInput v-model="prayer.tags" />
        <label class="category">
            Category
            <select v-model="prayer.category">
                <option value="">No category</option>
                <option
                    v-for="category in prayerCategories"
                    :key="category"
                >
                    {{ category }}
                </option>
            </select>
        </label>
        <div class="description">
            <label for="listing-description">Description</label>
            <small id="description-count">{{ prayer.description.length }} / {{ descriptionLimit }}</small>
            <textarea
                id="listing-description"
                v-model="prayer.description"
                rows="3"
                placeholder="What intentions or occasions is this prayer for?"
                :maxlength="descriptionLimit"
                aria-describedby="description-count"
            />
        </div>
        <PrayerEditorToggle
            v-model="prayer.showPreview"
            label="Show prayer preview"
        />
        <PrayerEditorToggle
            v-model="prayer.showDescription"
            label="Show description in lists"
        />
    </fieldset>
</template>

<script setup lang="ts">
import { centuryLabel, descriptionLimit, prayerCategories, type PrayerEditorState } from '~~/shared/prayer';

defineProps<{ prayer: PrayerEditorState }>();
</script>

<style scoped>
.listing {
    display: grid;
    min-width: 0;
    gap: 1.6rem;
    padding: 2rem;
    border: 1px solid var(--color-border-2);
    border-radius: var(--panel-radius, 1rem);
    corner-shape: var(--surface-corner);
    font-size: 1.65rem;
}
legend,
label {
    font-weight: 700;
}
legend {
    padding-inline: 0.6rem;
}
.category,
.description {
    display: grid;
    gap: 0.8rem;
}
.description {
    grid-template-columns: 1fr auto;
}
.listing input,
.listing textarea,
select {
    grid-column: 1 / -1;
    min-height: 4.6rem;
    width: 100%;
    padding: 1.2rem;
    border: 1px solid var(--color-border-2);
    border-radius: 0.8rem;
    background: var(--color-surface);
    color: var(--color-text);
    font-weight: 400;
    resize: vertical;
}
small,
p {
    color: var(--color-text-muted);
    font-size: 1.5rem;
    line-height: 1.5;
}
</style>

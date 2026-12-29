<template>
    <section v-if="filters.length || error">
        <h2>Saved filters</h2>
        <p>Only you can see these filters.</p>
        <p
            v-if="error"
            role="alert"
        >
            Could not load filters.
        </p>
        <dl>
            <template
                v-for="filter in filters"
                :key="filter.id"
            >
                <dt>
                    <FilterColorDot :color="filter.color" />
                    {{ filter.name }}
                </dt>
                <dd>
                    {{
                        [
                            filter.author,
                            filter.century && centuryLabel(filter.century),
                            ...filter.tags.map((tag) => '#' + tag),
                        ]
                            .filter(Boolean)
                            .join(' · ')
                    }}
                </dd>
            </template>
        </dl>
    </section>
</template>
<script setup lang="ts">
import { centuryLabel } from '~~/shared/prayer';
const { data: filters, error } = await usePrayerFilters();
</script>
<style scoped>
section {
    font-size: 1.7rem;
    overflow-wrap: anywhere;
}
h2 {
    font:
        700 2.7rem Georgia,
        serif;
}
dt {
    margin-top: 1.6rem;
    font-weight: 700;
}
dd {
    margin: 0;
}
</style>

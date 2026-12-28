<template>
    <span class="portrait" aria-hidden="true">
        <img v-if="src && failed !== src" :src="src" alt="" referrerpolicy="no-referrer" @error="failed = src" />
        <template v-else>{{ name.trim().charAt(0).toUpperCase() || '?' }}</template>
    </span>
</template>

<script setup lang="ts">
defineProps<{ src?: string; name: string }>();
const failed = ref('');
</script>

<style scoped>
.portrait {
    display: grid;
    position: relative;
    place-items: center;
    flex: none;
    width: clamp(8rem, 15vw, 14rem);
    aspect-ratio: 1;
    border-radius: 50%;
    overflow: hidden;
    background: #8e2923;
    color: white;
    font: 400 4rem Georgia, serif;
}
img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; min-height: 0; }
</style>

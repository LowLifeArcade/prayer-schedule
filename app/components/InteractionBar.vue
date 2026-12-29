<template>
    <Transition
        name="interaction"
        type="transition"
    >
        <div
            v-if="isLoading || count"
            class="interaction-bar"
            role="progressbar"
            aria-label="Loading"
        />
    </Transition>
</template>

<script setup lang="ts">
const count = useInteractionCount();
const { isLoading } = useLoadingIndicator({
    throttle: 0,
});
</script>

<style scoped>
.interaction-bar {
    position: fixed;
    inset: 0 0 auto;
    z-index: 10000;
    pointer-events: none;
    height: 3px;
    background: var(--color-text);
    transform-origin: left;
    animation: advance 10s 90ms cubic-bezier(0.05, 0.65, 0.15, 1) both;
}

.interaction-leave-active {
    transition: opacity 180ms ease-out;
}

.interaction-leave-to {
    opacity: 0;
}

@keyframes advance {
    from {
        transform: scaleX(0);
    }

    to {
        transform: scaleX(0.94);
    }
}

@media (prefers-reduced-motion: reduce) {
    .interaction-bar {
        animation: none;
        transition: none;
    }
}
</style>

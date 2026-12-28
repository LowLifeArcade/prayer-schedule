<template>
    <Transition name="slide-up-panel">
        <div
            v-if="open"
            :class="['slide-up-panel', panelClass, { 'desktop-dialog': desktopDialog }]"
            @click.self="emit('close')"
        >
            <section
                ref="panel"
                class="slide-up-panel__surface"
                role="dialog"
                aria-modal="true"
                :aria-label="label"
                tabindex="-1"
                @keydown="onPanelKeydown"
            >
                <header class="slide-up-panel__header">
                    <h2 class="slide-up-panel__title">
                        <slot name="title">{{ label }}</slot>
                    </h2>
                    <button
                        ref="closeButton"
                        class="slide-up-panel__close"
                        type="button"
                        aria-label="Close panel"
                        @click="emit('close')"
                    >
                        <svg aria-hidden="true" viewBox="0 0 24 24">
                            <path d="m6 6 12 12M18 6 6 18" />
                        </svg>
                    </button>
                </header>
                <div class="slide-up-panel__content">
                    <slot />
                </div>
            </section>
        </div>
    </Transition>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps<{
    open: boolean;
    label: string;
    panelClass?: string;
    desktopDialog?: boolean;
}>();

const emit = defineEmits<{
    close: [];
}>();

const panel = ref<HTMLElement | null>(null);
const closeButton = ref<HTMLButtonElement | null>(null);
let previousFocus: HTMLElement | null = null;

function isPanelVisible() {
    const wrapper = panel.value?.parentElement;

    return wrapper != null && window.getComputedStyle(wrapper).display !== 'none';
}

function restoreFocus() {
    if (previousFocus?.getClientRects().length) {
        previousFocus.focus();
    }

    previousFocus = null;
}

watch(
    () => props.open,
    async (isOpen) => {
        if (isOpen) {
            await nextTick();
            if (isPanelVisible()) {
                previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
                closeButton.value?.focus();
            }

            return;
        }

        restoreFocus();
    },
    { flush: 'post' },
);

function onViewportResize() {
    if (!props.open) {
        return;
    }

    if (isPanelVisible()) {
        if (!previousFocus && document.activeElement instanceof HTMLElement && document.activeElement.getClientRects().length) {
            previousFocus = document.activeElement;
        }

        closeButton.value?.focus();
        return;
    }

    restoreFocus();
}

onMounted(() => window.addEventListener('resize', onViewportResize));
onBeforeUnmount(() => window.removeEventListener('resize', onViewportResize));

function onPanelKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
        event.preventDefault();
        emit('close');
        return;
    }

    if (event.key !== 'Tab' || !panel.value) {
        return;
    }

    const focusable = [...panel.value.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )].filter((element) => element.offsetParent !== null);

    if (!focusable.length) {
        event.preventDefault();
        panel.value.focus();
        return;
    }

    const first = focusable[0]!;
    const last = focusable[focusable.length - 1]!;

    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
}
</script>

<style scoped>
.slide-up-panel {
    position: fixed;
    inset: 0;
    z-index: 31;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: 1.2rem;
    padding-bottom: max(1.2rem, env(safe-area-inset-bottom));
    background: color-mix(in srgb, var(--black) 36%, transparent);
}

.slide-up-panel__surface {
    display: flex;
    width: min(100%, 58rem);
    max-height: min(78dvh, 70rem);
    min-height: min(58dvh, 44rem);
    flex-direction: column;
    overflow: hidden;
    border: 1px solid var(--color-border-2);
    border-radius: var(--card-radius, 2rem);
    corner-shape: var(--surface-corner);
    background: var(--color-surface);
    color: var(--color-text);
    box-shadow: 0 1.2rem 3.2rem color-mix(in srgb, var(--black) 24%, transparent);
}

.slide-up-panel__header {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    min-height: 6.2rem;
    padding: 0.8rem 1.6rem 0.8rem 2rem;
}

.slide-up-panel__title {
    margin: 0;
    color: var(--color-text);
    font-size: 1.8rem;
    font-weight: 800;
}

.slide-up-panel__close {
    display: grid;
    flex: none;
    width: 4rem;
    height: 4rem;
    place-items: center;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--color-text);
    cursor: pointer;
}

.slide-up-panel__close:hover,
.slide-up-panel__close:focus-visible {
    background: var(--color-surface-2);
}

.slide-up-panel__close:focus-visible {
    outline: 2px solid var(--color-text);
    outline-offset: 2px;
}

.slide-up-panel__close svg {
    width: 2rem;
    height: 2rem;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-width: 1.8;
}

.slide-up-panel__content {
    min-height: 0;
    overflow-y: auto;
    padding: 0.4rem 2rem calc(2rem + 8rem);
    scroll-padding-bottom: calc(2rem + 8rem);
}

.slide-up-panel-enter-active,
.slide-up-panel-leave-active {
    transition: background-color 260ms ease;
}

.slide-up-panel-enter-active .slide-up-panel__surface,
.slide-up-panel-leave-active .slide-up-panel__surface {
    transition: transform 260ms cubic-bezier(0.22, 0.8, 0.32, 1);
}

.slide-up-panel-enter-from,
.slide-up-panel-leave-to {
    background-color: transparent;
}

.slide-up-panel-enter-from .slide-up-panel__surface,
.slide-up-panel-leave-to .slide-up-panel__surface {
    transform: translateY(100%);
}

@media (min-width: 1400px) {
    .slide-up-panel:not(.desktop-dialog) {
        display: none;
    }
}

.desktop-dialog {
    z-index: 60;
}

.desktop-dialog .slide-up-panel__content {
    overscroll-behavior: contain;
    padding-bottom: 2rem;
}

.desktop-dialog .slide-up-panel__title {
    font: 700 2.6rem/1.2 Georgia, serif;
    overflow-wrap: anywhere;
}

@media (width >= 900px) {
    .desktop-dialog { align-items: center; }
    .desktop-dialog .slide-up-panel__surface {
        width: min(90%, 84rem);
        max-height: 86dvh;
        padding: 2rem;
    }
}

@media (prefers-reduced-motion: reduce) {
    .slide-up-panel-enter-active,
    .slide-up-panel-leave-active,
    .slide-up-panel-enter-active .slide-up-panel__surface,
    .slide-up-panel-leave-active .slide-up-panel__surface {
        transition-duration: 0.01ms;
    }
}
</style>

<template>
    <div
        ref="navigationRoot"
        class="prayer-navigation"
        @keydown.esc="closeMenus"
    >
        <header class="desktop-header container">
            <div class="desktop-brand">
                <button
                    v-if="showBack"
                    type="button"
                    class="back-link"
                    aria-label="Back"
                    @click="emit('back')"
                >
                    <span aria-hidden="true">←</span>
                    <span>Back</span>
                    <span v-if="props.backOnTitle" class="desktop-context">{{ title }}</span>
                </button>
                <NuxtLink
                    v-else
                    to="/"
                    class="brand logo"
                    :aria-label="active === 'public' ? 'Public Prayers — Home' : 'Prayer List'"
                >
                    {{ active === 'public' ? 'Public Prayers' : 'Prayer List' }}
                </NuxtLink>
                <span
                    v-if="showBack && !props.backOnTitle"
                    class="desktop-context"
                >{{ title }}</span>
            </div>

            <nav
                class="desktop-links"
                aria-label="Main navigation"
            >
                <button v-if="showBack" type="button" @click="emit('home')">Home</button>
                <button v-if="tagTools" type="button" @click="showTags = !showTags">{{ showTags ? 'Hide tags' : 'Show tags' }}</button>
                <NuxtLink to="/prayers/public">Public Prayers</NuxtLink>
                <NuxtLink to="/contact">Contact</NuxtLink>
                <NuxtLink to="/about">About</NuxtLink>
            </nav>

            <slot name="reader-position" />
            <slot name="bookmark" />
            <button
                class="icon-button desktop-account-trigger"
                type="button"
                :aria-label="accountMenuOpen ? 'Close account menu' : 'Open account menu'"
                :aria-expanded="accountMenuOpen"
                @click.stop="toggleAccountMenu"
            >
                <img
                    v-if="user?.picture"
                    :src="user.picture"
                    alt=""
                    class="avatar"
                />
                <svg v-else class="profile-icon" aria-hidden="true" viewBox="0 0 24 24">
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
                </svg>
            </button>
        </header>

        <header class="compact-header">
            <div class="compact-row">
                <div class="page-context">
                    <button
                        v-if="showBack"
                        type="button"
                        class="back-link"
                        aria-label="Back"
                        @click="emit('back')"
                    >
                        <span aria-hidden="true">←</span>
                        <span v-if="props.backOnTitle" class="context-title">{{ title }}</span>
                    </button>
                    <template v-if="active === 'context'">
                        <span v-if="!props.backOnTitle" class="context-title">{{ title }}</span>
                    </template>
                    <nav
                        v-else
                        class="context-switcher"
                        aria-label="Prayer lists"
                    >
                        <NuxtLink
                            to="/"
                            :aria-current="active === 'home' ? 'page' : undefined"
                        >{{ loggedIn ? 'My Prayers' : 'Home' }}</NuxtLink>
                        <NuxtLink
                            to="/prayers/public"
                            :aria-current="active === 'public' ? 'page' : undefined"
                        >Public Prayers</NuxtLink>
                    </nav>
                </div>

                <div class="compact-actions">
                    <slot name="compact-actions" />
                    <slot name="reader-position" />
                    <slot name="bookmark" />
                    <button
                        v-if="searchable"
                        class="icon-button search-toggle"
                        type="button"
                        :aria-label="searchOpen ? 'Close prayer search' : 'Search prayers'"
                        :aria-expanded="searchOpen"
                        @click="toggleSearch"
                    >
                        <svg aria-hidden="true" viewBox="0 0 24 24">
                            <circle cx="10.8" cy="10.8" r="6.8" />
                            <path d="m16 16 5 5" />
                        </svg>
                    </button>
                    <slot name="reader-actions" />
                    <button
                        v-if="tagTools || showMarkAllNotPrayed || contextActions.length"
                        class="icon-button dots-button"
                        type="button"
                        :aria-label="actionsMenuOpen ? 'Close prayer actions' : 'Open prayer actions'"
                        :aria-expanded="actionsMenuOpen"
                        @click.stop="toggleActionsMenu"
                    >
                        <SvgDots alt="" height="22" width="22" />
                    </button>
                </div>
            </div>

            <div
                v-if="searchOpen && searchable"
                class="search-field search-popout"
            >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                    <circle cx="10.8" cy="10.8" r="6.8" />
                    <path d="m16 16 5 5" />
                </svg>
                <input
                    ref="searchInput"
                    type="search"
                    :value="searchQuery"
                    placeholder="Search prayers"
                    aria-label="Search prayers"
                    @input="emit('search', ($event.target as HTMLInputElement).value)"
                    @keydown="onSearchKeydown"
                />
                <div
                    v-if="showSearchResults && searchQuery.trim()"
                    class="search-result-nav"
                    aria-live="polite"
                >
                    <span>{{ searchMatchCount ? `${activeSearchMatch} of ${searchMatchCount}` : 'No matches' }}</span>
                    <button
                        type="button"
                        aria-label="Previous match"
                        title="Previous match (Shift+Enter)"
                        :disabled="!searchMatchCount"
                        @mousedown.prevent
                        @click="emit('previousSearchMatch')"
                    >↑</button>
                    <button
                        type="button"
                        aria-label="Next match"
                        title="Next match (Enter)"
                        :disabled="!searchMatchCount"
                        @mousedown.prevent
                        @click="emit('nextSearchMatch')"
                    >↓</button>
                </div>
            </div>
        </header>

        <div
            v-if="actionsMenuOpen && (tagTools || showMarkAllNotPrayed || contextActions.length)"
            class="actions-menu compact-context-menu"
            role="menu"
            @click.stop
        >
            <button
                v-for="action in contextActions"
                :key="action.id"
                type="button"
                role="menuitem"
                @click="onContextAction(action.id)"
            >{{ action.label }}</button>
            <button v-if="tagTools" type="button" role="menuitem" @click="showTags = !showTags; closeMenus()">{{ showTags ? 'Hide tags' : 'Show tags' }}</button>
            <button
                v-if="showMarkAllNotPrayed"
                type="button"
                role="menuitem"
                @click="onMarkAllNotPrayed"
            >Mark all not prayed</button>
        </div>

        <div
            v-if="accountMenuOpen"
            class="account-menu"
            @click.stop
        >
            <AccountMenuContent
                :logged-in="loggedIn"
                :user="user"
                @logout="onLogout"
            />
        </div>

        <SlideUpPanel
            :open="accountMenuOpen"
            label="Account"
            @close="accountMenuOpen = false"
        >
            <AccountMenuContent
                :logged-in="loggedIn"
                :user="user"
                @logout="onLogout"
            />
        </SlideUpPanel>

        <nav
            class="bottom-bar"
            aria-label="Main navigation"
        >
            <NuxtLink
                to="/"
                class="bottom-link"
                :aria-current="active === 'home' ? 'page' : undefined"
                @click="closeMenus"
            >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />
                </svg>
                <span>Home</span>
            </NuxtLink>
            <NuxtLink
                to="/prayers/public"
                class="bottom-link"
                :aria-current="active === 'public' ? 'page' : undefined"
                @click="closeMenus"
            >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21z" />
                    <path d="M4 5.5v13A2.5 2.5 0 0 1 6.5 16H20M8 7h8M8 10h8" />
                </svg>
                <span>Public Prayers</span>
            </NuxtLink>
            <button
                class="bottom-link account-bottom-trigger"
                type="button"
                :aria-label="accountMenuOpen ? 'Close account menu' : 'Account and appearance'"
                :aria-expanded="accountMenuOpen"
                @click.stop="toggleAccountMenu"
            >
                <img
                    v-if="user?.picture"
                    :src="user.picture"
                    alt=""
                    class="avatar"
                />
                <svg v-else aria-hidden="true" viewBox="0 0 24 24">
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
                </svg>
                <span>Account</span>
            </button>
        </nav>
    </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onBeforeUnmount, ref, toRefs, watch } from 'vue';

type ActiveNavigation = 'home' | 'public' | 'context';

const props = withDefaults(defineProps<{
    active?: ActiveNavigation;
    title?: string;
    searchable?: boolean;
    searchQuery?: string;
    showSearchResults?: boolean;
    searchMatchCount?: number;
    activeSearchMatch?: number;
    showMarkAllNotPrayed?: boolean;
    showBack?: boolean;
    backOnTitle?: boolean;
    contextActions?: Array<{ id: string; label: string }>;
}>(), {
    active: 'home',
    title: 'Prayer Schedule',
    searchable: false,
    searchQuery: '',
    showSearchResults: false,
    searchMatchCount: 0,
    activeSearchMatch: 0,
    showMarkAllNotPrayed: false,
    showBack: false,
    contextActions: () => [],
});
const {
    active,
    title,
    searchable,
    searchQuery,
    showSearchResults,
    searchMatchCount,
    activeSearchMatch,
    showMarkAllNotPrayed,
    showBack,
    contextActions,
} = toRefs(props);

const emit = defineEmits<{
    search: [query: string];
    previousSearchMatch: [];
    nextSearchMatch: [];
    back: [];
    home: [];
    markAllNotPrayed: [];
    contextAction: [id: string];
    dismissOverlays: [];
}>();

const router = useRouter();
const { loggedIn, user, clear } = useUserSession();
const navigationRoot = ref<HTMLElement | null>(null);
const showTags = useTagVisibility();
const tagTools = computed(() => props.active === 'public' || props.showMarkAllNotPrayed);
const searchInput = ref<HTMLInputElement | null>(null);
const searchOpen = ref(false);
const accountMenuOpen = ref(false);
const actionsMenuOpen = ref(false);

function onMarkAllNotPrayed() {
    actionsMenuOpen.value = false;
    emit('markAllNotPrayed');
}

function onContextAction(id: string) {
    actionsMenuOpen.value = false;
    emit('contextAction', id);
}

function closeMenus() {
    accountMenuOpen.value = false;
    actionsMenuOpen.value = false;
    emit('dismissOverlays');
}

function toggleAccountMenu() {
    actionsMenuOpen.value = false;
    accountMenuOpen.value = !accountMenuOpen.value;
    if (accountMenuOpen.value) {
        emit('dismissOverlays');
    }
}

function toggleActionsMenu() {
    accountMenuOpen.value = false;
    actionsMenuOpen.value = !actionsMenuOpen.value;
}

async function toggleSearch() {
    searchOpen.value = !searchOpen.value;
    if (searchOpen.value) {
        await nextTick();
        searchInput.value?.focus();
        return;
    }

    clearSearch();
}

function clearSearch() {
    searchOpen.value = false;
    emit('search', '');
}

function onSearchKeydown(event: KeyboardEvent) {
    if (!props.showSearchResults || event.key !== 'Enter') {
        return;
    }

    event.preventDefault();
    if (event.shiftKey) {
        emit('previousSearchMatch');
    } else {
        emit('nextSearchMatch');
    }
}

function onDocumentClick(event: MouseEvent) {
    if (navigationRoot.value && !navigationRoot.value.contains(event.target as Node)) {
        accountMenuOpen.value = false;
        actionsMenuOpen.value = false;
    }

    if (searchOpen.value && event.target instanceof Element && !event.target.closest('.search-field, .search-toggle')) {
        clearSearch();
    }
}

async function onLogout() {
    accountMenuOpen.value = false;
    await clear();
    await router.push('/');
}

onMounted(() => document.addEventListener('click', onDocumentClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick));

watch(searchable, (isSearchable) => {
    if (!isSearchable && searchOpen.value) {
        searchOpen.value = false;
        emit('search', '');
    }
});
</script>

<style scoped>
.prayer-navigation {
    position: sticky;
    top: 0;
    z-index: 30;
    margin-bottom: 1.1rem;
}

.desktop-header {
    display: none;
}

.compact-header {
    position: relative;
    z-index: 30;
    padding: 0.8rem 1.6rem;
    border-bottom: 1px solid var(--color-border);
    background: color-mix(in srgb, var(--color-bg) 92%, transparent);
    backdrop-filter: blur(14px);
}

.compact-row,
.page-context,
.compact-actions,
.context-switcher,
.desktop-brand,
.desktop-links {
    display: flex;
    align-items: center;
}

.compact-row {
    justify-content: space-between;
    gap: 1.2rem;
    min-height: 4.2rem;
}

.page-context {
    min-width: 0;
    overflow: hidden;
}

.context-title {
    color: var(--color-text);
    overflow: hidden;
    font-size: 1.8rem;
    font-weight: 800;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.context-switcher {
    gap: 1.6rem;
    min-width: 0;
}

.context-switcher a {
    padding: 0.8rem 0.1rem;
    border-bottom: 2px solid transparent;
    color: var(--color-text-muted);
    font-size: 1.45rem;
    font-weight: 800;
    white-space: nowrap;
}

.context-switcher a[aria-current='page'] {
    border-color: var(--color-text);
    color: var(--color-text);
}

.compact-actions {
    flex: none;
    gap: 0.6rem;
}

.icon-button {
    display: inline-grid;
    place-items: center;
    width: 4rem;
    height: 4rem;
    border-radius: 50%;
    color: var(--color-text);
}

.icon-button:hover,
.icon-button:focus-visible {
    background: var(--color-surface-2);
}

.icon-button svg,
.search-field svg {
    width: 2.2rem;
    height: 2.2rem;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.8;
}

.dots-button span {
    font-size: 1.8rem;
    letter-spacing: 0.12rem;
    transform: translateY(-0.3rem);
}

.search-field {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    margin-top: 0.8rem;
    padding: 0.6rem 1rem;
    border: 1px solid var(--color-border-2);
    border-radius: 1rem;
    corner-shape: var(--surface-corner);
    background: var(--color-surface);
}

.search-result-nav {
    display: flex;
    flex: none;
    align-items: center;
    gap: 0.4rem;
    color: var(--color-text-muted);
    font-size: 1.2rem;
    font-weight: 800;
    white-space: nowrap;
}

.search-result-nav button {
    display: grid;
    width: 3rem;
    height: 3rem;
    place-items: center;
    border-radius: 0.6rem;
    background: transparent;
    color: var(--color-text);
    cursor: pointer;
    font-size: 1.8rem;
}

.search-result-nav button:hover,
.search-result-nav button:focus-visible {
    background: var(--color-surface-2);
}

.search-result-nav button:disabled {
    cursor: not-allowed;
    opacity: 0.45;
}

.search-popout {
    position: absolute;
    top: 100%;
    right: 1.2rem;
    left: 1.2rem;
    z-index: 5;
    margin-top: 0.8rem;
    box-shadow: 0 1.2rem 3.2rem color-mix(in srgb, var(--black) 16%, transparent);
}

.search-field input {
    width: 100%;
    min-width: 0;
    padding: 0.5rem 0;
    border: 0;
    outline: 0;
    background: transparent;
    color: var(--color-text);
    font-size: max(16px, 1.5rem);
}

.account-menu {
    position: absolute;
    top: calc(100% + 0.7rem);
    right: 1.2rem;
    z-index: 50;
    display: none;
    gap: 1.2rem;
    width: min(30rem, calc(100vw - 2.4rem));
    padding: 1.4rem;
    border: 1px solid var(--color-border-2);
    border-radius: var(--panel-radius, 1.2rem);
    corner-shape: var(--surface-corner);
    background: var(--color-surface);
    box-shadow: 0 1.2rem 3.2rem color-mix(in srgb, var(--black) 20%, transparent);
}

.actions-menu {
    position: absolute;
    top: calc(100% + 0.7rem);
    right: 1.2rem;
    z-index: 50;
    min-width: 19rem;
    padding: 0.6rem;
    border: 1px solid var(--color-border-2);
    border-radius: var(--panel-radius, 0.8rem);
    corner-shape: var(--surface-corner);
    background: var(--color-surface-2);
    box-shadow: 0 1.2rem 2.4rem color-mix(in srgb, var(--black) 22%, transparent);
}

.actions-menu button {
    width: 100%;
    min-height: 3.8rem;
    padding: 0.8rem 1rem;
    border-radius: 0.6rem;
    color: var(--color-text);
    font-size: 1.4rem;
    font-weight: 700;
    text-align: left;
}

.actions-menu button:hover,
.actions-menu button:focus-visible {
    background: var(--color-surface);
}

.avatar {
    display: block;
    width: 3.2rem;
    height: 3.2rem;
    border-radius: 50%;
    object-fit: cover;
}

.profile-icon {
    width: 2.2rem;
    height: 2.2rem;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-width: 1.8;
}

.bottom-bar {
    position: fixed;
    right: 1.2rem;
    bottom: max(1.2rem, env(safe-area-inset-bottom));
    left: 1.2rem;
    z-index: 40;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.4rem;
    max-width: 50rem;
    margin-inline: auto;
    padding: 0.7rem;
    border: 1px solid var(--color-border-2);
    border-radius: 1.6rem;
    corner-shape: var(--surface-corner);
    background: color-mix(in srgb, var(--color-surface) 94%, transparent);
    box-shadow: 0 0.8rem 2.6rem color-mix(in srgb, var(--black) 16%, transparent);
    backdrop-filter: blur(16px);
}

.bottom-link {
    display: flex;
    min-width: 0;
    min-height: 4.8rem;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    border-radius: 1rem;
    color: var(--color-text-muted);
    font-size: 1.1rem;
    font-weight: 800;
}

.bottom-link svg {
    width: 2.1rem;
    height: 2.1rem;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.7;
}

.bottom-link[aria-current='page'] {
    background: var(--color-text);
    color: var(--color-text-alt);
}

.bottom-link .avatar {
    width: 2.1rem;
    height: 2.1rem;
}

.bottom-link:focus-visible,
.back-link:focus-visible,
.desktop-links button:focus-visible,
.desktop-links a:focus-visible,
.brand:focus-visible {
    outline: 2px solid var(--color-text);
    outline-offset: 2px;
}

.back-link {
    display: inline-flex;
    min-width: 0;
    cursor: pointer;
    align-items: center;
    gap: 0.7rem;
    min-height: 3.8rem;
    padding: 0 0.6rem 0 0;
    color: var(--color-text-muted);
    font-size: 1.5rem;
    font-weight: 800;
}

@media (min-width: 1400px) {
    .prayer-navigation {
        position: relative;
        top: auto;
        max-width: min(100%, calc(1500px - 2rem), calc(100vw - 2rem));
        margin: 0 auto;
    }

    .compact-header,
    .bottom-bar {
        display: none;
    }

    .compact-context-menu {
        display: none;
    }

    .desktop-header {
        display: flex;
        align-items: center;
        gap: 3.2rem;
        padding: 2.4rem 0;
    }

    .desktop-header:has(.brand) {
        padding-block: 3.6rem;
    }

    .desktop-brand {
        min-width: 0;
        gap: 1.5rem;
    }

    .brand {
        color: white;
        font-size: 3rem;
        font-weight: 900;
        line-height: 1;
        box-shadow: 0 0.3rem 0.6rem rgb(91 24 18 / 18%), 0 1rem 2rem rgb(91 24 18 / 20%);
        white-space: nowrap;
    }

    .back-link .desktop-context {
        margin-left: 1.4rem;
    }

    .desktop-context {
        overflow: hidden;
        color: var(--color-text-muted);
        font-size: 1.6rem;
        font-weight: 700;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .desktop-links {
        flex-shrink: 0;
        gap: clamp(1.2rem, 2.3vw, 3.2rem);
        margin-left: auto;
    }

    .desktop-links button,
    .desktop-links a {
        color: var(--color-text-muted);
        font-size: 1.5rem;
        font-weight: 800;
    }

    .desktop-links button:hover,
    .desktop-links a:hover,
    .desktop-links a.router-link-active {
        color: var(--color-text);
    }

    .desktop-account-trigger {
        flex: none;
        border: 1px solid var(--color-border);
    }

    .account-menu {
        display: grid;
        top: calc(50% + 3rem);
        right: 0;
    }
}
</style>

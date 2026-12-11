# Responsive Navigation Implementation Plan

> **For agentic workers:** Implement natively in this session, following the tasks below in order.

**Goal:** Add responsive desktop, tablet, and mobile navigation with prayer context, list search, an overflow menu, and a floating bottom bar.

**Architecture:** A shared `PrayerNavigation` component owns desktop/tablet/mobile presentation and accepts the current page context. Home and public prayer pages retain ownership of their data and filtering; prayer detail/edit routes pass their title and back action. The account/theme menu uses existing session and theme composables.

**Tech Stack:** Nuxt 4, Vue 3, scoped CSS, existing theme variables.

**Spec:** `docs/superpowers/specs/2026-12-10-responsive-navigation-design.md`

## Global Constraints

- Preserve the existing Nuxt/Vue patterns and theme variables.
- Do not modify the existing uncommitted `app/components/ThemeToggle.vue` change.
- Add no dependencies, database changes, or fabricated contact details.
- Expose only prayers with `visibility = 'public'` to guests; retain authentication for add, progress, edit, and private prayers.
- Use the existing local OAuth settings from the primary checkout for the isolated worktree without copying or printing secret values.
- Keep search scoped to the current route: title filtering on list routes and in-page text search on prayer details.

## Review Focus

- Logged-out home: show sign-in in the account menu, browse public prayers, read public prayers, and see sign-in prompts for add actions.
- Logged-in home: list search filters prayer titles and resets cleanly when closed.
- Public library: search filters library results without changing add/read actions.
- Prayer detail and edit: sticky context keeps title and back navigation available.
- Narrow screens and safe-area devices: bottom bar does not cover content or editor actions.

---

### Task 1: Build shared responsive navigation

**Files:**
- Create: `app/components/PrayerNavigation.vue`
- Modify: `app/components/PrayerTopBar.vue` (or replace with a thin compatibility wrapper if callers require it)

- [ ] Implement desktop navigation links to `/prayers/public`, `/contact`, and `/about`.
- [ ] Implement tablet/mobile sticky context header with route title or list switch, search control, and three-dot account/theme menu.
- [ ] Implement fixed floating bottom bar with Home, Public Prayers, and user action, including safe-area offset and visible focus states.
- [ ] Expose context, optional back action, current route state, and search events with typed props/emits.
- [ ] Check the component at desktop, tablet, and narrow mobile viewport widths.

### Task 2: Connect home and public library context and search

**Files:**
- Modify: `app/pages/index.vue`
- Modify: `app/pages/prayers/public.vue`

- [ ] Replace each page's current header with `PrayerNavigation` and the proper selected list tab.
- [ ] Allow guest reads of public prayer summaries with `isAdded` and `isOwner` false.
- [ ] Add a local search query to each route and filter visible prayers by title, case-insensitively.
- [ ] Keep displayed source arrays intact so clearing search restores the full list and existing reorder behavior is not applied to filtered data.
- [ ] Check logged-in/logged-out home, empty search results, public library selection, and route links.

### Task 3: Connect prayer pages and add Contact route

**Files:**
- Modify: `app/pages/prayer/[prayerId].vue`
- Modify: `app/pages/prayer/[prayerId]/edit.vue`
- Create: `app/pages/contact.vue`
- Modify: `app/pages/about.vue` only if needed to apply shared page spacing

- [ ] Pass the loaded prayer title and existing back behavior to the shared navigation on detail and edit routes.
- [ ] Allow guest reads of public prayer detail, with no progress data or mutations exposed.
- [ ] Show search on prayer detail and use browser find to locate matching prayer text.
- [ ] Add a simple Contact information page with no invented contact address or form.
- [ ] Reserve enough mobile bottom spacing on prayer content, public library, and editor pages to prevent the floating bar from covering content or actions.
- [ ] Check title changes, back behavior, desktop links, and mobile safe-area spacing.

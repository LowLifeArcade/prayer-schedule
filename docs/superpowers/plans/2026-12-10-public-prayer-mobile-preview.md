# Public Prayer Mobile Preview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add short excerpts to public prayer rows and use the reusable slide-up panel for mobile previews with add/remove actions.

**Architecture:** Update the public prayer page, reusable panel class contract, navigation overlay events, and owner-specific list-removal route. Keep selected prayer behavior and the desktop reader; track mobile panel visibility separately so the existing initial selection does not auto-open the panel.

**Tech Stack:** Nuxt 4, Vue 3 Composition API, existing `SlideUpPanel`, Cloudflare Worker API.

**Spec:** `docs/superpowers/specs/2026-12-10-public-prayer-mobile-preview-design.md`

## Global Constraints

- On mobile, open the selected prayer preview in the existing `SlideUpPanel`.
- Show each prayer's `readPreview` under its title in the list.
- Remove the “Read prayer” action.
- Let signed-in users add or remove a previously added prayer.
- Show an “In my prayers” chip when a prayer is in the user's list.
- Keep the current desktop list and reader layout.

## Review Focus

- Selecting a row on mobile opens its preview; closing the panel leaves the list usable.
- Initial selection and search changes do not unexpectedly open the panel.
- Added prayers can be removed, refreshing their saved state in the list.
- Owners can remove their public prayer from their own list without deleting the prayer.
- Desktop selection continues to show the reader without a slide-up panel.

---

### Task 1: Update the public prayer list and preview

**Files:**
- Modify: `app/pages/prayers/public.vue`
- Modify: `app/components/SlideUpPanel.vue` to support a consumer-specific root class.
- Modify: `app/components/PrayerNavigation.vue` to dismiss the page preview when account or bottom navigation opens.
- Create: `server/api/prayer/[id]/remove.delete.ts` so owners can remove a public prayer from their own list without deleting the prayer.
- Modify: `tests/e2e/prayer-ui.spec.ts` to align the existing mobile public-prayer flow with the preview sheet and remove action.

**Interfaces:**
- Consumes: `PublicPrayerSummary.readPreview`, `.isAdded`, and `.isOwner`; `SlideUpPanel` `open`, `label`, and `close` contract; `POST /api/prayer/:id/add`; `DELETE /api/prayer?id=:id`; `DELETE /api/prayer/:id/remove` for owned public prayers.
- Produces: list rows with excerpts and saved chips; a mobile preview sheet with add/remove/sign-in actions; unchanged desktop reader layout.

- [x] Add `readPreview` below each row title and a compact “In my prayers” chip when `isAdded`.
- [x] Add an explicit mobile-preview-open state; row selection opens it, while initial selection, closing, and filter invalidation do not reopen it.
- [x] Render the selected preview inside `SlideUpPanel` below 900px and keep the existing selected-prayer reader for desktop.
- [x] Remove the “Read prayer” link action and keep the add/remove action in the desktop reader and mobile sheet.
- [x] For `isAdded && !isOwner`, call `DELETE /api/prayer?id=<id>`; for owned public prayers, remove only the user's list position and progress; for unsaved prayers, retain the existing add POST; refresh summaries after either succeeds.
- [x] Update the existing mobile e2e scenario to open the row preview and use the per-row context menu to add/remove the prayer and verify the chip.
- [x] Review the final Vue template, state transitions, and scoped CSS against all five review conditions.

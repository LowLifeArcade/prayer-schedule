# Mobile Account Sheet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a reusable mobile slide-up panel and use it for the existing account controls.

**Architecture:** Create a content-agnostic `SlideUpPanel.vue` component with an accessible label, close control, backdrop click handling, Escape handling, and a default slot. Use it as the mobile account surface from `PrayerNavigation.vue`, preserving the current desktop account dropdown and placing the mobile panel below the existing bottom bar.

**Tech Stack:** Nuxt 4, Vue 3 Composition API, scoped component CSS, existing theme tokens.

**Spec:** `docs/superpowers/specs/2026-12-10-mobile-account-sheet-design.md`

## Global Constraints

- On mobile, open the existing account controls in a panel that slides up from the bottom.
- Build the slide-up panel as a reusable component so a public prayer preview can use the same interaction later.
- Keep the panel above page content and below the bottom navigation bar.
- Close it with a top-right close button, Escape, or a click outside it.
- Keep the existing desktop account dropdown and account actions.
- Reuse the current account details, appearance toggle, and sign-in/sign-out controls.
- Respect reduced-motion preferences and retain accessible dialog semantics.
- Do not add prayer preview content in this change.

## Review Focus

- Opening account on mobile shows a sheet, while desktop retains the dropdown.
- The close button, Escape key, and backdrop each close the sheet.
- Clicking inside the panel does not close it.
- The backdrop and sheet remain below the bottom bar while covering page content.
- Choosing Home or Public Prayers from the bottom bar closes the sheet while navigating.
- Reduced-motion preference disables the slide animation without hiding the panel.

---

## File Structure

- `app/components/SlideUpPanel.vue`: reusable mobile panel shell, backdrop, close affordance, accessible dialog semantics, transition, and reduced-motion styling.
- `app/components/AccountMenuContent.vue`: shared account identity, appearance, sign-in, and sign-out content used by both menu presentations.
- `app/components/PrayerNavigation.vue`: account panel integration and preservation of the existing desktop dropdown.

### Task 1: Create the reusable slide-up panel

**Files:**
- Create: `app/components/SlideUpPanel.vue`

**Interfaces:**
- Consumes: `open: boolean`, `label: string`, `close: []`, and default content slot.
- Produces: a mobile-only accessible panel with backdrop, top-right close button, Escape closing, and slide-up transition. The component owns panel presentation; consumers own their open state and content.

- [x] **Step 1: Implement the closed/open rendering contract**

Render the panel only when `open` is true. Give the panel `role="dialog"`, `aria-modal="true"`, and the provided accessible label. Close when Escape is pressed or when the backdrop itself is clicked; clicks within the panel must not bubble as backdrop clicks.

- [x] **Step 2: Add the visual shell and motion behavior**

Style the sheet with existing surface, border, and text theme tokens. Anchor it to the viewport above the mobile bottom-bar area, using a backdrop and stacking order below the existing bottom bar (`z-index: 40`). Add a top-right close button. Animate the panel upward on open and downward on close; disable motion under `prefers-reduced-motion: reduce`.

### Task 2: Use the panel for mobile account controls

**Files:**
- Modify: `app/components/PrayerNavigation.vue`
- Create: `app/components/AccountMenuContent.vue`

**Interfaces:**
- Consumes: `SlideUpPanel`'s `open`, `label`, `close`, and default slot contract.
- Produces: compact account trigger opens the reusable panel containing shared sign-in/account identity, appearance toggle, and sign-out controls. The desktop trigger keeps the current dropdown behavior and uses the same content component.

- [x] **Step 1: Extract account actions into shared content**

Create `AccountMenuContent.vue` to render the existing sign-in/account identity, appearance, and sign-out controls. Accept `loggedIn` and `user` props and emit `logout` so `PrayerNavigation` keeps session and navigation behavior.

- [x] **Step 2: Use shared account content in both presentations**

Keep `accountMenuOpen` as the controlling state. Render `AccountMenuContent` inside `SlideUpPanel` for compact layouts and inside the existing dropdown for desktop. Ensure account-control clicks are treated as inside-panel interactions.

- [x] **Step 3: Preserve desktop dropdown behavior and layering**

Retain the existing desktop account dropdown. At the existing `900px` breakpoint, show the desktop dropdown and hide the mobile panel; below it, show the mobile panel and hide the dropdown. Ensure the mobile bottom bar remains visible and above the panel/backdrop.

- [x] **Step 4: Keep all close paths synchronized**

Wire the panel close event into `accountMenuOpen = false`; keep account triggers able to toggle it. Ensure `closeMenus`, outside document clicks, and logout continue to close account UI.

## Completion Check

Review the two modified components against the five conditions in Review Focus. Per the active task instructions, do not add or run tests unless the user asks for verification.

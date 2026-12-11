# Public Prayer Mobile Preview Design

## Intent

Make public prayers easier to scan and preview on mobile. Each list row shows a short excerpt below its title; selecting a row opens its preview in the reusable account slide-up panel.

## Goals and constraints

- Show each prayer's `readPreview` under its title in the list.
- Add a per-prayer context menu with an add/remove action.
- Show an Edit prayer action in the context menu and preview for the prayer's creator.
- On mobile, open the selected prayer preview in the existing `SlideUpPanel`.
- Put the add/remove action in the prayer preview sheet.
- Remove the “Read prayer” action from the preview.
- Let signed-in users add a prayer or remove a previously added prayer from their list.
- Show a compact “In my prayers” chip when a prayer is in the user's list.
- Keep the current desktop list and reader layout.
- Do not change prayer content or existing API response shapes.

## Approaches

1. **Mobile-only sheet (recommended).** Reuse `SlideUpPanel` below the existing list on mobile while preserving the desktop reader. This matches the requested mobile scope and limits layout changes.
2. **Sheet at every width.** Use `SlideUpPanel` for all previews. This would also replace the existing desktop reader interaction without a desktop request.

## Proposed design

Render `readPreview` within each selectable list row, with the “In my prayers” chip when saved. Add a per-row context menu whose action adds or removes the prayer, or links signed-out users to sign in. Show Edit prayer in the context menu and preview actions only when the signed-in user owns that prayer. Continue to select a prayer on row activation. Below the existing 900px navigation breakpoint, show the selected prayer's preview in `SlideUpPanel`; closing it clears the selected preview. On wider screens, retain the existing reader panel. Remove the “Read prayer” button. Removing a non-owner's public prayer uses `DELETE /api/prayer?id=<id>`. Removing an owned public prayer uses a route that removes only the user's list position and progress, preserving the prayer itself. Refresh public summaries after either change. The preview sheet and desktop reader retain their add/remove actions.

## Builder calls

- Treat `isAdded` as the saved state for the chip and action label.
- Let owners remove their public prayer from their own list without deleting the prayer.
- Keep the desktop preview and actions in the reader panel while applying the same removal behavior there.
- Reuse the current `readPreview` field instead of deriving a new excerpt.

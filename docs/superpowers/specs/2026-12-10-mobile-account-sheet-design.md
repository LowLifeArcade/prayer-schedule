# Mobile Account Sheet Design

## Intent

Make account controls easier to reach on phones by opening them in a bottom sheet from the account button. The sheet pattern can later support public prayer previews.

## Goals and constraints

- On mobile, open the existing account controls in a panel that slides up from the bottom.
- Build the slide-up panel as a reusable component so a public prayer preview can use the same interaction later.
- Keep the panel above page content and below the bottom navigation bar.
- Close it with a top-right close button, Escape, or a click outside it.
- Keep the existing desktop account dropdown and account actions.
- Reuse the current account details, appearance toggle, and sign-in/sign-out controls.
- Respect reduced-motion preferences and retain accessible dialog semantics.
- Do not add prayer preview content in this change.

## Approaches

1. **Reusable mobile-only sheet (chosen).** Build a generic sheet shell and use it for account controls at compact widths, retaining the desktop dropdown. This matches the request, keeps desktop behavior stable, and gives public prayer previews the same panel interaction later.
2. **Bottom sheet at every width.** Use the same panel everywhere. This is consistent but changes desktop interaction without a stated need.

## Proposed design

Use a reusable mobile-only bottom sheet component. The compact account button opens it; a backdrop catches outside clicks while the bottom bar stays above both backdrop and panel. The panel has a close control at the top right and a slot for account actions already available in the dropdown. The desktop account button continues to open the current dropdown. The component should be content-agnostic so the public prayer preview can supply its own panel content later.

## Builder calls

- Keep account state and account actions in `PrayerNavigation`; move only the reusable panel shell into a dedicated component.
- Use the existing 900px navigation breakpoint to switch between the sheet and dropdown.
- Keep the backdrop subtle and use the current theme surface and border tokens for the sheet.

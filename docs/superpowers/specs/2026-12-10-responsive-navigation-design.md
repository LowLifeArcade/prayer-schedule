# Responsive Navigation Design

## Intent

Update Prayer Schedule navigation to match the supplied sketch. Tablet and mobile screens get a sticky contextual top bar and a floating bottom bar with Home, Public Prayers, and user actions. Desktop keeps a conventional header with links to Public Prayers, Contact, and About.

## Goals and constraints

- Reuse one navigation component across home, public prayer library, prayer detail, and prayer edit routes.
- Show the prayer name on prayer routes and a My Prayers/Public Prayers switch on library routes.
- Add a search control that filters the visible list on home and public prayer library routes.
- Put account actions and theme controls in a three-dot overflow menu.
- Add a simple `/contact` route because no contact route or email address exists.
- Let guests browse the public prayer library and read public prayers; keep add, progress, edit, and account actions authenticated.
- Keep the current Nuxt/Vue patterns, existing theme variables, and mobile safe-area spacing.
- Expose only prayers explicitly marked public to guests, without user-specific progress or ownership data.
- Do not change the existing uncommitted `ThemeToggle.vue` edit.

## Non-goals

- Reworking prayer cards or prayer content.
- Adding a contact form or inventing contact details.
- Changing authentication or theme persistence.

## Approaches

1. **Shared responsive navigation (chosen).** Build one component with route context props and responsive desktop/mobile layouts. This keeps navigation consistent and supports the distinct labels required by each route.
2. **Independent page headers.** Adapt each route's current header separately. This is initially smaller but duplicates behavior and makes responsive navigation drift likely.

## Design calls

- At tablet/mobile widths, use a sticky top surface with context on the left and search/overflow controls on the right. Keep the bottom navigation fixed above the safe area and reserve page-bottom space so content is not obscured.
- On prayer list routes, the top bar switches between My Prayers and Public Prayers. On prayer detail/edit routes, it displays the prayer title and retains the back action.
- Search is an expandable field on tablet/mobile. It filters prayer titles on list routes and finds text in the open prayer on prayer detail routes; route pages own their search behavior.
- Guest public-prayer responses include public content only, with ownership and progress fields false/empty; adding a prayer still requires sign-in.
- The overflow menu contains theme selection plus the current account label and logout/login action.
- The desktop header exposes Public Prayers, Contact, and About links. `/contact` is a simple informational page without a fabricated email address.
- Public contact details were not present in the project, so the Contact page says they are not available yet instead of presenting a nonfunctional invitation or inventing an address.
- Use accessible labels, pressed/current states, and keyboard-operable controls.

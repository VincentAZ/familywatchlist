# Board / Argon correction

Vincent's review identified that Board and Classic were visually too similar. The first implementation reused Classic's renderer with a density flag. This correction gives Board a separate presentation derived from `wl-argon/src/app/board/page.tsx` and `wl-argon/src/components/title-card.tsx`, using only their presentation as a reference.

Board now has recessed stage panels with dot/count headings and per-stage add buttons; taller poster-and-details cards with genre tags, plot, visible household notes and providers; trailer buttons, rating rows, added-by attribution and direct reorder/move/details/edit/delete controls. Season chips open the existing shared details panel with the chosen season selected. Phones retain accessible stage tabs. Household colors, fonts, card preferences, status names/order/visibility and personal appearance remain respected.

The stable controller, title snapshot, mutation rules and assistant remain shared. Classic retains its original renderer. No data migration, new endpoint, dependency or production-household test is involved.

## Verification

- 53 unit/component tests passed; TypeScript and a fresh production build passed.
- 25 browser tests passed against synthetic local accounts and disposable Postgres, including real CRUD/rating/season actions in all four layouts, state-preserving switches, failed requests, filtered desktop dragging for Classic/Board, touch/keyboard operation and Light/Dark at phone/tablet/desktop sizes.
- New regression: notes and direct card controls are visible without expansion; adding from a stage presets and persists that stage.
- Visually inspected Board desktop Dark and phone Light against the Argon reference; refreshed both Board selector previews from the same example collection used by the other layouts.

[Board desktop](audit/screenshots/board-dark-1440.png) · [Board phone](audit/screenshots/board-light-390.png) · [Updated selector](audit/screenshots/layout-selector-desktop.png) · [Browser log](audit/argon-browser-tests.log) · [Unit log](audit/argon-unit-tests.log) · [Build log](audit/argon-build.log) · [Typecheck](audit/argon-typecheck.log)

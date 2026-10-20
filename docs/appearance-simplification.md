# Appearance simplification — 2026-10-19

Vincent requested that household themes be disabled while the four layouts are reviewed. The signed-in app now offers Light, Dark and System; additional palettes are deferred. Appearance changes colors only. Layout still controls arrangement.

Board is explicitly identified as Argon (#3), with navy/amber Dark and warm neutral Light palettes, a coordinated header, recessed stages and poster/detail cards. The live browser inspection confirmed that Board was already selected but the archived green household theme obscured its visual identity; this was not a missing production deployment.

Legacy `household` preferences resolve to System without deleting stored values. New accounts default to System. Older clients sending `household` are normalized to System. CSS media queries resolve System before hydration and a media subscription updates previews and season contrast when the device appearance changes.

Saved household theme records are retained but ignored by the UI, including their fonts, density and radii. Column names/order/visibility, card preferences and widgets remain active. Settings explains the archived themes; the assistant rejects new theme patches and directs users to the personal appearance selector. Configuration-history restoration cannot reactivate a theme.

Verification: 64 unit/component tests, TypeScript and the production build passed; all 26 browser tests passed (`docs/audit/browser-results.json`). Browser coverage includes live System changes, explicit-mode precedence, persistence, archived theme isolation and all four layouts at phone, tablet and desktop widths. All eight selector thumbnails were recaptured after resetting the same synthetic collection. The Board Dark desktop and Light phone captures were visually inspected.

The desktop drag test now uses a 1440×1000 viewport so both cards are visible. Chromium automation's target scrolling after mouse-down interrupted native drag in the smaller viewport after the header-height change; repeating with both cards visible passed without changing drag behavior.

No production household records, titles, ratings, invitations or payments were used for testing. Rollback can restore the prior renderer and reactivate archived themes; no customization records are deleted.

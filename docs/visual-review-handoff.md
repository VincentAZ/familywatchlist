# Visual review handoff — 2026-10-19

Status: close enough for Vincent to test. Visual refinement is stopped at his request. This is not a claim of complete pixel identity. Further changes should follow his feedback, rather than an open-ended fidelity pass.

## What is ready

Classic preserves the familiar layout. Spotlight follows Astra (#1, left); Shelves follows Fable (#2, middle); Board follows Argon (#3, right). The integrated layouts use real application data and actions.

The preceding geometry audit found matching card rectangles for Spotlight at desktop, tablet and phone; Shelves at desktop/tablet and its selected phone status; and Board at desktop/tablet. Board's desktop/tablet document heights and desktop footer rectangle also matched the fixture reference. See [prototype fidelity evidence](prototype-fidelity.md) for dimensions, scope and intentional differences.

The final checkpoint aligns Board's changed Lucide SVG paths with the Argon reference while retaining the existing glyphs in other layouts. It adds no dependency upgrade. The source license notices are retained in `licenses/lucide-argon.txt`.

Validation: production build and TypeScript passed; 79 unit tests and all 47 browser tests passed. Browser tests exercise fixture accounts, not the production household. These checks support review readiness, not a guarantee that every interaction is bug-free.

## Remaining review and potential fixes

| Item | Evidence and impact | Recommended disposition |
| --- | --- | --- |
| Spotlight text/rating rendering | Small differences remain in paired phone card images despite matching card geometry. Font/rasterization is a hypothesis, not a confirmed cause. | Low priority; adjust only if noticeable in Vincent's review. |
| Lower-page visual details | An additional 15-case card-image capture completed. The resulting images have not all received a manual review. | Review reported differences; do not start another exhaustive pass automatically. |
| Hover, focus, open menus and dialogs | Functional coverage exists, but every interaction state has not been compared pixel by pixel with each prototype. | Fix specific usability or appearance issues found during testing. |
| Narrow-screen control wrapping | Phone controls are covered by browser checks; real household content varies in length. | Vincent should test his actual titles and labels; record concrete overflow or awkward wrapping if found. |
| Existing app audit backlog | Deferred unrelated findings remain documented separately. | Keep the decisions in [audit findings](audit-findings.md); no additional remediation is implied by this handoff. |

## Intentional differences — not outstanding defects

- Real account, billing, guide completion and household content replace prototype simulations. Layout navigation is added; shared forms, settings and assistant remain integrated.
- Board phone navigation uses the agreed status tabs, bottom navigation and touch controls. Its Compact List gives titles readable space instead of reproducing the reference's crushed title column.
- Shelves phone shows the selected status once. The prototype accidentally displays the desktop shelves again below its phone rows; that duplication is deliberately not copied.
- Actual legal/footer content and available plan actions can change wrapping or page height.

## Suggested manual review

Use Layout to switch among Classic, Spotlight, Shelves and Board. Try the available appearance choices, desktop and phone widths, search and status filters. Check the actions you use most: details, notes, moving a title, seasons and ratings. Report the layout, screen size, expected result and observed result for any issue.

No further visual refinement is scheduled by this handoff. Vincent tests next.

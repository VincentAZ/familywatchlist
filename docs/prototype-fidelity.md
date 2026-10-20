# Prototype integration and visual matching

The original references are Astra (`wl-astra`, Spotlight), Fable (`wl-fable/prototype`, Shelves), and Argon (`wl-argon`, Board). Classic retains its existing renderer. The three new layouts now use their own navigation, typography, onboarding, content composition, and responsive rules while sharing the existing watchlist controller, requests, dialogs, and assistant.

## Presentation changes

- Spotlight restores Astra's full-height sidebar, editorial heading, Dune backdrop when that actual film is featured, onboarding strip, filters, and poster shelves. The default status order starts with Ready to Watch; explicitly customized household ordering remains authoritative.
- Shelves restores Fable's top search bar, status rail, fixed-size posters, six-item shelf previews, full-status browsing, and compact phone rows.
- Board restores Argon's two-row header, navy/amber palette, combined filters, view controls, and five detailed stages. The full season grid is available through the poster/details dialog, preserving season readiness and rating actions without stretching each card. Hidden-poster cards have an explicit details button.
- Account names, household members, counts, metadata, status labels, and operations remain real. Prototype accounts, invitation banners, billing simulations, and prototype controls are excluded.
- Layout changes preserve in-progress actions, assistant drafts, search, and filters. Active advanced filters remain visible and clearable even after switching to a layout without their original controls.
- Light/Dark/System remain account preferences. Layout determines typography and arrangement; appearance changes colors only. Settings, forms, assistant, authentication, and billing reuse the existing interfaces.

## Evidence and limits

Measurements use Chromium with loaded fonts, identical viewport sizes, and dedicated fixture households populated from the references. They are DOM bounding-box comparisons, not a claim that every rendered pixel is identical.

- At 1600px, Spotlight's heading, hero, onboarding, library heading, tabs, filter row, and first shelf positions and dimensions match Astra.
- At 390px, those same Spotlight landmarks match, including the hero title, metadata, and description positions and dimensions.
- At 900px, Spotlight's sidebar, header, heading, hero, onboarding, library, tabs, filters, and first shelf match Astra's measured geometry.
- At 1600px and 390px, Shelves' header, onboarding panel, and onboarding steps match Fable's measured geometry. Desktop first shelf and poster origins also match.
- At 1600px, Board's header, onboarding panel and steps, first card origin, width, and height match Argon's measured geometry with the same Dune title.

Remaining visual differences include real household data and server-derived season ratings. Board intentionally retains the agreed phone status tabs, while the original prototype stacked all stages. Fable's hover menu sits opposite the trailer control so both real buttons remain usable. The new Layout control is additional navigation. These differences are deliberate and are not hidden by substituting mock behavior.

The production build, TypeScript check, 69 unit/component tests, and 31 browser regression tests passed. Browser coverage includes CRUD in all four layouts, rejected requests, season readiness and ratings, pending operations, assistant refresh and draft preservation, layout preferences, responsive sizes, native dragging, phone navigation focus, and persistent advanced filters. Reports and screenshots are in `docs/audit`. A full image-difference review of every state is still outstanding; matching selected measurements does not prove the entire pixel-perfect objective complete.

## Follow-up visual comparison (2026-10-19)

The production release was checked read-only in the signed-in live tab. Its Argon header, guide, filters, view controls, and five stages were visible. Subsequent comparisons use disposable local reference households, never production records.

The follow-up restores Astra's sidebar household/selected-navigation/note colors and navigation proportions; Fable's partial-date labels, short default Ready chip, vertical phone action icon, sidebar spacing, member-name conjunction, avatar palette, full-width phone captions, 20px tags, and 68px bottom navigation; and Argon's separate dot colors and wrapping for long title words. Shelves uses the reference's typographic missing-art treatment (type and title initials) while keeping the same image loading and deduplicated repair path. Other layouts retain their existing fallback.

The Fable phone comparison now uses the **visible compact rows**, rather than hidden desktop shelf elements. At a 390×844 viewport, both implementations have: header height 107; guide y119/height337.5; chips y470.5/height40; first row y524.5/height106; poster x27/y535.5/56×84; title x95/y535.5/height18.75; metadata y557.25/height16.796875; tags y580.046875/height20. See `audit/fidelity/fable-phone-followup.json`. Chrome reserved 15px for the reference scrollbar and 10px for the app scrollbar, so available widths differ by 5px; these measurements do **not** establish identical full images.

The production build, TypeScript, 69 unit/component tests, and 31 browser tests pass after these changes. The broken-poster browser regression now also checks the Shelves initials before switching layouts and asserting deduplicated repair. The selector images are refreshed from the same 18-title nonprivate collection. A final avatar-wrapper CSS correction was followed by another production build and the two focused phone-layout/broken-poster browser checks (both pass).

Open fidelity work remains: complete same-data image comparisons for all three layouts and responsive states; differences due to the server-authoritative episodic readiness/rating model; the added Layout navigation control; and reference mock controls, invites, and billing state excluded from production. These are explicitly not evidence of full pixel-perfect completion.

## Safety and rollback

Testing uses the local disposable Postgres fixture database and accounts ending in `example.test`. Providers, billing, invitation email, and assistant network calls are disabled. Production household records are not used for tests. No title schema or preference migration is required by this presentation change. Rollback restores the previous renderers and styles without altering household titles or saved preferences.


## Full collection follow-up (2026-10-19)

This pass compares every Spotlight shelf and every Argon card, plus Fable's phone release/availability rows. It corrects Astra poster captions, genres, icons, hover treatment, editorial missing-art fallback, default stage descriptions, sidebar divider, and footer placement. The real legal links remain reachable inside the Spotlight palette; prototype-only footer claims are not copied.

A shared `isOutNow` predicate now uses the existing authoritative season-availability helpers. A manually held available season can show the same nudge as the references, while a show's old premiere cannot incorrectly mark an unavailable next season ready. The predicate is used by the shared filter, Board count and cards, and both poster layouts. Fable's phone dates and availability appear as inline chips, with the source's sticky phone header. Five unit regressions and a cross-layout browser test cover the availability change.

Argon now uses the source's seven-pixel scrollbar, full system font stack, font features, poster border/radius/shadow/hover, and availability-banner composition. Astra and Fable retain native scrollbars. The font correction fixes the note wrapping that previously changed card heights.

Recorded comparison evidence:

- `audit/fidelity/astra-full-shelves.json`: all five shelf y-positions and heights match at 1600×1000 with a 1585px content area.
- `audit/fidelity/fable-phone-availability.json`: all three visible Coming Soon phone rows match their x/y/width/height at 390×844, including two wrapped release chips and one available season.
- `audit/fidelity/argon-all-cards.json`: at 1600×1000, content width is 1593px and card width 266.1875px. Thirteen of eighteen card heights match. The availability banner matches at 55.3125px.

**The full pixel-perfect objective remains incomplete.** The all-card comparison exposes five remaining Argon differences: two metadata-gap/Fill gaps rows and three episodic rating bars. The latter currently open authoritative per-season ratings instead of the prototype's title-level rating actions. Argon's missing-art treatment and the remaining responsive/interaction states also require complete image review. Additional Layout navigation, actual entitlements, and real household data are explicit differences. Do not interpret matching dimensions or passing functional tests as proof of complete visual identity.

A new local-only auth-origin observation is logged as WL-A24, Needs decision, without changing auth behavior or inferring a production defect.


Final verification for this pass: production build and TypeScript pass; 74 unit/component tests and all 32 browser regressions pass. All eight 1440×1080 selector thumbnails were recaptured from the same 18-title synthetic collection. The final Fable phone scroll check confirms a 107px header remains at y0 after scrolling 390px in a 390×844 viewport. Test logs and JSON reports are updated in `docs/audit`.


## Argon card variations follow-up (2026-10-19)

The metadata-gap row and three-choice household rating bar are restored. Explicit per-card metadata lookup uses the shared store's pending/error/version protections, deduplicates repeated clicks, waits for an automatic lookup already running, and survives layout changes. Disabled lookup and recently checked metadata are explained without pretending new data was fetched. The existing server throttles are preserved.

Movies keep their title rating behavior. A show with one tracked season saves directly to that season. With multiple seasons, the clicked rating opens a season picker; no season is preselected, failed saves retain the choice, and the show summary remains server-derived. With no season data, the control opens existing title/season details. No fake title-level rating overrides are introduced for series.

A CUA comparison at 1600×1000 now finds all 18 Argon cards match their reference heights, including 393px for the previously subpixel-mismatched Spider-Man card. `audit/fidelity/argon-all-cards.json` retains the previous discrepancies and records the new result. The synthetic comparison household normalizes the prototype's absent provider field using a hidden synthetic value; `audit/normalize-argon-reference.cjs` documents and reproduces that fixture-only step.

This resolves the five card-height variations listed above. It does not prove full pixel identity: remaining work includes missing-art styling, complete same-data screenshots across responsive sizes, and explicit review of the real-app navigation/entitlement differences.


Verification for the card-variation pass: production build and TypeScript pass; 77 unit/component tests and all 35 browser tests pass. Coverage includes per-card lookup deduplication, failed lookup retry, automatic/manual/bulk lookup coordination, layout switching during lookup, explicit multi-season selection with failed-save retry, and a real single-season HTTP/database save. Browser alert checks are scoped to the application so Next.js's route announcer cannot create a false strict-selector failure.

## Missing artwork and Fable tablet follow-up (2026-10-19)

Board now uses Argon's deterministic six-palette artwork fallback, title initials, type glyph, typography, and Fetch art control. The artwork action is a separate accessible button beside the details button in the DOM; it shares the existing deduplicated enrichment operation and explicitly requests poster verification. The native move selector retains keyboard operation while matching the reference's arrow placement. Release badges use the source's medium font weight.

At 900×1000, Shelves now retains Fable's 220px sidebar and four guide columns instead of introducing an unsupported two-column tablet guide. Header, rail, content, and guide measurements match the reference; exact measurements and limitations are recorded in `audit/fidelity/fable-tablet.json`. The guide Hide control now uses the reference's text-only treatment, 32px height, font, padding, transparent border, and hover surface.

The missing-art browser test verifies a 96×144 fallback, its initials, a single explicit poster-verification request, and the disabled-provider notice. `audit/screenshots/board-missing-art.png` records the isolated fixture render. A new tablet regression guards the 220px rail, four guide columns, and Hide control. The complete suite passes 36 browser tests and 77 unit/component tests; production build and TypeScript validation pass.

This is incremental fidelity work. Full pixel identity remains unproven: remaining review includes complete same-data screenshots across responsive sizes, the 761–767px Fable breakpoint interval, the real-app navigation/entitlement differences, and complete image comparisons beyond selected geometry. Production titles are not used as test fixtures.

The final 900px comparison also confirms all five shelf positions and heights match. The source main element is 173.984375px taller because it includes a mock advertisement and prototype footer with two 28px gaps. These are explicitly identified in the evidence file, rather than treated as unexplained shelf drift. The final Hide button matches the reference at x796.59375/y154, 51.40625×32px. A focused tablet regression passes after the final border adjustment.

## Responsive boundaries and sidebar follow-up (2026-10-19)

Astra and Fable now switch to their phone renderers at 760px, matching their original CSS. The Spotlight navigation focus trap closes when resizing back to 761px. Board retains the separately agreed phone stage tabs below 768px. A browser regression exercises both sides of these boundaries and checks that resizing an open Spotlight menu does not leave its scrim or modal state active.

Spotlight's sidebar note, decoration, count and assistant badges, quick-start link, profile, and legal footer now use Astra's original sizes and spacing. At 900×1000, the hero, guide, all five shelf sections, and lower sidebar blocks match the original measured positions and sizes. `audit/fidelity/astra-tablet.json` records those values. Fable's unsupported compact tablet header rules were removed; its navigation controls, action icons, and lookup count now use the source sizing.

Argon's guide now follows the source's one-column phone, two-column tablet, and four-column desktop progression. The phone guide preserves its original text and symbol instead of hiding them, and uses the original page gutters. A navigation line-height correction removes the one-pixel tablet offset. The 900×1000 guide, header, and grid now match the reference at x24/y187.5, 845×350.9375px overall. See `audit/fidelity/responsive-boundaries.json` for the detailed checks and intentional mobile navigation differences.

The tests cover guide columns at 390, 639, 640, 900, and 1024px, navigation boundaries at 760/761 and 767/768px, and all existing real-action regressions. These results extend the visual evidence; they do not establish full pixel identity across every screen and interaction state.

Final verification: production build and TypeScript pass; 77 unit/component tests and all 38 browser tests pass. After the final badge line-height adjustment, the three affected phone/guide checks pass again. At 390×1000 the Argon guide matches the reference at 351×694.125px, with a 90.5px header, 555.625px grid, and matching individual step heights. Its page position differs because the app retains the agreed mobile navigation. All eight synthetic selector thumbnails are refreshed.


## Palette and phone navigation follow-up (2026-10-19)

Argon used Tailwind v4 OKLCH colors while the integration approximated them with earlier hex palette values. Board now uses the original color values for text, stages, cards, badges, metadata, notes, rating states, guide surfaces, primary actions, and the main navigation/filter surfaces. Light card shadows and note surfaces are also restored. Column badges use the source's 700 weight, 2×8px padding and 16.5px line height; headings use 20px line height and -0.35px tracking. Hint spacing now matches the original without shifting card origins.

CUA computed-style comparisons verify matching Dark stage/card surfaces, text, heading/count metrics, IMDb and release badges; Light stage/card/note colors also match. After the final genre-weight and palette adjustments, all 18 reference cards have matching widths and heights in Light at 1600×1000. The guide remains 226.40625px high. See `audit/fidelity/palette-and-navigation.json` for measurements and limitations.

Spotlight's phone sidebar now matches Astra's 245px width, 30×20px padding, brand, household and close-button geometry. The household icon is restored, the scrim uses the original green tint and blur, and an internal scrollbar no longer reduces content width. Scrolling itself remains available. Guide, metadata, navigation and sidebar-detail colors match the original Light palette. The fixture omits the reference's mock Plans entry because billing is disabled.

Shelves now uses Fable's original Light status-dot and missing-details colors. Verification selected the original's existing Light CSS in a temporary wrapped copy; it did not modify the original prototype or invent a new palette.

This pass improves the actual reference match; it does not claim full image identity across all states. The previously documented real-data, navigation, entitlement and mobile-stage differences remain explicit. Classic is unaffected by the scoped visual changes.


The palette change exposed a compatibility edge in season-label contrast: its color helper accepted only hex backgrounds. It now handles solid OKLCH palettes through the already-locked CSS color conversion library, promoted to a direct runtime dependency. Two regressions verify valid season colors for both Board appearances and preserve the existing hex path. No season state, ratings, or readiness rules changed.

Final verification for this pass: production build, TypeScript and 79 unit/component tests pass; all 38 browser tests pass after the color-format compatibility fix. After removing the last stale Light metadata color override, the final build and three focused Light/Dark/System browser checks also pass. Selector previews use the same 18-title synthetic household at 1440×1080. `audit/palette-final-check.log` records the focused checks.


## Reference controls and empty states (2026-10-19)

Spotlight now follows Astra’s library heading, count badges, selected status weight and underline, guide-step spacing and dismiss target, and hero sparkle icon. The fetch control matches both the original desktop rectangle (91.296875×35px at 1449.703125/708.09375) and phone rectangle (83.265625×35px at 272.734375/708.703125), verified against the final build.

Shelves’ guide progress is a sibling of its heading as in Fable, with the original font weight, unfinished-step border and text, completed-step fill, and checkmark path. Source and integrated heading/step rectangles match; the progress span retains a measured 0.015625px width difference, which is recorded rather than called identical.

Board restores Argon’s header glyphs, account initials and spacing, plan badge line height, gated Upgrade action, stage-add glyph, and empty-state text/action. Empty stages offer the real Add form with the stage preset; filtered results explain the filter without offering a misleading empty-stage action. The filtered empty box matches the original at 267.59375×99.3125px. Board’s extra global footer no longer creates an unnecessary scrollbar; Guides, Terms and Privacy remain reachable in its account menu. Other layouts and public/settings pages retain their footer.

The new browser regression covers empty versus filtered stages, the Add preset, absence of the unnecessary desktop scrollbar, and legal-link access. Its initial strict-selector failure was traced to React’s hidden streaming payload outside the mounted app; scoping assertions to .app-shell resolves that ambiguity without masking duplicate visible UI. All 39 browser tests and 79 unit/component tests pass; production build and TypeScript pass. All eight synthetic selector previews are refreshed. Details are in audit/fidelity/reference-controls.json.

Full image identity remains unproven. This pass does not remove the previously documented real-data, entitlement and agreed mobile-navigation differences or claim that selected matching rectangles establish complete fidelity.

Live verification of 1e97df7 confirms all 121 titles remain, the Premium badge now measures 21px with 15px line height, its crown and stage-add SVGs render, and all three legal links are present in the account menu. A final phone screenshot comparison found hero-button padding at 12px instead of Astra’s 10px. After correction, the trailer button matches the original rectangle at x175.546875/y402.65625, 113.953125×40px. The follow-up production build and two focused phone/boundary checks pass. Desktop selector previews are unaffected by this phone-only rule.


## Full-screen composition follow-up (2026-10-19)

Full initial desktop viewports were compared with the original Astra, Fable and Argon prototypes using matching example households. All 18 Argon card rectangles match in x, y, width and height at 1600×1000 in Dark, including cards below the fold. Real membership ordering, account controls and billing availability remain distinct from the mock prototype controls.

Spotlight’s assistant launcher now matches Astra’s geometry, colors, border and shadow: 226.890625×49px at desktop and 199.984375×44px at 390×844. Six-pixel status dots remove cumulative one-pixel tab offsets. The desktop search hint and original icon/spacing are restored, with a working slash shortcut that ignores editors, modifier chords, composition and dialogs and cleans up on layout change. Hero padding retains the original separate 420px and 760px breakpoints. Shelves’ trailer chip now uses Fable’s exact 14px filled play glyph and measures 66.1875×22px at the same source position.

A reused browser comparison tab reported a missing scrollbar gutter. Fresh final-build tabs with the original CSS match the references’ 1585px document width at a 1600px viewport. The experimental scrollbar change was reverted; global scrollbar styling is unchanged. Future comparisons should confirm viewport and document width before diagnosing horizontal drift.

The final production build, TypeScript and all 40 browser checks pass; 79 unit/component tests pass. The new keyboard regression verifies search typing, dialog protection and listener cleanup when switching layouts. All eight synthetic previews are refreshed. See audit/fidelity/full-composition.json for measured matches and explicit limits. These results do not establish literal full-image identity across every interaction and appearance state.


## Fable icons, ratings, and filtered footer (2026-10-19)

Shelves now uses the original static Fable vector glyphs for search, add, fetch, assistant, list, settings, menus, IMDb stars, calendar, and navigation chevrons. Phone metadata uses the original text star and filled trailer glyph. Poster rating badges display Loved!!, Liked, and Not for me instead of small rating icons. Their positions and dimensions match the source exactly for the Finished fixture collection at 1600×1000. Trailer-chip opacity, poster shadows, and action-button opacity match the original CSS.

The filtered view reproduced an unnecessary 49px global footer overflow. Shelves now places the real footer inside its main content, matching Fable's structure and preserving Guides, Terms, Privacy and the real copyright. The source and integrated pages both measure 1000px high at a 1000px viewport. Classic, Board, shared settings and public pages retain their existing footer handling.

Production build, TypeScript, 79 unit/component checks and all 41 browser checks pass. The added regression covers desktop rating labels, absence of the filtered footer overflow, legal-link access, and phone rating labels. CUA also verified the phone rendering at 390×844. Detailed measurements and limits are in audit/fidelity/fable-icons-and-ratings.json. These checks establish the specific corrections, not full-image identity across every interaction.


## Astra list mode and complete-state review (2026-10-19)

Whole-viewport source comparisons include Fable's first screen and lower shelves and Astra's first screen and lower shelves. The collection geometry, artwork and ratings align; real account, membership, entitlements and footer content remain explicit differences. A full-page CUA screenshot temporarily changed the source's native scrollbar gutter; reloading restored its 1585px document width before comparison. No scrollbar CSS was changed.

The state review found a substantial remaining defect: Spotlight List view rendered large bordered poster cards instead of Astra's compact rows. It now uses the original four-column desktop structure, 42×58px artwork, 83px standard row height, bottom separators, aligned metadata/genre columns, and 38px/35px tablet/phone artwork columns. Poster overlays are hidden in list mode while real details and action buttons remain available. The extra Everything button is removed from Spotlight's filtered heading because the original uses its All titles tab. Hidden-poster preferences retain usable title and metadata columns.

Upcoming rows now also match the source's release font, normal line height, availability font weight, colors and responsive spacing. At 390px the available row is 109px high and the dated row is 98px high in both implementations. Availability label width retains a recorded 1/64px difference. Fable footer links regain their original underline. Detailed evidence is in audit/fidelity/astra-list-mode.json. Build, TypeScript, 79 unit/component tests and all 42 browser tests pass.

**Gap identified at this checkpoint (addressed in the following pass):** Board's alternate Poster Wall, Stage Shelves and Compact List still use simplified renderers. The original groups Poster Wall and Compact List by stage; Stage Shelves includes a Household Spotlight feature and distinct cards. These need faithful presentation over the existing shared controller. Their functional tests currently prove usable actions and filtering, not visual fidelity. The complete three-layout objective remains open.


## Original Argon alternate views (2026-10-19)

Board now renders Argon’s actual grouped Poster Wall, Stage Shelves with Household Spotlight, and grouped Compact List. These replace the simplified alternatives identified above. Original presentation is connected to the existing controller: details, trailers, add presets, moves, ratings, pending states and failure recovery use real actions. Stage focus persists across layout switches without fetching titles again. Hidden stages and artwork/metadata preferences remain respected. Wide cards receive original title objects so presentation preferences cannot strip metadata from editing.

At 1600×1000 with matching 18-title fixtures and a 1593px document width, every Poster Wall card, every Stage Shelves card in All Stages, and every Compact List row matches source x/y/width/height exactly. Ready’s five Stage Shelves cards match as well. The wide-card footer’s fractional flex-width wrap was corrected, and long Poster Wall headings retain the original single-line truncation. A paired Light review exposed an artwork border/shadow discrepancy; the wrapper now uses the original white/15 border and shadow-lg shadow-black/40.

Four added browser tests cover grouping, feature selection, add presets, focus persistence, no additional title requests, failed move/rating recovery, all three views at phone/tablet/desktop sizes in Light/Dark, and hidden-stage/hidden-art preferences. Detailed measurements and limits are recorded in `audit/fidelity/argon-alternate-views.json`.

The alternate-view gap above is resolved. Full objective completion remains unproven: the evidence establishes these views and the prior documented comparisons, while exhaustive visual comparison across all three layouts, appearances and responsive states is still outstanding. Shared production interfaces and agreed phone navigation remain intentional differences from the mock prototypes.

Final verification for this pass: production build and TypeScript pass, 79 unit/component tests pass, and all 46 browser tests pass. After the final artwork-only adjustment, all four affected browser tests pass again. CUA confirms identical computed poster border, background, radius and shadow in the paired Light Compact List. All eight selector previews are refreshed from synthetic data.


## Argon responsive controls (2026-10-19)

Paired phone screenshots exposed an additional presentation mismatch: quick filters scrolled sideways and the fourth view choice wrapped onto another line. The source wraps filters and keeps all four view buttons in one group. The integration now uses the original button text spans, spacing, padding, font sizes, small-screen search dimensions, and 1024px control-bar breakpoint.

The view selector now matches source x/y/width/height at both 1600px and 900px. At 390px its 351.78125×70px group and all four button dimensions match. All seven filter widths and the 351×66px wrapped filter group match. Every one of the 18 tablet Compact List rows matches x/y/width/height. Before the readability correction below, phone row dimensions matched with a uniform -73.5px document offset from the retained agreed mobile navigation. See `audit/fidelity/argon-responsive-controls.json`.

A new browser regression verifies that multiple household-member filters remain visible without horizontal overflow and all four view choices stay together and operate correctly.

The paired phone screenshot also reproduced a defect in the reference itself: Compact List actions squeeze the title into a near-zero-width column. Below 640px the integrated summary now occupies a full row, with actions below. This is an explicit usability correction within the authorized layout implementation, not a claim of phone pixel identity. Desktop and tablet arrangement remain unchanged. The new regression also verifies adequate summary width and that actions sit below it.

Verification: production build and TypeScript pass. All 47 browser tests pass for the control correction; after the final phone-readability change, all five affected tests pass again. The CUA phone screenshot confirms a 317px-wide summary with actions 12px below. The new test initially matched hidden Next.js streaming markup; assertions now target the mounted .app-shell. Eight synthetic selector previews are refreshed.


## Full Shelves and Spotlight compositions (2026-10-19)

This pass reviewed full initial and lower Shelves viewports, the complete Ready collection in Dark and Light, and Spotlight desktop/phone viewports. All 17 initial Shelves cards match the reference’s x/y/width/height, as do all seven Ready cards. The remaining Shelves header discrepancy was the Assistant button’s permanent hover background. Its original surface, Add hover colors and scoped keyboard/search focus treatment are restored.

Spotlight’s grid/list selector now matches the original dimensions and Light palette, and its type selector has the source width, padding and responsive font. Full phone measurements exposed cumulative drift: metadata/genre fonts, metadata spacing and the inter-shelf gap differed. All 12 Spotlight card rectangles now match at 1600×1000, 900×1000 and 390×844. Paired phone screenshots also exposed internal differences despite those matching rectangles: caption vertical alignment, search font size, art radius, action-glyph width, trailer and rating offsets/sizes. These now use the original responsive rules. The final IMDb star is restored from 13px to the source’s 12px.

`audit/fidelity/full-shelves-and-spotlight.json` records the measured controls and complete-collection checks. Real accounts, billing availability, guide completion and additional Layout navigation remain explicit distinctions from prototype simulations; no production records were used or changed.

Final verification: production build and TypeScript pass. All 47 browser tests pass, and all 10 affected Spotlight/Shelves checks pass again after the final star-size correction. CUA verifies identical Light and Dark Assistant backgrounds and identical Light search border/outline/offset with no duplicate inner outline. All eight synthetic selector thumbnails are refreshed. The prior 79-test unit baseline remains unchanged by these presentation-only edits.

The six existing responsive capture cases also pass against the final build; phone/tablet/desktop screenshots in both appearances are refreshed for Spotlight and Shelves.


## Pixel comparison and viewport controls (2026-10-19)

The visual audit now compares actual viewport images, not just bounding boxes. Fifteen initial-screen pairs cover Astra Light and Fable/Argon Light/Dark at 1600×1000, 900×1000 and 390×844. Each pair uses the matching synthetic reference household, loaded fonts, native scrollbar dimensions, zero scroll position and no hover. Prototype invite notifications must disappear before capture. An earlier keyboard-End capture was invalid because smooth scrolling continued during screenshots; those images are excluded from the committed evidence.

Image differences exposed several small defects despite previously matching card rectangles. The viewport inherited Dark and partially reset custom scrollbar CSS left Astra/Fable with an empty dark rail. Account Light/Dark/System now controls the document color scheme through shell-scoped CSS, and native-scrollbar layouts no longer receive the global custom scrollbar rules. Selectors cease to apply on public pages; browser coverage verifies live System changes, explicit overrides, reload and leaving the app shell.

Argon restores the original complete monospace stack, shrinking calendar/rating glyphs, inline rating labels and added-by text, twenty-pixel desktop reorder controls and move-control spacing. Its previously missing page footer now uses the original composition with the real copyright holder, legal/settings routes and billing-gated plan link. Phone footer padding keeps links above the agreed bottom navigation. Shelves phone branding no longer reserves space for a hidden wordmark; search uses the source font size and metadata uses the source inline spacing.

The comparison also exposes a reference defect: Fable's phone `.shelves { display:none }` loses to its inline `display:flex`, leaving seventeen desktop cards below the seven phone rows. The integrated phone view correctly shows the selected status once, as specified. Phone metadata measurements therefore target `article.lrow`, not the erroneous desktop cards. This deliberately different scroll height affects the native scrollbar thumb; it is not evidence of title loss.

Artifacts: `audit/fidelity/viewport-images.json` records viewport/card measurements, unmasked image differences and their limits; `audit/viewport-comparison/` contains paired PNGs and difference images (not included in the public repository, since the reference captures show studio artwork). The comparison scripts are `audit/capture-reference-images.cjs` and `audit/compare-reference-images.py`. A threshold of sixteen levels in any RGB channel marks pixels for inspection; these fractions are not a visual-completion score. Added Layout navigation, real account/billing/guide state, actual copyright, agreed phone navigation and prototype-only controls remain unmasked and explicit.

This initial-screen image audit does not establish complete pixel identity. Lower-page compositions and remaining interaction details still need the same image-level comparison. Argon also uses a newer Lucide glyph set in its prototype; matching icon dimensions alone does not prove matching paths. Those remain direct fidelity work, not permission to replace real application behavior with simulated controls.

Final verification for this pass: production build and TypeScript pass. All 47 browser tests pass; after the last tablet-footer correction all 24 affected Board/responsive checks pass again. All eight selector previews and responsive screenshots use the same nonprivate fixtures. Every Spotlight card matches x/y/width/height at all three widths; every Shelves card matches at desktop/tablet and all seven selected-status phone rows match in both colors. All eighteen Argon cards match at 1600px and 900px in both colors. Argon's complete document height matches at those widths; the restored desktop footer matches x0/y2371.15625/width1593/height65. Its real copyright and billing-dependent link content remain explicit differences.

The tablet check additionally found that the card footer wrapping rules had been scoped only to Stage Shelves. Applying the source's wrapping footer to all Board cards removes a 24.5px excess from each 900px card without changing their real controls.

To repeat the audit, serve the original Astra at loopback3201, Argon at3202, Fable Dark at3204 and its Light wrapper at3205, and the seeded integrated fixture app at3199. Run `node docs/audit/capture-reference-images.cjs`, then `python3 docs/audit/compare-reference-images.py` (Pillow required). The scripts only authenticate the `*-vincent@example.test` fixture accounts; production is never a target. The optional `IMAGE_AUDIT_RESUME=1` is only valid within the same build/reference run.


## Review checkpoint and stop (2026-10-19)

Vincent requested an end to open-ended pixel refinement and a review log. The final checkpoint snapshots the changed Argon Lucide paths locally, with license notices, and preserves other layouts' original icons. Production build, typecheck, 79 unit tests and all 47 browser tests pass. The additional card capture completed, but exhaustive manual inspection is deferred. Remaining nonblocking differences and intentional departures are recorded in [visual review handoff](visual-review-handoff.md). Refinement is stopped pending Vincent's feedback; this supersedes earlier statements proposing further exhaustive image review.

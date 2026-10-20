# Four layouts — implementation and verification

Vincent approved the recommended audit grouping on 2026-10-19. This work targets the actual Watch List application, not the prototype repositories.

## Product behavior

Classic remains the default. Spotlight follows Astra (#1/left), Shelves follows Fable (#2/middle), and Board follows Argon (#3/right). All share the same list, actions, server-derived season rules and household configuration. Account preferences are additive user columns, initialized server-side and saved by authenticated GET/PATCH `/api/me/appearance`. Layout selection is available independently of billing entitlements.

`WatchlistStore` owns loading, mutation recovery, stale-response protection, metadata enrichment and broken-poster repair. `useWatchlist` owns filters, pending dialogs, notices and card presentation state outside the selected renderer. Widgets consume the same snapshot. The assistant remains mounted in the application layout. Switching renderers saves preferences without reading `/api/titles` or mounting card enrichment effects.

Classic retains its columns, card expansion and dragging. Spotlight offers a first-in-order Ready pick when unfiltered and large poster grids. Shelves offers horizontal rows and full status collections. Board uses a separate Argon renderer with recessed stage panels, poster-and-details cards, visible plot/notes/provider information, household rating rows and direct card controls, with one stage visible on smaller screens. Stage add buttons preselect the destination in the shared add form. All expose move/reorder, edit/notes, rating, season controls, readiness overrides, trailers and deletion through shared controls/details.

Household theme history remains unchanged. Personal Light/Dark replaces palette colors while retaining household typography, density, radius, column settings and poster preferences. Signed-in styles are scoped to `.app-shell` and do not write document-level theme overrides.

## Verification environment

All fixture work uses `/tmp/watch-list-implementation`, `http://127.0.0.1:3199` and disposable Postgres `watch_list_audit` on loopback port 55439. No production `.env` file is copied or loaded. Provider keys are absent, browser traffic outside loopback is blocked, and trailer frames are fulfilled by local fixtures. No real payment, invitation email or AI request is made.

- **53 unit/component tests in 11 files passed**, covering the shared controller, failures/concurrency, ordering, dialogs, preferences, account security, poster destinations, season mutations, billing ordering and grant idempotency. [Log](audit/unit-tests.log).
- **25 Chromium browser tests passed** against real fixture accounts and the local production server. Every renderer exercises add/edit/notes/move/rate/reorder/delete/trailers, season controls, readiness and failed requests. Layout switches retain search, assistant drafts and pending saves without extra list/enrichment requests. Tests cover widgets, empty collections, household customization/hidden statuses/poster preferences, failed assistant streams, missing artwork, desktop dragging, touch and keyboard controls. [Log](audit/browser-tests.log), [machine-readable results](audit/browser-results.json).
- **19 real HTTP/Postgres checks passed**, including preference isolation, second-session persistence, verification token scoping/one-use, invitations, title/season behavior, customization history and household isolation. [Results](audit/integration-regression-results.json).
- **Four legacy-schema migration assertions passed**: Classic + household defaults, unchanged membership, no implicit email verification, and idempotent initialization preserving saved preferences. [Results](audit/migration-results.json).
- **Free, Plus and Premium layout access passed** with existing assistant entitlement boundaries intact, using fake Stripe configuration and no provider calls. [Results](audit/plan-gate-results.json).
- A fresh **production build and TypeScript check passed**. The actual repository completed a clean locked dependency install; **npm audit reports zero known vulnerabilities**. [Build](audit/build-after.log), [types](audit/typecheck-after.log), [install](audit/install-after.log), [dependency audit](audit/dependency-audit-after.json).
- **Container build and runtime smoke checks passed** against the disposable Postgres database, including health/login and nonroot uid 1000. [Build](audit/container-build.log), [runtime](audit/container-results.json).
- All four layouts were captured at **390, 768 and 1440 pixels in Light and Dark** and checked for horizontal overflow and usable controls. Representative desktop, tablet, phone and selector images were visually reviewed. [Screenshots](audit/screenshots). The eight shipped selector JPEGs are captures of the integrated renderers using the same 18 synthetic titles and generated example posters; no private household screenshot is shipped.

## Release and limits

The approved source changes and verification are complete. The existing GitHub → Vercel production pipeline is the release path. Classic + household style remains the default, with Classic available as a per-account fallback. [Release notes and rollback](audit/release-notes.md).

The 17 selected findings are marked Verified with scoped evidence in [the audit log](audit-findings.md). The six approved backlog findings remain WL-A13, A14, A15, A18, A21 and A23; their consequences are unchanged. Verification used Chromium and synthetic data. It does not claim exhaustive browser/assistive-technology certification or live Gmail, Google, Stripe, TMDB/OMDb or AI-provider validation. Provider boundaries use mocks or disabled-service checks; no production household mutation, payment or invitation was used as a test.

## Argon visual correction — 2026-10-19

Vincent identified that the original Board presentation reused Classic with minor density changes. Functional tests passed, but that was insufficient visual fidelity to Argon (#3/right). Replaced the density flag with a separate `ArgonBoard` presentation and retained shared controller/actions. Classic no longer carries Board branches. Added a browser regression for visible notes/direct actions and stage-specific add behavior; all 25 browser tests pass, including both drag flows and mobile/light/dark checks. Refreshed the two Board preview JPEGs and the selector screenshots. [Correction and visual evidence](argon-board-correction.md).

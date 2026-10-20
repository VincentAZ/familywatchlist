# Whole-application audit and four-layout decision log

Audit date: **2026-10-19**
Application: `/home/vincent/Repos/watch-list`
Audited commit: `ab5318364484bda797454e144721522683004c2b`
Phase: **Approved implementation complete; 17 selected findings verified, six backlogged.**
Application behavior changed: **Yes, in the working tree.** The approved fixes, additive account preferences, shared watchlist controller and four renderers are implemented. Isolated release verification passes; no production household tests have been run.

## Decision gate

The approved plan requires the complete findings log to be reviewed with Vincent before implementation. Discovery does not authorize remediation. Vincent selected the recommended grouping on 2026-10-19: 17 work items were **Selected** (now **Verified**), and six remain **Backlog**. Discovery alone did not authorize remediation; this explicit selection does. A finding can move through Selected → Fixed → Verified only when work and recorded verification support that change.

Recommended selection:

- **Fix now, shared behavior and layout prerequisites:** WL-A04–WL-A10, WL-A16, WL-A20, WL-A22.
- **Fix now, security/billing/deployment release work:** WL-A01–WL-A03, WL-A11–WL-A12, WL-A17, WL-A19. Billing findings apply when the respective billing/metering features are enabled.
- **Backlog with the stated consequences:** WL-A13–WL-A15, WL-A18, WL-A21, WL-A23. Targeted transaction support needed by an explicitly selected fix is a dependency, not permission for a repository-wide rewrite.

That is **17 approved fixes/work items and 6 approved backlog items**. Vincent approved this grouping. Deferred consequences remain recorded below. Widget egress (WL-A14) and metering durability (WL-A13) deserve reconsideration before expanding beyond a trusted household or growing paid usage.

Effort sizes are rough engineering scope, not delivery promises: S = hours to about one day; M = roughly one to three days; L = several days or cross-cutting work. Items overlap; do not add the estimates mechanically.

## Original audit evidence and limits

The following records the pre-implementation snapshot. Current regression evidence appears in each resolution and in [the completed implementation record](four-layout-implementation.md).

- Inspected application routes, repository/schema, authentication, title/season/enrichment flows, billing/credits, assistant tools/streaming, customization/widgets, shared UI/navigation, public/auth/legal pages, configuration and deployment documentation. Prototypes were treated only as visual references.
- Used a **tracked-source-only isolated snapshot** under `/tmp/watch-list-audit-20261019`. No production env file was copied or loaded. The initial build reused installed dependencies through a symlink. A subsequent independent tracked-source snapshot completed a **clean npm ci, production build and typecheck**, with logs in [the integration baseline](audit/integration-baseline.md).
- **Fresh production build passed** with an inert `postgresql://audit:audit@127.0.0.1:1/audit` URL, local AUTH_URL and audit-only AUTH_SECRET. Subsequent **npm run typecheck passed**. No working-tree source edits were required.
- **12 isolated probes reproduced existing defects.** [Reproduction script](audit/reproduce.cjs) and [results](audit/results.json) execute actual TypeScript modules or AST-extracted production functions with mocked I/O. They do not substitute for browser, real-Postgres or live-provider tests. These probes assert current bugs; they must be converted to desired-behavior regression tests after remediation.
- [Dependency audit output](audit/dependency-audit.json) is the public npm registry response for the lockfile. The initial sandbox DNS attempt failed; the authorized registry retry completed. This records the audit baseline. The implementation upgrades and the subsequent zero-advisory result are recorded in [the updated dependency audit](audit/dependency-audit-after.json).
- No production household mutation/deletion, payment, invitation email, AI request, real webhook or private-network request was performed. Subsequent HTTP/database writes and deletions used synthetic fixtures only. Production credential values were not emitted into this log.
- **16 sequential HTTP/Postgres baseline checks passed** using three fixture accounts in two households, a dedicated disposable database and an isolated production server. [Setup, scope and results](audit/integration-baseline.md) cover household isolation, real CRUD, season advancement/ratings/readiness, customization history and disabled billing. No signed-in browser regression run was completed. Keyboard behavior, mobile touch, visual contrast, concurrent transactions and third-party integrations remain release checks. This is a broad code audit with targeted reproduction and an API/database baseline, not proof that every path is bug-free.

## Original audit coverage map

| Area | Inspected | Result / remaining verification |
|---|---|---|
| CRUD, filtering, ordering, ratings | Board, cards/forms, title routes, validation, repository | WL-A05/A06/A08/A10; failed network and index errors reproduced |
| Seasons/readiness/automatic movement | seasons helpers, season routes, list reconciliation, assistant | WL-A04/A09/A15; tool/API defect reproduced; sequential real-DB season baseline passed; concurrency untested |
| Metadata/posters/providers | OMDb/TMDB adapters, enrichment engine and routes, poster/card | WL-A03/A09; server destination issue reproduced with mock fetch |
| Shared state and lifecycle | Board, widgets, customization provider, nav, assistant drawer | WL-A09/A10/A20; no persistent controller currently exists |
| Accounts/isolation/security | Auth, session, registration, member/invite/admin/export routes | WL-A01/A02/A03/A14/A19/A23; fixture HTTP household isolation passed; no production penetration test |
| Billing and assistant | Checkout/confirm/webhook/entitlements, credits, tool execution, SSE | WL-A04/A11/A12/A13/A18; selected ordering failures reproduced |
| UX/accessibility | Loading/errors, modal/trailer, responsive classes, menus, forms, theme | WL-A05/A06/A07/A18/A20; visual/assistive-technology review still required |
| Operations | Schema bootstrap, dependencies, Docker, README, scripts | WL-A15/A16/A17/A19/A21/A22; clean npm ci/build/typecheck pass; disposable Postgres startup passed |

Controls worth preserving: title and household operations generally resolve the signed-in user and scope repository queries to that household; SQL parameters are bound; ordinary title/season inputs use schemas; Stripe webhook signatures are checked against raw bodies; checkout confirmation checks ownership/payment state; widgets omit same-origin permission; the session helper reads current database membership. These inspected controls do not negate the specific findings below.

## Findings index

| ID | Area / issue | Severity | Classification | Recommendation | Decision |
|---|---|---|---|---|---|
| [WL-A01](#wl-a01) | Unverified email can confer household access and conditional admin access | High | confirmed bug | Fix now | Verified |
| [WL-A02](#wl-a02) | A session cookie file is tracked in Git | High | architectural risk | Fix now | Verified |
| [WL-A03](#wl-a03) | Poster verification accepts private-network destinations | High | confirmed bug | Fix now | Verified |
| [WL-A04](#wl-a04) | Assistant title updates bypass season-aware behavior | High | confirmed bug | Fix now | Verified |
| [WL-A05](#wl-a05) | Rating prompt reports completion after HTTP failure | Medium | confirmed bug | Fix now | Verified |
| [WL-A06](#wl-a06) | Rejected mutations lack consistent rollback or truthful completion | Medium | confirmed bug | Fix now | Verified |
| [WL-A07](#wl-a07) | Shared modal lacks dialog and focus behavior | Medium | confirmed bug | Fix now | Verified |
| [WL-A08](#wl-a08) | Filtered visual indices are interpreted as full-list indices | Medium | confirmed bug | Fix now | Verified |
| [WL-A09](#wl-a09) | Cards and widgets own fetches outside the list state | High | architectural risk | Fix now | Verified |
| [WL-A10](#wl-a10) | Older list responses can overwrite newer state | Medium | confirmed bug | Fix now | Verified |
| [WL-A11](#wl-a11) | Out-of-order subscription snapshots can restore stale entitlement | High | confirmed bug | Fix now | Verified |
| [WL-A12](#wl-a12) | Bootstrap and first invoice can grant the same monthly allowance twice | High | confirmed bug | Fix now | Verified |
| [WL-A13](#wl-a13) | Credit ledger and cached balance updates can diverge | Medium | architectural risk | Backlog with explicit metering risk | Backlog |
| [WL-A14](#wl-a14) | Widget sandbox does not restrict outbound communication | Medium | architectural risk | Backlog only with documented trust assumption | Backlog |
| [WL-A15](#wl-a15) | Multi-step household and customization writes lack transactional protection | Medium | architectural risk | Backlog except narrowly required dependencies | Backlog |
| [WL-A16](#wl-a16) | A transient schema-initialization failure is cached for the process lifetime | Medium | confirmed bug | Fix now | Verified |
| [WL-A17](#wl-a17) | Container deployment and backup documentation still assume SQLite | High | confirmed bug | Fix now | Verified |
| [WL-A18](#wl-a18) | Long assistant conversations exceed the API message limit | Medium | confirmed bug | Backlog | Backlog |
| [WL-A19](#wl-a19) | Locked dependencies match current security advisories | High (registry includes Critical) | architectural risk | Fix now | Verified |
| [WL-A20](#wl-a20) | Current theme scope and hardcoded colors cannot safely supply personal Light/Dark | Medium | architectural risk | Fix now | Verified |
| [WL-A21](#wl-a21) | Stale generated Next types obscure the source baseline | Low | improvement | Backlog | Backlog |
| [WL-A22](#wl-a22) | No project regression harness covers the behavioral surface | Medium | improvement | Fix now | Verified |
| [WL-A23](#wl-a23) | Abuse controls depend on deployment topology; invitations lack a send quota | Medium | architectural risk | Backlog with deployment constraint | Backlog |

<a id="wl-a01"></a>
## WL-A01 — Unverified email can confer household access and conditional admin access

- **Area:** Accounts, invitations, authorization.
- **Severity / classification:** High; **confirmed bug**.
- **User impact:** Someone who knows an invited email can register it first and access that household. Admin escalation additionally requires an allowlisted address that is not already registered. Existing-account takeover was not demonstrated; deployed configuration and account occupancy were not inspected.
- **Evidence:** `app/api/register/route.ts:6`, `lib/repo.ts:432`, `auth.ts:38`, `lib/session.ts:20`. Registration accepts a claimed email and immediately consumes its pending invitation. Credentials authentication does not require email verification. `ADMIN_EMAILS` grants administrator rights based on that same email. OAuth also reuses an existing credentials account by email.
- **Reproduction / certainty:** Probe WL-A01 runs the actual registration route/repository with a fake invitation and mocked database. Signup returns 200 and joins the invited household without email proof. A separate mocked credentials session matching ADMIN_EMAILS receives isAdmin=true. No actual account or invitation was created.
- **Proposed remedy:** Require verified email or an authenticated, expiring invitation proof before joining; protect privileged account enrollment separately. Define safe credentials/OAuth linking so a preclaimed password cannot persist as an unnoticed alternate login.
- **Estimated effort:** L (several days including account-flow tests).
- **Dependencies:** Email proof/account-linking design; fixture accounts. No production account migration without review.
- **Four-layout relevance:** Independent of layout rendering, but affects every signed-in layout.
- **Recommendation:** Fix now — before wider access.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** Four layouts would inherit the same access weakness.
- **Resolution verification:** Registration now creates a private household. Email verification uses hashed, expiring, account-scoped, one-use tokens; invite listing/acceptance and email-allowlisted administration require proof. Google requires provider-verified email and refuses silent linking to an unverified password account. Existing membership and explicit database admin grants are preserved. Verified by `tests/accounts.test.ts`, `tests/session.test.ts`, the verification/invitation checks in [HTTP/Postgres regression results](audit/integration-regression-results.json), and [legacy migration results](audit/migration-results.json). No actual mail or Google login was exercised.

<a id="wl-a02"></a>
## WL-A02 — A session cookie file is tracked in Git

- **Area:** Credential hygiene.
- **Severity / classification:** High; **architectural risk**.
- **User impact:** A valid committed session token could let a repository reader act as its account. Even an expired token establishes unsafe artifact handling.
- **Evidence:** `git ls-files` includes `jar.txt`; its cookie names include nonempty authjs.session-token, authjs.csrf-token and authjs.callback-url. Values were not printed, decoded, used, or copied into this report. `body.json` is a title fixture, not a password file.
- **Reproduction / certainty:** Static tracked-file inspection only. Session validity, token expiry, repository visibility and historical exposure were not tested.
- **Proposed remedy:** Remove the tracked jar and ignore cookie files; inspect exposure/expiry privately. Revoke affected sessions if needed. Treat history rewriting and broader credential rotation as separate explicit operational decisions.
- **Estimated effort:** S for repository cleanup; exposure review may add work.
- **Dependencies:** Access to deployment/session ownership only if revocation is selected.
- **Four-layout relevance:** No renderer dependency; public GitHub release concern.
- **Recommendation:** Fix now — before sharing the repository.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** Credential material remains in tracked content and potentially history.
- **Resolution verification:** Removed `jar.txt` from current source; ignored cookie/session files and excluded them from container/deployment inputs. The stored browser-cookie expiry was 2026-08-18T00:33:06Z, before this audit. Verified the working-tree deletion and ignore rules without emitting or using token values. History was not rewritten; historical artifact exposure remains recorded. No active session was demonstrated or revoked.

<a id="wl-a03"></a>
## WL-A03 — Poster verification accepts private-network destinations

- **Area:** Enrichment, server-side requests.
- **Severity / classification:** High; **confirmed bug**.
- **User impact:** An authenticated member who can save a poster URL can direct the application server to internal endpoints when poster checking runs. Response content is not returned to the member; this establishes a request primitive, not demonstrated data extraction.
- **Evidence:** `lib/validation.ts:11` permits arbitrary URL hosts; `lib/enrich.ts:74` performs HEAD and sometimes GET with redirects followed. Both per-title and bulk enrichment reach poster verification. Metadata integration must be enabled for the exposed enrichment routes.
- **Reproduction / certainty:** Probe WL-A03 confirms the real schema accepts a loopback poster URL and urlAlive forwards it to mocked fetch with redirect=follow. No request to any private address was actually made.
- **Proposed remedy:** Restrict server-side poster verification to approved image origins, or implement scheme/DNS/private-address/redirect checks. Custom image URLs can remain browser-rendered without automatic server probing.
- **Estimated effort:** M.
- **Dependencies:** Approved poster-origin policy; tests for redirects and private/reserved destinations.
- **Four-layout relevance:** Move repair into the controller without carrying this unrestricted server-fetch behavior forward.
- **Recommendation:** Fix now — before wider access.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** Additional layouts expose the same enrichment action.
- **Resolution verification:** `lib/poster-health.ts` only probes approved HTTPS artwork CDNs and revalidates every redirect. Custom URLs are retained without server probing; transient errors do not erase artwork. `tests/poster-health.test.ts` verifies rejected destinations/redirects, bounded GET fallback and outage handling with mocked requests. No private-network destination was contacted.

<a id="wl-a04"></a>
## WL-A04 — Assistant title updates bypass season-aware behavior

- **Area:** Assistant, series status and ratings.
- **Severity / classification:** High; **confirmed bug**.
- **User impact:** The assistant can announce a move that later reverses. Series ratings can be written to the title rather than the seasons used for display.
- **Evidence:** `app/api/chat/route.ts:390` directly calls updateTitle; `app/api/titles/[id]/route.ts:36` applies applyShowStatusToFrontier and syncSeasonStatuses. Card ratings for episodic titles derive from season rows. The assistant's notes update also bypasses the normal 4,000-character validation.
- **Reproduction / certainty:** Probe WL-A04 executes the actual assistant tool and normal PATCH against the same mocked series. Assistant movement sets the show to Watching while S1 stays Ready; normal PATCH changes S1 to Watching. deriveShowStatus returns Ready after the assistant move. Subsequent default reconciliation would restore that season-derived placement.
- **Proposed remedy:** Put validated title/season mutation rules in a shared server service used by HTTP and assistant tools; return changed seasons and authoritative state consistently. Preserve frontier advancement, notices, per-season ratings and readiness overrides.
- **Estimated effort:** M–L.
- **Dependencies:** Season fixture cases and API/tool parity tests; no schema rewrite required.
- **Four-layout relevance:** Required for identical real actions in all layouts.
- **Recommendation:** Fix now — shared behavior baseline.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** The four renderers would faithfully display inconsistent underlying operations.
- **Resolution verification:** HTTP and assistant updates call `lib/title-mutations.ts` for validated frontier/season updates and ratings. `tests/title-mutations.test.ts` verifies advancement, stopping, per-season ratings, movie ratings, input validation and household access. The [19 HTTP/Postgres checks](audit/integration-regression-results.json) verify authoritative season behavior; browser fixtures verify assistant-action refresh even after a later stream failure. Live AI output was not tested.

<a id="wl-a05"></a>
## WL-A05 — Rating prompt reports completion after HTTP failure

- **Area:** Ratings and error recovery.
- **Severity / classification:** Medium; **confirmed bug**.
- **User impact:** The prompt closes or refreshes as if a rating saved when it did not.
- **Evidence:** `components/RatePrompt.tsx:19` awaits fetch and calls onRated without checking response.ok. `components/Board.tsx:345` silently ignores failed HTTP ratings.
- **Reproduction / certainty:** Probe WL-A05 extracts the unmodified production rate function and returns HTTP 500 from mocked fetch; onRated still runs once. No browser interaction or persistent rating mutation was performed.
- **Proposed remedy:** Check HTTP success, retain the prompt/value on failure, show an actionable error and prevent duplicate submissions.
- **Estimated effort:** S.
- **Dependencies:** Shared pending/error conventions.
- **Four-layout relevance:** Shared rating prompt is reused in every renderer.
- **Recommendation:** Fix now — shared behavior baseline.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** Users may lose ratings without feedback.
- **Resolution verification:** RatePrompt retains the value/dialog and displays an error on HTTP or network failure, then permits retry. `tests/dialogs.test.tsx` verifies both failure modes and successful retry; all four browser action flows verify persisted ratings. [Unit](audit/unit-tests.log) and [browser](audit/browser-tests.log) logs pass.

<a id="wl-a06"></a>
## WL-A06 — Rejected mutations lack consistent rollback or truthful completion

- **Area:** CRUD, movement, failed requests.
- **Severity / classification:** Medium; **confirmed bug**.
- **User impact:** A failed request can leave the displayed list different from the database or close a form without completing its action.
- **Evidence:** `components/Board.tsx:358` removes optimistically and has no rejected-fetch catch. moveTo has the same rejection gap. `components/TitleDialog.tsx:191` calls onDeleted after DELETE without checking HTTP success; its save path has finally but no network-error catch. Other mutation paths handle HTTP errors inconsistently.
- **Reproduction / certainty:** Probe WL-A06 executes the actual remove function with a rejected network promise: the title remains absent from client state and no recovery load runs. Dialog deletion and other paths were inspected statically.
- **Proposed remedy:** Centralize mutation status, error messages and recovery. Roll back only the affected operation or reconcile safely without overwriting newer edits; retain form drafts and retry controls.
- **Estimated effort:** M.
- **Dependencies:** WL-A10 response ordering; focused failure tests.
- **Four-layout relevance:** Controller extraction is the right place for consistent recovery.
- **Recommendation:** Fix now — shared behavior baseline.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** Four layouts would inherit confusing failure states.
- **Resolution verification:** The shared store owns pending operations and targeted rollback; forms only finish after successful responses and retain drafts on failure. `tests/watchlist-store.test.ts` verifies rejected deletion/movement without overwriting another edit. `tests/layouts.test.tsx` and browser tests verify failed saves, retry and failed deletion in all four renderers. [Verification logs](four-layout-implementation.md#verification-environment).

<a id="wl-a07"></a>
## WL-A07 — Shared modal lacks dialog and focus behavior

- **Area:** Accessibility, dialogs, trailers.
- **Severity / classification:** Medium; **confirmed bug**.
- **User impact:** Keyboard focus can leave an open overlay; assistive technology is not told that it is a modal. Independent scroll locks can conflict when overlays overlap.
- **Evidence:** `components/ui.tsx:5` supplies an overlay and Escape listener, but no dialog role, aria-modal, accessible title association, focus trap, initial focus or focus restoration. Trailer overlays manage body scrolling separately.
- **Reproduction / certainty:** Static component inspection. Browser keyboard/screen-reader verification remains to be performed after remediation.
- **Proposed remedy:** Use one accessible dialog primitive with naming, background isolation, focus containment/restoration and coordinated scroll locking. Apply it to selector, existing forms and trailer/details overlays.
- **Estimated effort:** M.
- **Dependencies:** Keyboard and nested-overlay tests.
- **Four-layout relevance:** Explicit selector acceptance requirement and shared interface reuse.
- **Recommendation:** Fix now — shared dialogs and selector.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** The new selector and reused dialogs would remain inaccessible.
- **Resolution verification:** Shared Modal uses a named native modal dialog, focus containment, Escape dismissal and opener restoration. `tests/dialogs.test.tsx` and browser keyboard/touch tests pass. The final selector screenshot/test verifies its heading is visible on a short desktop viewport; safe centering prevents tall-dialog clipping. This is focused keyboard/browser evidence, not full assistive-technology certification.

<a id="wl-a08"></a>
## WL-A08 — Filtered visual indices are interpreted as full-list indices

- **Area:** Ordering, filtered move controls and dragging.
- **Severity / classification:** Medium; **confirmed bug**.
- **User impact:** Reordering search results can do nothing or position a title against the wrong neighbors.
- **Evidence:** `components/Board.tsx:186` calculates positions against all titles in a status. Rendered handlers at lines 556–559 pass indices from the filtered items.
- **Reproduction / certainty:** Probe WL-A08 supplies full order A,B,C,D and visible order A,C,D. Moving C down passes index 3; moveTo interprets that as C's unchanged full-list position and issues no request.
- **Proposed remedy:** Express requested movement using title IDs/visible neighbor IDs, then calculate sortOrder in the complete status group. Specify hidden-neighbor placement and test same-column/cross-column edges.
- **Estimated effort:** M.
- **Dependencies:** Shared ordering helpers, no new sort schema needed.
- **Four-layout relevance:** Explicit move/reorder in every layout; desktop dragging in Classic and Board.
- **Recommendation:** Fix now — ordering baseline.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** Ordering comparisons between layouts would be misleading.
- **Resolution verification:** `lib/watchlist-order.ts` resolves title-ID anchors against complete status groups. Store tests cover hidden intermediate titles, cross-column placement and vanished anchors; real browser dragging passes for Classic and Board with filtered full-list order assertions. Explicit reorder controls pass in all four action flows.

<a id="wl-a09"></a>
## WL-A09 — Cards and widgets own fetches outside the list state

- **Area:** State ownership, metadata, widget consistency.
- **Severity / classification:** High; **architectural risk**.
- **User impact:** Swapping layouts can repeat requests and reset transient card state. Widgets and missing-metadata counts can disagree with locally enriched cards. Duplicate list loads can repeat reconciliation work.
- **Evidence:** `components/TitleCard.tsx:224` enriches on mount/dependency changes and stores the result locally. Poster repair is once per card mount, not per title operation. `components/WidgetsStrip.tsx:23` loads titles separately. `app/api/titles/route.ts` GET can refresh season metadata, heal legacy rows and reconcile placement.
- **Reproduction / certainty:** Static lifecycle/data-flow inspection. Server timestamps suppress some work, but card remounts still trigger requests in eligible cases. Duplicate upstream charges or a production request flood were not demonstrated.
- **Proposed remedy:** One mounted controller owns the title snapshot and deduplicated enrichment/repair operations; renderers and widgets consume that snapshot. Keep existing refresh events but coalesce them. Layout selection must not invoke load or reconciliation.
- **Estimated effort:** L.
- **Dependencies:** WL-A06/WL-A08/WL-A10; controller persistence and request-count tests.
- **Four-layout relevance:** The central architecture requirement of this release.
- **Recommendation:** Fix now — prerequisite for renderer switching.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** Reliable layout switching cannot meet the approved acceptance criteria.
- **Resolution verification:** `WatchlistStore` owns deduplicated metadata and broken-poster repair; cards render data/callbacks and widgets receive the same snapshot. Store tests verify remount deduplication and stale enrichment rejection. Browser request counts verify no layout-induced list/enrichment reads, including pending saves; widget and poster fixtures pass in all renderers.

<a id="wl-a10"></a>
## WL-A10 — Older list responses can overwrite newer state

- **Area:** Concurrency and stale responses.
- **Severity / classification:** Medium; **confirmed bug**.
- **User impact:** A successful edit may appear to reverse until the next refresh; simultaneous operations can show inconsistent counts or state.
- **Evidence:** `components/Board.tsx:150` unconditionally installs every completed GET response. Refresh events, mutation recovery and fetch batches can overlap. Customization refresh also lacks response sequencing.
- **Reproduction / certainty:** Probe WL-A10 resolves a later request with new data, then an earlier request with old data; the final title snapshot is old. This is a deterministic mocked response-order test.
- **Proposed remedy:** Track request generations and per-operation versions; abort/ignore obsolete reads and reconcile reads against in-flight mutations. Coalesce refreshes without discarding a necessary final refresh.
- **Estimated effort:** M.
- **Dependencies:** Controller request ownership, tests for stale GET after a successful PATCH.
- **Four-layout relevance:** Switching must preserve pending work and current state.
- **Recommendation:** Fix now — shared behavior baseline.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** More renderers would not resolve the existing race.
- **Resolution verification:** Revision checks reject stale reads and queue/coalesce refreshes around pending mutations. Store tests deliberately finish older reads after newer writes and confirm newer state survives. Browser tests switch renderers while an actual fixture save is pending and verify it completes once.

<a id="wl-a11"></a>
## WL-A11 — Out-of-order subscription snapshots can restore stale entitlement

- **Area:** Billing and entitlements.
- **Severity / classification:** High; **confirmed bug**.
- **User impact:** A delayed event can restore a canceled plan or overwrite a newer subscription state.
- **Evidence:** `app/api/billing/webhook/route.ts:108` passes subscription event snapshots directly to `lib/billing.ts:163`. The non-entitled branch guards against a different stored subscription, but active snapshots have no freshness check.
- **Reproduction / certainty:** Probe WL-A11 applies canceled, then an older active snapshot of the same mocked subscription. The user plan changes Free → Premium. No webhook was sent and no Stripe request was made.
- **Proposed remedy:** Resolve authoritative subscription/customer state before writing entitlements, with appropriate ordering/idempotency guards and protection against replaced subscriptions. Test reordered, repeated and concurrent deliveries.
- **Estimated effort:** M.
- **Dependencies:** Mocked webhook fixtures, Stripe test-mode validation before paid release.
- **Four-layout relevance:** Layout selection must remain available on every plan without changing existing gates.
- **Recommendation:** Fix now — before release with billing enabled.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** Billing consistency remains a release risk even if the new UI works.
- **Resolution verification:** Subscription handlers serialize per account and retrieve current Stripe state under the user-row lock before deciding entitlement. `tests/billing.test.ts` verifies delayed active events after cancellation, replacement ordering, old-subscription cancellation and missing entitlement periods. Stripe is mocked; no live subscription or webhook was changed.

<a id="wl-a12"></a>
## WL-A12 — Bootstrap and first invoice can grant the same monthly allowance twice

- **Area:** AI credit accounting.
- **Severity / classification:** High; **confirmed bug**.
- **User impact:** A new subscriber can receive twice the included credits depending on webhook/bootstrap order, increasing AI cost and making balances inconsistent.
- **Evidence:** `lib/credits.ts:332` bootstraps using sourceRef init-subscription-period; `lib/credits.ts:259` grants monthly credits using invoice ID. Unique source_ref therefore does not deduplicate the two paths for one period.
- **Reproduction / certainty:** Probe WL-A12 calls ensureUserMetered before grantMonthlyCredits for the same mocked subscription period: two 100-credit grants are created for a configured allowance of 100. All Stripe and database operations are mocks.
- **Proposed remedy:** Use a common subscription-period identity for included allowances, distinguish migration from a new paid cycle, and prevent bootstrap/invoice races transactionally.
- **Estimated effort:** M.
- **Dependencies:** Credit grant uniqueness/migration design and both event-order tests.
- **Four-layout relevance:** Independent accounting defect; do not bury its fix in renderer work.
- **Recommendation:** Fix now — before release with metering enabled.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** Metered deployment retains incorrect allowances.
- **Resolution verification:** Bootstrap and invoice grants share a subscription-period unique idempotency key; existing legacy-period grants prevent another allowance. `tests/credits.test.ts` verifies both arrival orders, concurrent calls and legacy grant handling. The separate ledger/cache crash-consistency risk WL-A13 remains Backlog; live Stripe grants were not made.

<a id="wl-a13"></a>
## WL-A13 — Credit ledger and cached balance updates can diverge

- **Area:** Accounting durability and concurrency.
- **Severity / classification:** Medium; **architectural risk**.
- **User impact:** A failure between writes or concurrent balance sync can temporarily misstate available credits. With no subsequent requests, repairs may not run.
- **Evidence:** `lib/credits.ts:367` inserts usage then adjusts balance in separate operations. `syncCreditBalance:310` reads remote balance and local usage before replacing the cached balance. sweepAiBilling is opportunistic, process-throttled and stops retrying usage after ten attempts.
- **Reproduction / certainty:** Static failure/race inspection; no crash injection or real-database concurrency test. Small parallel-chat overruns and meter-event dedup-window limits are already documented tradeoffs, not newly claimed bugs.
- **Proposed remedy:** Make local ledger/balance changes transactional; serialize/version balance reconciliation; provide durable retry scheduling and an operator-visible repair state.
- **Estimated effort:** L.
- **Dependencies:** Dedicated database and billing fixtures; coordinate with WL-A12 if selected.
- **Four-layout relevance:** Independent of layout code.
- **Recommendation:** Backlog with explicit metering risk.
- **Decision:** **Backlog** — Vincent approved the recommended grouping on 2026-10-19.
- **Consequence if deferred:** Accept possible balance drift and delayed accounting repair; monitor before expanding paid usage.
- **Resolution verification:** Not fixed or verified. Audit reproduction is evidence of the defect, not verification of a remedy.

<a id="wl-a14"></a>
## WL-A14 — Widget sandbox does not restrict outbound communication

- **Area:** User-controlled HTML and household data.
- **Severity / classification:** Medium; **architectural risk**.
- **User impact:** An arbitrary generated/saved widget can attempt to transmit the title slice it receives, including addedByName. Sandboxing parent access does not provide data egress isolation.
- **Evidence:** `components/WidgetFrame.tsx:49` uses sandbox=allow-scripts without same-origin access, which correctly isolates parent cookies/DOM. It supplies a title snapshot via postMessage and has no restrictive widget content-security policy for network destinations.
- **Reproduction / certainty:** Static browser-security boundary review. No malicious widget was installed and no data was sent externally.
- **Proposed remedy:** Constrain widget scripts/network destinations with an enforced policy or replace arbitrary HTML with a supported widget schema; retain the smallest useful data slice.
- **Estimated effort:** M–L.
- **Dependencies:** Decide which existing widgets need external fonts/images/network; browser CSP tests.
- **Four-layout relevance:** Widgets remain shared in all layouts.
- **Recommendation:** Backlog only with documented trust assumption.
- **Decision:** **Backlog** — Vincent approved the recommended grouping on 2026-10-19.
- **Consequence if deferred:** Treat household-approved widget code as trusted to access and potentially transmit its supplied data.
- **Resolution verification:** Not fixed or verified. Audit reproduction is evidence of the defect, not verification of a remedy.

<a id="wl-a15"></a>
## WL-A15 — Multi-step household and customization writes lack transactional protection

- **Area:** Database consistency and schema operations.
- **Severity / classification:** Medium; **architectural risk**.
- **User impact:** Partial failure can consume an invitation, leave incomplete membership bookkeeping, or create customization version conflicts. Simultaneous metadata refreshes can race.
- **Evidence:** `lib/repo.ts:432` deletes an invite before inserting the user; detachUserToOwnHousehold:755 and acceptInvite:858 update membership/ownership in separate statements. saveCustomizationVersion:1001 uses MAX(version)+1 then separately activates it. upsertSeasonAvailability:223 uses read-then-insert/update.
- **Reproduction / certainty:** Static SQL/control-flow inspection. Postgres concurrent execution and injected partial failures were not exercised. Unique constraints prevent some duplicates but can surface failed requests.
- **Proposed remedy:** Add transaction-scoped repository operations and per-household locking where needed, with retryable uniqueness handling. Prioritize touched flows rather than rewriting the entire repository.
- **Estimated effort:** L.
- **Dependencies:** Dedicated Postgres fixtures and concurrent transaction tests.
- **Four-layout relevance:** Additive preferences can be implemented independently; selected auth/credit fixes may require targeted transaction support.
- **Recommendation:** Backlog except narrowly required dependencies.
- **Decision:** **Backlog** — Vincent approved the recommended grouping on 2026-10-19.
- **Consequence if deferred:** Existing partial-write and concurrency risks remain, with no claim that layout work removes them.
- **Resolution verification:** Not fixed or verified. Audit reproduction is evidence of the defect, not verification of a remedy.

<a id="wl-a16"></a>
## WL-A16 — A transient schema-initialization failure is cached for the process lifetime

- **Area:** Startup and database recovery.
- **Severity / classification:** Medium; **confirmed bug**.
- **User impact:** A brief startup database outage can keep a warm instance unhealthy until restart.
- **Evidence:** `lib/db.ts:216` retains __wlDbReady even when the initialization promise rejects.
- **Reproduction / certainty:** Probe WL-A16 fails the first mocked pool connection and permits subsequent connections. Calling dbReady twice yields two rejections but only one connection attempt.
- **Proposed remedy:** Clear the cached initialization promise on rejection while preserving single-flight successful initialization. Test failure then recovery and concurrent callers. Review migration concurrency separately under WL-A15.
- **Estimated effort:** S.
- **Dependencies:** Mocked connection test; fixture database smoke check.
- **Four-layout relevance:** New preference columns use this same bootstrap path.
- **Recommendation:** Fix now — baseline reliability.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** A transient failure can block the release instance independently of layout quality.
- **Resolution verification:** A rejected schema-ready promise is cleared so a later request can retry. `tests/db-recovery.test.ts` reproduces first-attempt failure followed by successful retry. Real disposable-Postgres initialization and repeat initialization also pass in [migration checks](audit/migration-results.json).

<a id="wl-a17"></a>
## WL-A17 — Container deployment and backup documentation still assume SQLite

- **Area:** Deployment, configuration, documentation.
- **Severity / classification:** High; **confirmed bug**.
- **User impact:** Documented self-hosting fails; the documented single-file backup does not back up the actual Postgres database.
- **Evidence:** `Dockerfile` sets DATABASE_URL=file:/data/watchlist.db; `docker-compose.yml` does not forward the required Postgres URL. `lib/db.ts:179` rejects missing/file URLs. The build stage supplies no placeholder database URL and .dockerignore excludes env files. README:200–223 describes SQLite backups and Turso. Runtime image also omits explicit public asset copying.
- **Reproduction / certainty:** Probe WL-A17 imports the real DB module with the Docker runtime value and gets the Postgres configuration error. A complete Docker image build/run was not performed.
- **Proposed remedy:** Update build/runtime configuration, asset copying, compose variables and Postgres backup/restore instructions together. Validate a fresh container with a dedicated database.
- **Estimated effort:** M.
- **Dependencies:** Container/test-Postgres environment; avoid copying production secrets into build layers.
- **Four-layout relevance:** Release reproducibility; not a renderer prerequisite.
- **Recommendation:** Fix now — before publishing supported deployment instructions.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** GitHub users will receive broken deployment/backup guidance.
- **Resolution verification:** Container and compose use Postgres and Node 22, include public/static assets and run as uid 1000. README now documents pg_dump/pg_restore and required Postgres configuration. A fresh image built and its health/login endpoints passed against disposable Postgres. [Build](audit/container-build.log), [runtime evidence](audit/container-results.json). No production backup/restore was attempted.

<a id="wl-a18"></a>
## WL-A18 — Long assistant conversations exceed the API message limit

- **Area:** Assistant streaming and recovery.
- **Severity / classification:** Medium; **confirmed bug**.
- **User impact:** An otherwise valid long conversation stops working; repeated send attempts cannot reduce the history. Starting a new conversation is the current workaround.
- **Evidence:** `components/ChatDrawer.tsx:106` sends the entire nonempty history. `lib/validation.ts:96` caps requests at 40 messages. The client neither trims that history nor offers recovery specific to this limit.
- **Reproduction / certainty:** Probe WL-A18 confirms the production schema rejects 41 alternating messages (the 21st user turn with 20 complete replies). Client history construction was inspected, not browser-driven.
- **Proposed remedy:** Retain a bounded recent history or summarize it with an explicit context policy; handle limit errors without continually growing the failed request.
- **Estimated effort:** S–M.
- **Dependencies:** Conversation-context policy and UI error tests.
- **Four-layout relevance:** Assistant remains mounted across layouts, so preserve existing drafts/history while addressing this separately.
- **Recommendation:** Backlog.
- **Decision:** **Backlog** — Vincent approved the recommended grouping on 2026-10-19.
- **Consequence if deferred:** Users may need to start a new conversation after about 20 completed exchanges.
- **Resolution verification:** Not fixed or verified. Audit reproduction is evidence of the defect, not verification of a remedy.

<a id="wl-a19"></a>
## WL-A19 — Locked dependencies match current security advisories

- **Area:** Dependency security and reproducibility.
- **Severity / classification:** High (registry includes Critical); **architectural risk**.
- **User impact:** Known vulnerable versions would ship with the release. Auth.js appears both directly and through @auth/core, so package counts are not unique exploit counts.
- **Evidence:** Public npm registry audit of package-lock.json on 2026-10-19 reports eight vulnerable packages: three critical and five high at package-summary level. Versions: next 15.5.20; next-auth 5.0.0-beta.31; @auth/core 0.41.2; nodemailer 9.0.3; nanoid 3.3.15; postcss 8.5.16 and bundled 8.4.31; sharp 0.34.5; source-map-js 1.2.1. Raw advisory URLs/ranges are preserved in audit/dependency-audit.json.
- **Reproduction / certainty:** Ran npm audit --package-lock-only --json against registry.npmjs.org; exit 1 indicates reported advisories. This establishes version matches, not deployed exploitability. Several advisories depend on features/platforms the app may not use; no exploits were attempted.
- **Proposed remedy:** Review reachability and update compatible patched versions deliberately, then clean-install/build and test credentials/OAuth, SSR, images, mail and billing. Do not apply an unreviewed force upgrade.
- **Estimated effort:** M–L.
- **Dependencies:** Compatibility assessment and clean npm ci; updated registry results at release.
- **Four-layout relevance:** Establish a supported dependency baseline before broad UI regression testing.
- **Recommendation:** Fix now — dependency baseline before public release.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** Known advisory exposure remains unresolved; severity is advisory-reported, not a proven compromise.
- **Resolution verification:** Upgraded the lockfile within Next 15 and patched supporting dependencies, including React/Auth.js/Nodemailer and nested PostCSS/sharp. The actual repository completed `npm ci`; [registry audit](audit/dependency-audit-after.json) reports zero known vulnerabilities. Fresh production build, typecheck and the regression suites pass. This reflects the registry at verification time, not a guarantee against future advisories.

<a id="wl-a20"></a>
## WL-A20 — Current theme scope and hardcoded colors cannot safely supply personal Light/Dark

- **Area:** Theme architecture, accessibility, navigation.
- **Severity / classification:** Medium; **architectural risk**.
- **User impact:** Changing only background colors can make controls unreadable. Document overrides may persist after leaving the signed-in interface.
- **Evidence:** `components/CustomizationProvider.tsx:33` writes document-root CSS variables without restoring them on unmount. `app/globals.css:11` declares dark color-scheme. Shared signed-in components contain literal white/slate text and translucent white borders. Existing server layout initializes household customization only.
- **Reproduction / certainty:** Static style/lifecycle inspection. No new light palette or contrast measurement exists yet; this is incompatibility with the proposed feature, not a claim that the default dark theme fails contrast.
- **Proposed remedy:** Introduce semantic surface/text/border/focus tokens scoped to signed-in UI; server-initialize account preference; clean up root changes. Preserve fonts/density/radius/status/card configuration and public/auth/legal styling.
- **Estimated effort:** L.
- **Dependencies:** Per-account preference API/provider; Light/Dark visual and keyboard review.
- **Four-layout relevance:** Necessary for independent layout and appearance choices.
- **Recommendation:** Fix now — required appearance work.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** The approved appearance acceptance criteria cannot be met by simple theme toggles.
- **Resolution verification:** AppearanceProvider scopes semantic palette variables to the signed-in shell; personal Light/Dark retains household fonts, density, radius, columns and poster preferences. No document-level theme mutation remains. Unit theme assertions, 24 viewport/color captures, computed-color checks and household-customization browser flows pass; public/auth/legal page styles remain outside the shell.

<a id="wl-a21"></a>
## WL-A21 — Stale generated Next types obscure the source baseline

- **Area:** Development artifacts.
- **Severity / classification:** Low; **improvement**.
- **User impact:** Stale generated output can make valid source appear broken and confuse verification.
- **Evidence:** Initial worktree typecheck reported nine errors from .next/types referencing removed import/root routes. A source-only TypeScript program reported zero errors. The isolated tracked-source build regenerated Next output and its subsequent npm run typecheck passed.
- **Reproduction / certainty:** Fresh snapshot at ab5318364484bda797454e144721522683004c2b; npm run build with inert local DATABASE_URL and test AUTH_SECRET; then npm run typecheck. Existing dependency installation was reused through a symlink.
- **Proposed remedy:** Document fresh-output verification and ignore generated artifacts; avoid modifying source routes to satisfy obsolete output.
- **Estimated effort:** S.
- **Dependencies:** None; clean build evidence already distinguishes this from a source defect.
- **Four-layout relevance:** One of the seeded findings; no removed prototype routes should be restored.
- **Recommendation:** Backlog — no source remediation indicated.
- **Decision:** **Backlog** — Vincent approved the recommended grouping on 2026-10-19.
- **Consequence if deferred:** Local checks may remain confusing until generated output is refreshed. No production-source bug established.
- **Resolution verification:** Not fixed or verified. Audit reproduction is evidence of the defect, not verification of a remedy.

<a id="wl-a22"></a>
## WL-A22 — No project regression harness covers the behavioral surface

- **Area:** Verification and release confidence.
- **Severity / classification:** Medium; **improvement**.
- **User impact:** A passing build does not protect seasonal state transitions, request concurrency, account preference isolation or layout switching.
- **Evidence:** package.json offers dev/build/start/typecheck only; the tracked app has no existing Vitest/RTL regression suite. The audit probes are isolated evidence scripts, not the proposed maintained behavior tests.
- **Reproduction / certainty:** Tracked-file and package-script inspection.
- **Proposed remedy:** Introduce focused Vitest/RTL tests for selected defects and controller/preference contracts, plus dedicated-Postgres integration fixtures and browser flow checks. Avoid tests that merely restate markup or implementation details.
- **Estimated effort:** M initially, plus targeted tests within each change.
- **Dependencies:** Selected finding list; isolated test database, fixture accounts and browser access.
- **Four-layout relevance:** Required release acceptance; source build alone is insufficient.
- **Recommendation:** Fix now — focused baseline tests.
- **Decision:** **Verified** — selected by Vincent on 2026-10-19; implementation and the scoped verification below completed on 2026-10-19.
- **Consequence if deferred:** Regression confidence remains low despite visual completeness.
- **Resolution verification:** Added Vitest/React Testing Library, fixture HTTP/Postgres scripts and Playwright browser coverage. Final recorded runs pass 53 unit/component tests, 24 browser tests, 19 HTTP/Postgres checks, four legacy-schema assertions and three plan-gate cases. Fixtures are isolated and outbound provider traffic is disabled/mocked. [Verification record](four-layout-implementation.md) documents reproducible entry points and limitations.

<a id="wl-a23"></a>
## WL-A23 — Abuse controls depend on deployment topology; invitations lack a send quota

- **Area:** Authentication, email, operations.
- **Severity / classification:** Medium; **architectural risk**.
- **User impact:** Multiple instances multiply effective limits; an untrusted forwarded-header path can weaken IP limits. A signed-in user can repeatedly trigger invitation emails, affecting recipients and mail service limits.
- **Evidence:** `lib/ratelimit.ts` explicitly uses process-local memory; clientIp trusts forwarded headers. `app/api/household/members/route.ts:14` can send invitation mail on every valid POST without a send quota/cooldown. Existing invite uniqueness does not suppress the email call.
- **Reproduction / certainty:** Static inspection. Proxy header handling, deployed instance count and actual email delivery/abuse were not tested.
- **Proposed remedy:** Document/enforce trusted proxy handling, use shared throttling for multi-instance deployment, and add per-account/household/recipient invitation quotas and resend cooldowns.
- **Estimated effort:** M.
- **Dependencies:** Deployment topology and mail retry policy.
- **Four-layout relevance:** No renderer dependency; consider together with account verification work.
- **Recommendation:** Backlog with deployment constraint.
- **Decision:** **Backlog** — Vincent approved the recommended grouping on 2026-10-19.
- **Consequence if deferred:** Accept current single-process limiter assumptions and potential invitation abuse until addressed.
- **Resolution verification:** Not fixed or verified. Audit reproduction is evidence of the defect, not verification of a remedy.

## Implementation sequence grounded in the current code

This was the implementation path followed after Vincent approved the grouping. It preserves the agreed product scope.

1. **Selected remedies and baseline.** Add focused test tooling; address selected independent security/billing/operations work in separate reviewable changes. Establish database fixtures without production credentials. Keep selected-but-unresolved items visible.
2. **Server mutation parity and a mounted controller, keeping Classic first.** Extract title/season commands from the normal API/tool duplication. Extract Board state, list loading, notices, dialogs, pending mutations and metadata operations into a single watchlist controller. Keep existing Board presentation as Classic and compare behavior before adding renderers. Feed WidgetsStrip the same snapshot; preserve watchlist:refresh and customization:refresh. Coalesce refreshes and prohibit layout-triggered enrichment/reconciliation.
3. **Per-account preferences.** Add idempotent users columns defaulting to classic/household in lib/db.ts and repository helpers in lib/repo.ts. Add authenticated GET/PATCH /api/me/appearance with validated partial updates and no client-supplied user/household target. Initialize preferences in app/(app)/layout.tsx. Another device reads them on its next load; household switching does not replace them.
4. **Appearance and selection.** Separate account appearance from household customization/version history. Introduce signed-in semantic tokens, retain customization dimensions other than overridden palette colors, and restore document state on exit. Put Layout in desktop/mobile navigation and Settings → Your display. Use accessible screenshot cards with a draft choice, independent appearance choice, Apply/Cancel, retained previous state on failed saves, retry, Escape and focus restoration.
5. **Three presentation components sharing all real actions.** Spotlight: sidebar, first visible saved-order Ready title as feature, hidden during filtering/no eligible item, large posters. Shelves: status sidebar/phone chips, compact poster rows and full status collection. Board: dense status columns and desktop dragging, one status tab/column on phones. All follow household status order/names/visibility, real posters and compact/hidden poster settings. Reuse actions, forms, trailer/season controls and a shared details panel. Controller and assistant stay mounted during renderer changes.
6. **Verification and preview captures.** Test normal/failed CRUD, rate/move/reorder, notes/trailers/lookup, enrichment, season advancement/ratings/readiness, switching mid-search/mutation, request counts, separate member preferences and household switching. Exercise customization/history, widgets and assistant refreshes. Check every layout in Light/Dark on phone/tablet/desktop, including keyboard/focus/contrast/touch/scroll. Capture selector screenshots only from approved integrated components using identical nonprivate fixtures and posters; custom-theme previews say they are examples.
7. **Release review.** Record verification per selected finding, show deferred risks, check a clean install/production build and supported deployment path. Classic + household style remains default and fallback for every plan. Rollback swaps presentation code/defaults; additive preference columns and title data need no reversal. No production household data was used for verification; the existing GitHub → Vercel pipeline is the release path.

### Fixed layout terminology

| Selector name | Reference | Description |
|---|---|---|
| Classic | Current watch-list application | The familiar watchlist you already use. |
| Spotlight | #1 Astra, left | A featured pick and large movie posters. |
| Shelves | #2 Fable, middle | Simple poster rows organized by status. |
| Board | #3 Argon, right | All five stages with more details at a glance. |

### Confidence after implementation

**High confidence in the integrated behavior covered by the recorded tests.** The shared controller, real per-account preferences, four renderers and selected remedies are implemented. A clean production build/typecheck, 53 unit/component tests, 24 browser tests and 19 HTTP/Postgres checks pass. Live-provider behavior and exhaustive browser/assistive-technology coverage are outside the evidence; the six deferred risks remain visible. See [verification and limits](four-layout-implementation.md).

## Decision history

- 2026-10-19: Audit and isolated reproduction completed; all 23 findings entered as Needs decision. Recommended 17 fix/work items and 6 backlog items presented for Vincent's selection.
- 2026-10-19 follow-up: Added 16 passing fixture HTTP/Postgres checks and a clean dependency-install/build/typecheck baseline. All fixtures were isolated; application source and remediation decisions remain unchanged.
- 2026-10-19: Vincent replied “use the recommended grouping.” Selected WL-A01–WL-A12, WL-A16, WL-A17, WL-A19, WL-A20, WL-A22. Backlogged WL-A13–WL-A15, WL-A18, WL-A21, WL-A23. This authorized the 17 selected remedies; verification followed implementation.


- 2026-10-19: Completed the approved integration and marked the 17 selected items Verified with evidence above. Six items remain Backlog. Final regression counts: 53 unit/component, 24 browser, 19 HTTP/Postgres, four migration assertions and three plan-gate cases; production build/typecheck and isolated container checks pass. Eight selector screenshots use synthetic data only.


<a id="wl-a24"></a>
## WL-A24 — Local sign-out changes loopback hostname

- **Area:** Authentication / local development configuration.
- **Severity / classification:** Low; **architectural risk**, limited to the observed local environment.
- **User impact:** In the isolated fixture app, signing out from `127.0.0.1:3199` redirects to `localhost:3199/login`; the latter showed a redirect-loop browser error. Opening the configured `127.0.0.1` login URL works.
- **Evidence and reproduction:** Reproduced through the local Settings → Sign out control, with `AUTH_URL=http://127.0.0.1:3199`. Browser URL inspection confirms the hostname change. No production sign-out or auth mutation was tested; production impact is unknown.
- **Proposed remedy:** Investigate NextAuth origin/forwarded-host configuration in the local runner; confirm canonical-origin behavior before changing auth code.
- **Estimated effort / dependencies:** Small investigation; fixture runner and request-origin configuration.
- **Four-layout relevance:** None to renderer geometry; complicates switching fixture accounts manually.
- **Recommendation:** Backlog local-runner investigation; do not infer a production defect from this evidence.
- **Decision:** **Needs decision** — discovered after the approved grouping; not remediated as part of visual work.
- **Consequence if deferred:** Use the configured loopback hostname when reopening local login after sign-out.
- **Verification evidence:** Not resolved. The observed redirect and successful configured-origin login are reproduction evidence only.


<a id="wl-a25"></a>
## WL-A25 — Argon Compact List compresses phone titles beside actions

- **Area:** Board alternate views / responsive readability.
- **Severity / classification:** Medium; **confirmed bug** in the reference and initially reproduced integrated renderer.
- **User impact:** At 390px, trailer/rating/move controls squeeze title text into a nearly invisible sliver and metadata into a tall narrow column.
- **Evidence and reproduction:** CUA screenshots reproduced the same behavior in original Argon and the integrated 18-title fixture: choose Compact List at 390×844, inspect the first Coming Soon row. Matching row rectangles alone failed to identify the readability defect; direct visual inspection did.
- **Remedy / effort / dependencies:** Give the title/art summary a full row below 640px, allowing actions to follow; small CSS change, no new dependencies or data mutations.
- **Four-layout relevance:** Directly affects the newly integrated Board renderer. Corrected within the authorized layout implementation; no unrelated audit remediation was added.
- **Decision:** **Verified** — final production build, TypeScript, five focused browser checks and CUA screenshot pass.
- **Tradeoff:** Phone Compact List row heights intentionally depart from the prototype to remain readable; desktop/tablet styling remains source-matched.
- **Verification evidence:** The final 390×844 screenshot shows a 317px-wide summary and actions 12px below it. All five affected browser checks pass, including the new summary-width/action-placement assertions; see `audit/fidelity/argon-responsive-controls.json`.


<a id="wl-a26"></a>
## WL-A26 — Native viewport scrollbars do not follow account appearance

- **Area / severity / classification:** Personal appearance and new-layout viewport styling; Low; **confirmed bug**.
- **User impact:** Spotlight and Shelves reserve a fifteen-pixel scrollbar gutter but inherited custom rules leave it blank/dark, including in Light mode. The document itself remains in Dark regardless of the account selection.
- **Evidence / reproduction:** Reproduced in paired 390/900/1600 screenshots. Inspect `html` color-scheme after selecting Light: before the fix it remains Dark. The original layouts render a normal native scrollbar.
- **Remedy / effort / dependencies:** Small scoped CSS change: bind the document color scheme to the mounted signed-in shell and exclude native-scrollbar viewport roots from global custom pseudo-element rules. No new dependencies.
- **Four-layout relevance:** Direct presentation defect in the authorized integration; no unrelated remediation.
- **Decision:** **Verified**.
- **Verification:** Final production build and TypeScript pass; all 47 browser tests pass. The expanded System/explicit-appearance test verifies document colors through media changes, reload and navigation to Privacy; paired screenshots confirm the native rail and thumb are visible. See `audit/fidelity/viewport-images.json`.

<a id="wl-a27"></a>
## WL-A27 — Board omits the reference footer after hiding the shared footer

- **Area / severity / classification:** Board composition and navigation; Low; **confirmed bug**.
- **User impact:** Board had no footer links after its scoped CSS hid the shared page footer. Argon's footer composition and legal/settings navigation were absent.
- **Evidence / reproduction:** Static inspection confirms the shared footer is hidden for Board and the renderer previously emitted footers only for Spotlight/Shelves. Paired desktop documents showed identical card geometry but a shorter integrated page.
- **Remedy / effort / dependencies:** Restore the reference footer outside the content workspace, using the real copyright holder and existing Terms, Privacy, Settings and billing-gated Upgrade routes. Keep phone links above the bottom navigation. Small JSX/CSS change; no new dependencies.
- **Four-layout relevance:** Direct omission from the authorized Argon integration.
- **Decision:** **Verified**.
- **Verification:** Final production build and TypeScript pass; all 47 browser tests pass, including assertions for the three real destinations and absence of the plan link with billing disabled. Screenshot/geometry evidence is recorded with the viewport-image audit.

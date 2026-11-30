# 🍿 Watch List

A shared TV & movie tracker for your household. One person creates an account, invites the
rest of the family, and everyone manages the same list — from "coming soon" all the way to
"loved it!!" — with an AI assistant that previews titles, recommends what to watch next, and
adds shows straight from IMDb.

![Shelves layout with example posters](public/layouts/shelves-dark.jpg)

## Features

- **Four layouts, one real watchlist** — choose **Classic**, **Spotlight**, **Shelves** or **Board** from **Layout** in navigation or **Settings → Your display**. Screenshot previews show each layout before you apply it. All plans include layout selection.
- **Your appearance, across devices** — choose **Household style**, **Light** or **Dark** independently of the layout. Preferences belong to your account; another device reads them on its next load. Classic + household style stays the default. Search, open forms and pending work survive layout changes.

- **Five-stage board** (drag & drop, or use the card menu):
  | Column | Meaning |
  |---|---|
  | 🟣 Coming Soon | On your radar but not available yet (unreleased movie, next season). Shows the release date and an "Out now" nudge once it drops. |
  | 🔵 Ready to Watch | Available and waiting |
  | 🟡 Watching | Currently on screen |
  | 🟢 Finished | Watched to the end |
  | 🔴 Stopped | Started but bailed |
- **Per-title details** — title, description, type (movie / series / mini-series / documentary),
  IMDb link, IMDb rating (0–10), poster image, release date, private notes, "added by" attribution.
- **Posters & trailers, fetched for you** — new titles are auto-enriched with their exact IMDb
  match, ★ rating, plot, high-res TMDB poster art and an official YouTube trailer (click a
  poster to watch it in a theater overlay). The shared list controller quietly backfills missing details, and the
  **🐾 Go fetch** button on the board sweeps the whole list on demand — filling gaps, upgrading
  low-res posters and replacing poster links that have died. Only gaps are touched; anything
  you typed in yourself is never overwritten.
- **Season tracking for series** — each series carries a chip per season; the card's column
  follows the first season you haven't finished or stopped. Wrapping up the season you're
  watching rolls **Watching** on to the next one when it's already out, so a binge never
  bounces the card out of Watching; the season panel then offers *Park in Ready to Watch*
  (not bingeing right now) or *Stop here* (done with the show). If the next season isn't out
  yet, the card waits in Coming Soon and moves to Ready when it drops (per the household's
  "Series ready when" setting or a per-title override).
- **Personal ratings** — once a title hits Finished or Stopped, rate it **Not for me / Liked / Loved!!**
  (a prompt pops up right when you move it). Ratings are blocked for titles you haven't finished.
- **Shared households** — invite anyone by email. Existing users get a banner to accept; new users
  verify ownership of the invited email in Settings, then accept your household invitation. Owners can rename the
  household and remove members; anyone can leave.
- **AI assistant** (via [OpenRouter](https://openrouter.ai/) by default — DeepSeek V4.1 Flash
  out of the box — or directly via DeepSeek, Anthropic, OpenAI, xAI or Qwen) — a chat drawer that can:
  - show poster/details previews of any show or movie,
  - recommend what to watch next based on what you Loved/Liked,
  - search IMDb and add titles to your list ("add Dune: Part Two"),
  - move and rate titles conversationally.
- **Admin role** — verified emails listed in `ADMIN_EMAILS` (or explicitly flagged database admins) get an extra Settings card where they
  pick the assistant provider + model for **all** users, from the provider's live catalog
  (pricing shown where OpenRouter lists the model). Nobody else can change it.
- **Export** — download your whole list as JSON from Settings.
- **Auth** — email + password out of the box, Google sign-in when configured. (Both share one
  account per email after email verification; an unverified password account is never silently linked.)
- **Public site** — logged-out visitors get a real landing page at `/` plus a `/guides`
  section of articles (with sitemap + robots.txt), so the site is crawlable while the board
  itself stays private.

## Run your own copy

Watch List is open source under the [MIT license](LICENSE): fork it, self-host it for your
family, rebrand it, or build a business on it — commercial use included. The live version runs
at [familywatchlist.tv](https://www.familywatchlist.tv).

What you get out of the box: auth (email + Google), shared households with email invites,
IMDb/TMDB metadata, Stripe subscriptions, metered AI credits with a free trial, and an AI
assistant that runs on OpenRouter or directly on DeepSeek, Anthropic, OpenAI, xAI or Qwen.

1. Fork the repo and follow [Quick start](#quick-start) with your own Postgres (Supabase works).
2. Add the API keys for the features you want — every integration is optional and the app
   degrades gracefully without it (see the env table below).
3. Deploy (Vercel works out of the box — see [Deploying to production](#deploying-to-production)),
   then set up [Stripe](#paid-tiers-stripe) if you want to charge.

Please use your own name, logo and domain for your copy — the MIT license covers the code,
not the Watch List / familywatchlist.tv branding. Movie and show artwork shown in the app comes
from IMDb, OMDb and TMDB at runtime and belongs to its respective owners.

## Quick start

Use Node.js 22.12 or newer and a Postgres database.

```bash
npm ci
cp .env.example .env.local        # configure DATABASE_URL and the providers you want
npm run dev                       # http://localhost:3000
```

Point `DATABASE_URL` at any Postgres database (Supabase's free tier works well) — the schema
is created and migrated automatically at boot, no migration step needed.

### Environment variables

| Variable | Required | What it does |
|---|---|---|
| `AUTH_SECRET` | **prod** | Session signing secret — `openssl rand -base64 32`. The app refuses to serve auth in production without it. |
| `AUTH_URL` | Docker / any non-localhost host | The URL people open (e.g. `https://watchlist.example.com`). Sign-in pages redirect every other host to it, so a wrong value (like a leftover `localhost`) breaks login for everyone else. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | no | Enables the "Continue with Google" button. Redirect URI: `<origin>/api/auth/callback/google` |
| `OPENROUTER_API_KEY` | no | Enables the AI assistant (chat drawer) through OpenRouter, the default provider. Without the active provider's key the drawer explains how to turn it on. Get one at [openrouter.ai/keys](https://openrouter.ai/keys). |
| `DEEPSEEK_API_KEY` / `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` / `XAI_API_KEY` / `QWEN_API_KEY` | no | Each one unlocks that provider as a direct alternative in the admin picker. Base URLs can be overridden with `<PROVIDER>_BASE_URL` (e.g. `QWEN_BASE_URL` for a non-international DashScope region). |
| `OPENROUTER_MODEL` | no | Fallback OpenRouter model when no admin has picked one in Settings. Defaults to `deepseek/deepseek-v4.1-flash-1017`. |
| `ADMIN_EMAILS` | no | Comma-separated verified emails granted the app admin role (global assistant-model picker in Settings). |
| `OMDB_API_KEY` | no | Enables plots, IMDb ratings, release dates and fallback title search via [OMDb](https://www.omdbapi.com/apikey.aspx). Searching IMDb suggestions by title, IMDb link or `tt` ID works without a key. |
| `TMDB_API_KEY` | no | Enables high-res poster art and YouTube trailers via [TMDB](https://www.themoviedb.org/settings/api) (free). Without it, posters fall back to OMDb's 300px thumbnails and cards have no trailer. |
| `STRIPE_SECRET_KEY` + `STRIPE_PRICE_PREMIUM` | no | Turns on the paid tier (see [Paid tiers](#paid-tiers-stripe)). Both must be set; otherwise the app stays fully free with the assistant for everyone. `STRIPE_PRICE_PLUS` is only read to recognize legacy subscriptions of the retired Plus tier. |
| `STRIPE_WEBHOOK_SECRET` | with Stripe | Signing secret for the `/api/billing/webhook` endpoint — required in production so subscription changes (renewals, cancellations) reach the app. |
| `STRIPE_PRICE_AI_USAGE` + `AI_CREDITS_MONTHLY_PREMIUM` | no | Turns on metered AI credits (see [Metered AI credits](#metered-ai-credits-stripe)): Premium includes a monthly credit allowance and the assistant hard-stops when it's spent. Without them Premium is unmetered. |
| `STRIPE_PRICE_CREDIT_PACKS` | no | Comma-separated one-time Stripe price ids for credit top-off packs; each price carries a `credits` metadata key. Without it, metering works but users can't top off mid-month. |
| `AI_CREDITS_TRIAL` | no | One-time free AI credits every Free account gets to try the assistant (default `100`; `0` turns the trial off). Needs Stripe billing on. |
| `AI_CREDIT_MARGIN` | no | Multiplier from the provider's raw cost to retail credits (default `1.5`). |
| `NEXT_PUBLIC_ADSENSE_CLIENT` / `NEXT_PUBLIC_ADSENSE_SLOT` | no | Google AdSense (off in production). Setting the client id loads the ad script **only on content pages** — the public landing + guides for logged-out visitors, and the in-app shell only in ad-supported mode — never on the login, signup, legal or error screens (AdSense policy). Also auto-serves `/ads.txt`. Adding a slot id renders the banner unit under the nav. Ad-supported mode is billing **off** + client id set (every non-admin sees ads); with billing **on** nobody sees in-app ads — the Free tier is ad-free. `NEXT_PUBLIC_*` are build-time — redeploy after changing. |
| `NEXT_PUBLIC_ADSENSE_SLOT_GUIDES` | no | Optional separate slot id for the ad units on the public guide articles (so content-page performance reports separately). Falls back to `NEXT_PUBLIC_ADSENSE_SLOT`. |
| `DATABASE_URL` | **yes** | Postgres connection string (e.g. the Supabase pooler URL). The schema is created idempotently at boot. |

With no optional API keys configured you still get auth, the board, IMDb title suggestions
and exports. AI chat requires a provider key.

## Paid tiers (Stripe)

Two tiers, enforced server-side and billed through Stripe subscriptions:

| Tier | Price | What you get |
|---|---|---|
| **Free** | $0 | Full watchlist and metadata, no ads, plus a one-time assistant trial (`AI_CREDITS_TRIAL`) |
| **Premium** | your Stripe price | The AI assistant, with a monthly credit allowance when metering is on |

(A third tier, Plus — "no ads" — was retired in October 2026 along with the ads.)

Setup:

1. In the [Stripe dashboard](https://dashboard.stripe.com), create a recurring **Product**
   (e.g. "Watch List Premium") and copy its **price id** into `STRIPE_PRICE_PREMIUM`, plus
   your secret key into `STRIPE_SECRET_KEY`.
2. Add a webhook endpoint pointing at `https://<your-domain>/api/billing/webhook` subscribed to
   `checkout.session.completed`, `customer.subscription.created`,
   `customer.subscription.updated`, `customer.subscription.deleted`, and put its signing secret
   in `STRIPE_WEBHOOK_SECRET`. For local dev:
   `stripe listen --forward-to localhost:3000/api/billing/webhook`.
3. Enable the [customer billing portal](https://dashboard.stripe.com/settings/billing/portal)
   (used for plan switches, cancellation, invoices and payment methods).

How it behaves:

- The chatbot paywall is enforced in `app/api/chat/route.ts` (HTTP 402), not just hidden in the
  UI. Plans are written only from Stripe data (webhook + post-checkout server-side confirm) —
  never from client input — and entitlements carry an expiry horizon (period end + 3 days
  grace), so a missed cancellation webhook lapses on its own.
- Checkout returns to `/upgrade`, which verifies the session with Stripe immediately — so the
  plan activates even before the webhook lands (and local dev works without `stripe listen`).
- Existing subscribers who click a different plan are routed to the billing portal (proration)
  instead of a second checkout.
- Subscriptions are **per user**, not per household. Verified emails in `ADMIN_EMAILS` get
  Premium. With billing unconfigured, everyone effectively has Premium (assistant on).
- Free users get `AI_CREDITS_TRIAL` credits once (tracked locally in `users.ai_trial_used`,
  costed exactly like metered usage); when they're spent the assistant locks with an upgrade
  prompt.
- Ads only appear in ad-supported mode (AdSense configured, billing off); with a paid tier nobody sees in-app ads.

## Metered AI credits (Stripe)

Optional, on top of the paid tiers: cap each Premium user's assistant spend instead of
eating unbounded OpenRouter bills at a flat subscription price. Premium includes a monthly
allowance of **AI credits** (1 credit = $0.01 of retail usage; each request's actual
OpenRouter cost × `AI_CREDIT_MARGIN` is what gets deducted), the assistant hard-stops at
zero with a top-off prompt, and one-time **top-off packs** never expire. Stripe is the
ledger: usage flows to a [Billing Meter](https://docs.stripe.com/billing/subscriptions/usage-based)
and allowances/packs are [Credit Grants](https://docs.stripe.com/billing/subscriptions/usage-based/billing-credits)
that offset the metered line on each invoice.

Setup (all in the Stripe dashboard):

1. **Meter** (Billing → Meters): event name e.g. `ai_credits`, aggregation **sum**, value
   key `value`, customer mapping `stripe_customer_id`.
2. **Metered price**: a usage-based recurring price on that meter, **$0.01 per unit** —
   with the **same billing interval as your Premium price** (a yearly Premium price can't
   share a subscription with a monthly usage price). Put its id in `STRIPE_PRICE_AI_USAGE`.
3. **Included allowance**: set `AI_CREDITS_MONTHLY_PREMIUM` (e.g. `500` = $5 of usage/month).
4. **Top-off packs** (optional): one-time prices (e.g. $5/$10/$20), each with a
   `credits` metadata key (e.g. `500`/`1050`/`2200` — bonus sizing is yours). Comma-separate
   the ids in `STRIPE_PRICE_CREDIT_PACKS`.
5. **Webhook**: add `invoice.paid` to the existing endpoint's events (issues each period's
   allowance and settles balances at the cycle boundary).

How it behaves:

- Enforcement is server-side in the chat route against a locally cached balance — no Stripe
  calls on the hot path. Concurrent requests can overrun by a few cents; that simply shows
  as a small metered line on the next invoice. Admins are never metered.
- Existing Premium subscribers are migrated automatically and idempotently (the metered
  item is added and a first-period allowance granted the next time a webhook fires, they
  open Settings/Upgrade, or they use the assistant).
- Usage is journaled locally (`ai_usage_events`) before it's reported to Stripe, with
  retries deduplicated by meter-event identifier — a Stripe outage can't lose or
  double-bill usage. Aborted/failed streams still bill for what actually ran (estimated
  from token counts when OpenRouter's cost report didn't arrive). Direct providers don't
  report cost, so their token counts are priced from OpenRouter's listing of the same model
  (or a conservative $20/M when it isn't listed).
- Only paying subscribers are metered: admins and complimentary Premium accounts (plan set
  by hand, no Stripe subscription) stay unlimited. With the metering vars unset, Premium
  behaves exactly as before.

## How it's built

- **Next.js 15** (App Router) + React 19 + TypeScript, **Tailwind CSS v4**
- **Postgres** via `pg` — Supabase, Neon, RDS or local all work.
  Schema is created idempotently at boot (`lib/db.ts`).
- **Auth.js v5** (`next-auth@beta`) with JWT sessions — Credentials + optional Google provider.
  User/household records live in our own tables (no adapter needed).
- **OpenAI-compatible chat completions** via the `openai` SDK against OpenRouter or a direct
  provider (`lib/ai-providers.ts`) — `app/api/chat/route.ts` runs a
  streaming agentic loop (chat completions → `tool_calls` → tool results → repeat) and relays it
  to the browser as Server-Sent Events. Tools: `list_library`, `search_imdb`, `get_title_details`,
  `add_title`, `update_title`, `delete_title`. Provider + model are a global app setting (admins
  pick them in Settings; stored in the `app_settings` table), falling back to OpenRouter with
  `OPENROUTER_MODEL`, then `deepseek/deepseek-v4.1-flash-1017`.
- **OMDb API** for IMDb metadata (IMDb ids/links, plots, ratings, release dates) and **TMDB**
  for high-res poster art and official YouTube trailers. All enrichment flows through one
  engine (`lib/enrich.ts`): create/assistant adds, the per-card backfill and the
  bulk "Go fetch" sweep share the same fill-gaps-only rules, and `titles.enriched_at`
  remembers failed lookups so they aren't retried on every board load.

### Data model

```
households 1 ─── * users        (role: owner | member)
households 1 ─── * titles       (status, rating, imdb fields, addedBy)
invites: pending email → household links, accepted by a verified account
```

All title queries are scoped to the signed-in user's household, so every member sees and manages
the same list.

## Deploying to production

### Option 1 — Docker (recommended for self-hosting)

Use Postgres (including Supabase), not a local SQLite file. Set `DATABASE_URL`, a randomly generated `AUTH_SECRET`, and your public `AUTH_URL` in `.env`:

```bash
cp .env.example .env
docker compose up -d --build
```

The image includes public assets and Next's standalone server. Build-time placeholders never connect to a database and are not runtime credentials. Compose requires the real Postgres URL and auth secret at runtime. The `/api/health` endpoint checks database readiness. A `watchlist-data` SQLite volume is no longer used; never treat an old SQLite file as a backup of the current app.

Put the app behind an HTTPS reverse proxy and set `AUTH_URL=https://your-domain`. Optional integrations are forwarded from `.env`; public AdSense identifiers are build arguments, so rebuild after changing them. Schema initialization adds missing columns idempotently when the app first connects. Test a new release against a separate database before production.

**Backups:** use your Postgres provider's backup service or `pg_dump` with a compatible PostgreSQL client:

```bash
pg_dump "$DATABASE_URL" --format=custom --file=watch-list-backup.dump
```

Verify recovery into a **new empty database**, using its connection string as `RESTORE_DATABASE_URL`:

```bash
pg_restore --dbname="$RESTORE_DATABASE_URL" --no-owner --no-privileges watch-list-backup.dump
```

Keep backups encrypted and separate from the running service; test restore periodically.

### Option 2 — Node on a VPS

Use Node **22.12 or newer**, install the exact lockfile, configure Postgres/auth runtime variables, and run:

```bash
npm ci
npm test
npm run build
npm start
```

Use systemd or another process manager and an HTTPS reverse proxy. Back up the Postgres database as above; the repository contains no database file. Never build or test using production `.env.local` when fixture data will be changed.

### Option 3 — serverless

Supply a hosted Postgres connection string and `AUTH_SECRET` in the deployment environment. For Supabase, use the pooler endpoint appropriate to your deployment and keep TLS verification enabled. No SQLite/Turso compatibility is provided. The current process-local rate limiter is a documented deferred risk: multi-instance deployments need shared throttling before broader public use. See `docs/audit-findings.md` for selected fixes and deferred risks.

### Account verification

Password signup creates a private household; a claimed email never automatically grants access to another household. In Settings → Your account, request an expiring, single-use verification link before accepting household invitations. Configure Gmail SMTP for this flow. Verified Google email can establish email ownership for new Google accounts; an existing unverified password account must verify from its password session before Google can be linked. `ADMIN_EMAILS` applies only to verified accounts; explicit database `is_admin` grants remain operator-controlled. Existing household memberships are preserved; existing credentials accounts are not silently marked verified.

### Production hardening included

- Security headers on every response (`X-Frame-Options: DENY`, `nosniff`, referrer & permissions policies)
- Rate limits: sign-up (5 / 15 min per IP), login failures (10 / 15 min per email, then locked out
  for the window), AI chat (30 / 5 min per user), IMDb lookups (60 / min per user)
- `AUTH_SECRET` is mandatory in production — the server throws a clear error instead of
  silently signing sessions with a dev fallback
- `/api/health` reports DB reachability plus which optional features are configured
- Error boundaries (`error.tsx`, `global-error.tsx`, `not-found.tsx`) and a loading state
  so failures never white-screen

## Dependency and verification baseline

Next remains on the patched 15.5 line. The lockfile explicitly overrides Next's old PostCSS and image-processing dependencies; `next-auth` uses the app's patched Nodemailer through its existing override. Validate CSS compilation, local image transformation, credentials/Google flows and email transport when updating these packages. Vitest/RTL cover behavior; Playwright and dedicated Postgres fixtures cover integrated flows. Do not run fixture scripts against the production household.

## Layout verification and audit

Run `npm test` for focused regression tests. Real API/browser checks use the dedicated fixture database documented in [the implementation record](docs/four-layout-implementation.md), never a production household. The repository's local `.env.local` may point to production, so use the documented isolated environment.

The [audit findings and decisions](docs/audit-findings.md) record the selected fixes, evidence and explicitly deferred risks. [Release and rollback notes](docs/audit/release-notes.md) describe the additive schema changes and email-verification requirements.

## License

[MIT](LICENSE) © 2026 AI Learning Center LLC. Bundled icon assets keep their own licenses
(see [`licenses/`](licenses/)).

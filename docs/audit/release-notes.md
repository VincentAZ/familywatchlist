# Four-layout release notes

## User-facing changes

Layout in navigation and Settings → Your display offers Classic, Spotlight, Shelves and Board with screenshot previews. Appearance is independently Household style, Light or Dark. Both preferences belong to the signed-in account and apply on the next load of another device. Classic and the current household style remain the defaults; no title data is converted.

Search, add/edit, notes, moves, ordering, ratings, season controls, readiness overrides, trailers and metadata actions use one shared controller. Layout changes preserve the active collection state and do not reload or reconcile the list. Widgets share that title snapshot.

## Security and operational changes

- Registration creates a private household; email ownership must be verified before accepting an invitation or receiving an email-allowlisted admin role. Existing household memberships and explicit database admin flags are preserved. Google linking requires a verified Google profile and will not silently link a preclaimed, unverified password account.
- Settings supports requesting a 30-minute, single-use verification email. Delivery uses the existing optional Gmail transport. With no email transport, Google users can verify through Google; credentials-only installations must configure email before new invitations can be accepted. Email tokens are hashed and scoped to the signed-in account.
- Server poster health checks follow only approved public artwork CDNs, validating redirects. Custom poster URLs still render in the browser; the server does not probe arbitrary destinations.
- Subscription processing reads current Stripe state under a per-account lock. Included credits use one subscription-period idempotency key for bootstrap and invoice grants. The separately backlogged ledger/cache durability issue remains.
- Docker and backup documentation now use Postgres, and the image runs as the nonroot Node user. The dependency lockfile is upgraded within the existing Next 15 branch.

## Rollback

The prior application revision is `ab5318364484bda797454e144721522683004c2b`. Prefer rolling back only the new presentation while retaining selected security and billing fixes. Returning to the entire prior revision reintroduces the documented security and correctness defects.

Classic is available as the immediate per-account fallback. An operator can also temporarily force the server-rendered appearance to Classic without altering household titles. Additive `users.layout`, `users.color_mode`, `users.email_verified_at` and `email_verifications` can remain when rolling back code; do not drop columns or reverse title data.

## Explicitly deferred

WL-A13 (ledger/cache durability), A14 (widget outbound communication), A15 (general multi-step transactions), A18 (long assistant chats), A21 (local stale build output) and A23 (distributed throttles) remain backlogged by Vincent's decision. No live provider calls or production household mutations are part of verification.

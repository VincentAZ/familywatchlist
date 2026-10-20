# Isolated application baseline

Date: 2026-10-19
Source commit: `ab5318364484bda797454e144721522683004c2b`
Result: **16 fixture-only HTTP/Postgres checks passed; clean install/build/typecheck passed.**

This is evidence for the existing application before remediation and layout extraction. It does not verify the proposed four layouts, fix any audit finding, or prove all application paths correct.

## Environment

- Unchanged tracked-source snapshot: `/tmp/watch-list-audit-20261019`.
- App: `http://127.0.0.1:3199`, Next production server, audit-only signing secret.
- Separate Postgres 15 container: `watch-list-audit-pg-20261019`, purpose label `watch-list-isolated-audit`.
- Cached image: `pgvector/pgvector:pg15`, image ID `sha256:bd12d6788a617f4147d5a2ae0b56d07921398adabfe5a033bd3f50c245df55a1`.
- Only published database port: `127.0.0.1:55439`. Database `watch_list_audit`; data stored in disposable tmpfs.
- Three synthetic `@example.test` accounts in two fixture households. Sessions were held in memory; no cookie jar was saved.
- Runtime environment supplied explicitly, without inherited production or third-party credentials. Health response confirmed AI, IMDb, TMDB, email, billing, webhook and ad integrations disabled.
- Test database connection uses `sslmode=disable` solely for the loopback fixture service. No production SSL configuration was altered.
- Independent clean source/install/build snapshot: `/tmp/watch-list-clean-build-20261019`. Unlike the initial source baseline, its dependencies were installed with `npm ci`, not reused by symlink.

## Evidence

- [Fixture HTTP/Postgres script](integration-baseline.cjs)
- [All 16 results](integration-results.json)
- [Clean install output](clean-install.log)
- [Production build output](clean-build.log)
- [Typecheck output](clean-typecheck.log)

The integration script is deliberately fixed to the two loopback ports and audit database name. It performs writes only to that disposable fixture database. Do not adapt it to a production origin/database. The initial fixture registrations use the real registration endpoint; household relationships and season availability are seeded directly in the fixture database to avoid email and metadata-provider calls.

## What passed

1. Correct dedicated database and all external integrations disabled.
2. Unauthenticated protected routes return 401.
3. Fixture registration, credential sessions and two-household setup.
4. Created titles are shared with another household member.
5. A different household cannot list, modify or delete those titles.
6. Invalid title/status inputs and premature ratings are rejected.
7. Notes, explicit sort values, movie movement and ratings persist for both members.
8. Finishing a series frontier advances placement to the next season.
9. Per-season ratings enforce eligibility and persist.
10. First-episode/binge readiness overrides affect authoritative list placement.
11. Explicit season placement survives automatic reconciliation.
12. Customization changes are shared within a household, isolated across households, and recorded/reset through version history.
13. Member rename restrictions and administrator boundaries.
14. Export remains household-scoped.
15. Deleting a fixture title removes only that requested title.
16. Billing-disabled response does not claim an active paid subscription.

These are sequential API/database checks. They do not cover browser rendering, filtered drag indices, offline UI recovery, account-level appearance (not implemented), concurrent transactions, third-party integrations, payment flows or all entitlement configurations.

## Reproduction outline

Use an isolated tracked-source checkout at the snapshot path above; omit production env files and cookie jars. Install its locked dependencies and build with a local audit-only AUTH_SECRET, local AUTH_URL and inert Postgres URL. Start a separate disposable Postgres instance, then start that production build against it. No optional service keys should be supplied.

The fixture database/container used:

```sh
docker run --detach --rm \
  --name watch-list-audit-pg-20261019 \
  --label purpose=watch-list-isolated-audit \
  --publish 127.0.0.1:55439:5432 \
  --tmpfs /var/lib/postgresql/data:rw \
  --env POSTGRES_DB=watch_list_audit \
  --env POSTGRES_USER=audit \
  --env POSTGRES_PASSWORD=audit-local-only \
  pgvector/pgvector:pg15
```

App DATABASE_URL: `postgresql://audit:audit-local-only@127.0.0.1:55439/watch_list_audit?sslmode=disable`. Use an explicit isolated environment rather than starting from the working repository's env files.

With that fixture server running:

```sh
node docs/audit/integration-baseline.cjs
```

The script loads pg from the isolated snapshot's node_modules. Start with a fresh disposable fixture database for an exact rerun. Keep the full JSON results and process exit status. When finished, stop only this fixture server and named container; --rm and tmpfs remove the fixture database. No existing containers or production services should be stopped.

## Audit interpretation

These passing checks strengthen confidence that the existing API/season/customization behavior can be preserved during controller extraction. They do not change any finding's **Needs decision** status. The audit's reproduced defects and proposed remediation grouping remain unchanged.

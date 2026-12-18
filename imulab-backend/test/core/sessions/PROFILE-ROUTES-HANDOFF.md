# CORE-08 candidate: server-saved profile routes

30 October 2026. Candidate for CORE -> QA -> TL review, stacked on `871fed9` (policy) and `f33ad10` (validation). Not accepted CORE-08, and no managed or phone evidence.

## What it adds

- `GET /profile` returns `{version, profile, updatedAt}`; `{version: 0, profile: null, updatedAt: null}` when nothing is saved.
- `PUT /profile` takes `{expectedVersion, profile}` (validated by `validateProfileSave`) and returns the same shape. The version is the repository revision. Stale versions, a repeated first save and a concurrent first save return 409 and change nothing.
- The record id is the authenticated subject, never a request value. Body fields such as `clientId` are rejected.
- Routes are enabled only when the session configuration carries `profile: { collection }`. Without it the server is unchanged.

## Changes to previously accepted files (TL-owned, please review first)

- `src/auth/sessionAuthority.mjs`: `refreshContext` replaces a record id equal to `SUBJECT_RECORD_ID` with the verified principal id, so a lock can name the subject before it is known. No other behaviour changes.
- `src/persistence/records.mjs`: exports `SUBJECT_RECORD_ID`.
- `src/handlers/sessionHandlers.mjs`: `bearer` is now exported, so credential parsing is not duplicated.
- `src/auth/applicationSession.mjs`: accepts the optional `profile` key, registers the two profile policies and exposes `profile`. A `policies` option is still rejected.
- `src/application.mjs`: routes `/profile` to the new handler with the `standard` admission group.

New files: `profilePolicy.mjs` (earlier commit), `applicationProfile.mjs`, `handlers/profileHandlers.mjs`.

## Decisions for TL

- Storage collection for profiles, and whether a legacy collection's SQL invariants suit the record shape `{id, profile, updatedAt}`.
- Capability names `profile.read` and `profile.write`, and how they are granted at invitation.
- Whether `UNIQUE_CONFLICT` and `STALE_REVISION` both map to a 409 with the same message (current choice).
- Idempotent retry of an ambiguous save is not implemented; each request uses a fresh key.

## Evidence

```sh
node --test imulab-backend/test/core/sessions/profile-routes.test.mjs
node --test imulab-backend/test/core/request-validation/profile-save.test.mjs imulab-backend/test/core/sessions/profile-policy.test.mjs
```

20 of 20 synthetic checks pass (6 routes, 8 validation, 6 policy). Route tests run real handlers, service and policy over HTTP against a synthetic in-memory stand-in for the session authority. They cover save, reopen, stale and duplicate saves, athlete A/B isolation, revoked capability and session, and malformed requests.

## Not verified

Managed runs (CORE-05) and any phone run remain open. Database-backed local results are in the sections below.

## Partial verification, 30 October 2026 (no database)

Run on the stack tip with the original repository's installed `pg` and `jose` linked read-only, then unlinked. Every module touched by this candidate (`application`, `applicationSession`, `sessionAuthority`, `sessionHandlers`, `profileHandlers`, `applicationProfile`) loads with real dependencies. These suites pass: `auth` 7, `startup` 9, `supabaseProvider` 41, `request-validation` 6, `profile-save` 8, `profile-policy` 6, `profile-routes` 6. `sessionClock` passes 9 and fails 1: the single failure is its real-PostgreSQL test, which stops because `CORE04_TOOL_ROOT` and `CORE04_POSTGRES_BIN` are unset. That file and `sessionClock.mjs` are unchanged by this stack.

Still unrun, and required before QA: the database-backed suites (`sessionStore`, `sessionAuthority`, `sessionLifecycle`, `application-http`, persistence). The reviewed PostgreSQL 17.6 tooling is not on this machine; restoring it needs a download from the public npm registry (`@embedded-postgres/darwin-arm64@17.6.0-beta.15`) and a scope decision recorded in `CORE05_LOCAL_EXPERIMENT_RELEASE.md`.

## Database-backed verification, 30 October 2026

Tooling restored per `CORE05_LOCAL_EXPERIMENT_RELEASE.md`: `pg@8.23.0` and `@embedded-postgres/darwin-arm64@17.6.0-beta.15` installed with scripts disabled into a scratch folder outside the repository, resolved integrity matching the reviewed SHA-512, symlink hydration script read before it was run, `postgres (PostgreSQL) 17.6`. Run with `TMPDIR=/private/tmp` (macOS socket path length) and `--test-concurrency=1`. Private Unix sockets only; the network guard recorded zero attempts.

On the stack tip (shared-file edits and the new profile code included): `sessionClock` 10/10, `sessionStore` 22/22, `sessionAuthority` 32/32, `sessionLifecycle` 32/32, `application-http` 18/18, persistence `repository` 22/22 and `corrections` 11/11. The edits to `sessionAuthority.mjs`, `sessionHandlers.mjs`, `applicationSession.mjs`, `application.mjs` and `records.mjs` changed no existing result.

New `profile-http.test.mjs` (3 scenarios, real PostgreSQL, real session authority, policy and HTTP routes, synthetic provider only): profile access is denied until a capability is granted; save, then reopen after a database restart; stale and duplicate saves return 409; athlete B reads an empty profile and cannot write or choose athlete A's record; revoking `profile.write` or all capabilities denies the next call; logout makes the next call 401; rows end as one per athlete with matching `client_id`.

## Storage: migration 0004 `athlete_profiles` (draft for TL registration)

The database run showed `patients` was the wrong home: it would take the one patient row allowed per client, which laboratory work needs. This candidate adds a dedicated table instead; the routes use `profile: { collection: "athleteProfiles" }`.

- `src/persistence/migrations/0004_athlete_profiles.sql`: `imulab_private.athlete_profiles(environment, id, revision, data)` with the legacy record checks, a foreign key to `users`, and a check that the record's `clientId` equals its `id` and that `profile` is an object. Forced row-level security with the same environment-and-principal policy, the same revision-history and no-delete triggers, and no access for PUBLIC, `anon` or `authenticated`. `grantRuntime` already gives the runtime role SELECT, INSERT and UPDATE only, and the test confirms it has no DELETE or TRUNCATE.
- `migrate.mjs` registers the file as migration 4 (TL owns this registration). `records.mjs` adds `profileCollections` and `repositoryCollections`; the legacy `collections` stays at the original eight so a legacy snapshot import still requires exactly eight.
- Existing tests pinned the ledger at three migrations. Only their expected numbers and names changed: `repository.test.mjs` (version 3 to 4 in four places, applied 2 to 3 once), `sessionStore.test.mjs` (version 3 to 4 twice, applied 1 to 2 once, and the manifest name list). No assertion was removed or weakened.
- Verified on PostgreSQL 17.6: new `athlete-profiles.test.mjs` 3/3 (expansion from version 3 to 4 records one ledger row and keeps existing data; one profile per athlete per environment; identity, shape and credential-key checks; revision-by-one and history; no delete; runtime privileges; row-level security by environment and principal). Regression after the change, all passing: `sessionClock` 10, `sessionStore` 22, `sessionAuthority` 32, `sessionLifecycle` 32, `application-http` 18, `profile-http` 4, `profile-routes` 6, `profile-policy` 6, `profile-save` 8, `request-validation` 6, `repository` 22, `corrections` 11, `auth` 7, `startup` 9, `supabaseProvider` 41. `sessionAuthority` showed 2 failures once in an earlier pass and passed in five later runs, with and without this change; that one-off is not reproduced.

Not covered: applying 0004 to a managed Supabase database (needs the CORE-05 run and a specific approval), the managed worker still starts without a `profile` option so no profile route is enabled there, and no backup or restore test was repeated for the new table.

Still open: the managed application-session run (CORE-05), token refresh, and every phone and staging check.

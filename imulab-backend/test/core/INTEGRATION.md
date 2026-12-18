# CORE-01 / CORE-02 handoff

Branch: `codex/sprint-core-access`. Starting commit: `a6f4acf`.

## Applied in CORE-owned files

- `src/auth/userDto.mjs`: allowlisted string presentation fields; unknown fields, password/hash/salt/token/recovery data and nested objects are excluded. Null avatar remains compatible. It is a response projection, not an authentication mechanism.
- `src/handlers/authHandlers.mjs`: login/photo responses use that DTO. Both `/users` and `/users/by-email` return a uniform 403 without consulting the store. They remain disabled even for a demo login token because this baseline has no trusted session validation. Prototype password login operates only in explicit demo mode; other modes return 503 before reading credentials.
- `src/env.mjs`: explicit `IMULAB_RUNTIME_MODE=demo|production`; `NODE_ENV=production` cannot coexist with demo mode. Missing/unknown mode and invalid listener settings fail with static messages. Dotenv respects shell values and removes enclosing quotes. Demo listener defaults to loopback; phone testing requires explicit `HOST=0.0.0.0`.
- `src/server.mjs`: dotenv and validation precede dynamic router/seed/worker imports, store initialization and listen. Startup errors do not print environment values or exception stacks. Request errors no longer echo exception text. Worker starts after successful listen.
- `src/lab/seed.mjs`: accounts, consent, maps and demo results initialize only in explicit demo mode. Direct production initialization is a no-op, including on a previously seeded store. Invalid/conflicting mode throws before writes. Demo result payloads build only when demo seeding runs.
- `src/claudeClient.mjs`: SDK construction is lazy, after environment initialization; absent/placeholder AI key fails without constructing a client.
- `testClaudeConnection.mjs`: the manual vendor probe validates environment before loading its SDK and prints safe failures. This probe was not executed against a vendor.

## Production gate

**Production startup intentionally exits 1 in this baseline.** Identity, resource authorization and a production repository have not been selected/integrated (`TL-02`, `CORE-04/05/06`). Supplying a URL, JSON file path or API key cannot turn those missing implementations into a valid production configuration. There is no `READY=true` override. This change does not provision identity/storage, hash existing demo credentials, migrate records, or authorize the remaining demo APIs.

When those dependencies are implemented, TL/CORE must replace the production rejection with validation of the actual selected identity/repository configuration and safe initialization, retain validation-before-import ordering, and keep `initLabStore()` demo-only. A store containing legacy demo records requires a separate reviewed migration; CORE-02 does not delete them. Production must never reuse the demo JSON store.

Explicit local demo command, from `imulab-backend`:

```sh
IMULAB_RUNTIME_MODE=demo node src/server.mjs
```

## TL integration required — NOT APPLIED

The following shared files have not been edited. Neither ticket is ready for integration sign-off until the relevant shared changes and tests pass.

### CORE-01: remaining roster and client contracts

1. `src/handlers/panelHandlers.mjs`, `handleGetPartnerClients`: this alternate user-list endpoint currently drops only `password`, so a persisted `passwordHash` or other credential would still leak. Disable it with the same uniform 403 until trusted session/resource authorization is wired. A minimal proposed patch is `tl-roster-lockdown.patch` next to this document. Do not infer authorization from the path partner ID, query parameters, headers claiming a role, or the prototype login token. On eventual authorized re-enable, map every user through `toUserDto` rather than spreading stored records.
2. Client `services/contracts.ts`, `providers/httpBackend.ts`, `services/api.ts`: user responses must be `SessionUser` (or a separately named safe DTO), never the persistence/mock `User` type requiring `password`. `getUserByEmail` and user-list/roster call sites must preserve 403 as unavailable, not retry with mock data. `lib/types.ts` may retain an internal demo credential type; do not expose that type as the HTTP response contract. No new permission/actor contract is introduced by this patch.
3. Re-enable lookup/list only after CORE-05/06 define a server-validated actor and a resource/capability policy. This handoff deliberately provides no bypass actor parameter.

### CORE-02: strict client selection and build configuration

TL owns `services/backend.ts`, all provider files, `.env.example`, `eas.json`, and manifests. Apply this complete selection contract centrally:

| Client configuration | Required result |
| --- | --- |
| Missing/unknown `EXPO_PUBLIC_IMULAB_RUNTIME_MODE` | Fail with a static configuration error; instantiate no provider |
| Explicit `demo`, explicit `mock` | Demo provider permitted |
| Explicit `demo`, explicit `hybrid`, valid Garmin base URL | Existing hybrid demo permitted; label as demo |
| Explicit `demo`, explicit `http`, valid API base URL | HTTP only; errors and invalid login remain errors/null |
| Explicit `production`, explicit `http`, valid HTTPS API origin | HTTP only; no mock/hybrid or credential fallback |
| Production with missing/unknown/mock/hybrid backend, blank/malformed/relative/credential-bearing/non-HTTPS URL | Fail before provider construction |
| HTTP or hybrid with a missing/invalid required URL in any mode | Fail; never switch to mock |
| Production EAS profile declaring demo mode | Reject build/configuration |

Use the raw API origin for production validation before any Metro/localhost rewriting. Reject localhost/loopback production origins. Do not make `__DEV__` authorize mock credential fallback: remove fallback from `authenticateWithDevFallback` (retain the exported name if needed for compatibility). A failed explicit HTTP authentication must remain failed even in a development build. Keep mock/hybrid creation reachable only from the explicit demo selection. Decide public naming with TL before integration; the proposed public mode matches backend `IMULAB_RUNTIME_MODE`.

Set production runtime/backend flags in the production build profile, validate that a production profile cannot be overridden to demo, and supply the real approved HTTPS origin through the existing environment mechanism. Do not invent a deployed origin. `.env.example` should document explicit local demo and disabled production status. `npm start` must not force demo mode; an optional separate `dev:demo` script may explicitly select demo. Add the CORE test command to the centrally owned check/CI configuration when integrating.

### Required shared regression checks

- `/partners/:id/clients` with absent, forged and demo tokens returns the same 403 and no user record. On future authorized re-enable, inject synthetic `password`, `passwordHash`, `password_hash`, recovery/token and unknown credential fields; none may serialize.
- The client matrix above, including `__DEV__=true` with explicit production/HTTP, produces no mock calls on configuration failure, HTTP rejection, outage or invalid credentials.
- Production EAS environment cannot select demo, and production requires the actual approved API origin.
- Client typecheck after DTO changes. Audit baseline already has unrelated type/lint failures; their owners retain those fixes.

## Verification

Commands from `imulab-backend`:

```sh
node --test test/core/*.test.mjs
npm run check
```

The CORE tests use Node's built-in test runner, temporary synthetic stores and no installed vendor dependency. They prohibit fetch. The startup subprocess fixture replaces the HTTP listener, Garmin worker and SDK with local test doubles, while exercising the real entrypoint, environment loader, router, seeding and AI wrapper. It does not bind a socket, run a vendor worker or send AI requests. Node 24.13.0 was used; the startup test fixture uses `node:module` `registerHooks`.

The original audit's credential reproducer is represented by the actual in-process `/users/by-email` and `/users` route tests, including unknown emails and forged tokens. Production seed tests compare stored bytes and cover restart after demo samples were removed. The later authentication/authorization, durable storage and vendor tickets remain outside this task.

Local verification: all 16 CORE regression tests passed; `npm run check` passed; the manual AI script passed syntax-only checking; `git diff --check` passed; `git apply --check` accepted the proposed roster patch without applying it. No live service, outbound message, deployment, push or branch merge was performed. The authorized owned-file commit is reported in the task closeout.

## Acceptance status

| Ticket criterion | Status in this worktree |
| --- | --- |
| CORE-01: safe lookup/list/login responses | Applied for CORE auth handlers; safe allowlisted DTO and uniform lookup/list denial verified. Shared partner roster patch still requires TL integration. |
| CORE-01: restricted enumeration and safe audit reproducer | Actual `/users` and `/users/by-email` route probes deny absent/forged/demo credentials without a store lookup. Alternate roster is the explicit shared dependency. |
| CORE-02: no production identity/result seeding | Direct production init performs no writes or reconstruction; known-account record, revoked consent and store-byte preservation tested. |
| CORE-02: validate before clients, safe invalid config failure | Actual startup rejects before runtime imports/listen; dotenv ordering and safe output verified with local SDK/listener doubles. |
| CORE-02: no silent production mock selection | Backend rejects unsupported production startup. Shared client provider/build selection remains with TL and is specified above. |

Changed CORE files are the seven runtime/probe files listed above plus `test/core/auth.test.mjs`, `test/core/startup.test.mjs`, `test/core/fixtures/startup-probe.mjs`, this handoff, `TL-02-REVIEW.md` and the proposed shared patch. No shared runtime/config, schema, migration or original-checkout file was changed.

`TL-02-REVIEW.md` records conditional agreement, identity/authorization/transaction/error blockers, fixture and legacy-adapter gaps, and a reuse-first selection proposal. The `0.1.0-draft.1` candidate remains unfrozen; no dependent implementation was undertaken.

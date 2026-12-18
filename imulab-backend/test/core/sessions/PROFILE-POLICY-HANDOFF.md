# CORE-06 groundwork: own-profile resource policy

30 October 2026. Candidate for CORE -> QA -> TL review, stacked on `f33ad10`. Not CORE-06 completion.

`createOwnProfilePolicies({ collection })` in `src/auth/profilePolicy.mjs` returns frozen, deny-by-default policies `profile.read` and `profile.save` in the exact shape `createSessionRuntime` already accepts. They allow only a `client` actor whose subject id is the record id, with `profile.read` or `profile.write`, one matching lock, and a fixed action allowlist. History, other athletes, other collections, partner, admin and service access are denied. Capabilities are re-read from SQL on every repository check, so revocation applies to the next read, replay and commit.

No route, runtime wiring, storage, migration, dependency, shared file or frozen contract changed.

## Decisions for TL

- The storage collection is a required parameter. Tests use `patients`; CORE-08 must choose.
- Capability names `profile.read` and `profile.write` and "record id equals subject id" are proposals. Coach, consent-limited and admin access are not covered.
- Wiring into `createApplicationSession` (which currently rejects a `policies` option) is a separate reviewed change.

## Evidence

```sh
node --check imulab-backend/src/auth/profilePolicy.mjs
node --test imulab-backend/test/core/sessions/profile-policy.test.mjs
```

6 of 6 synthetic checks pass. These are unit checks of the policy function, not a database or HTTP isolation run.

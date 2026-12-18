# QA-02 selected identity/store adapter preparation

Scope: **fixture/scaffold preparation only; QA-02 NOT PASSED**. TL-02 **1.0.0 is FROZEN** at `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`. The authorized notice `ce3fffd13306cd62dfb4e91d4fdcf7548250bc3d` was cleanly merged into the QA branch at `e05f5f686b15b8bc31857e4c93e0ee329eae0e11` before these changes. This supersedes older unresolved-selection wording without rewriting historical evidence.

Supabase Auth and PostgreSQL are selected requirements, not provisioned or accepted implementations. QA adds no verifier, token signer, SQL driver, provider client, migration, HTTP route or runtime fallback. CORE supplies implementations; TL alone registers migrations, edits shared files and accepts integration. Applicable COACH grants/policy integration remain prerequisites. Paid resources, deployment, production, actual managed-provider calls and external vendor effects are not authorized.

## Prepared artifacts

- `tests/security/selected-adapter.mjs` pins the exact freeze manifest SHA-256 and verifies every normative artifact before importing TL's existing normalizer. It independently materializes all **117** canonical specifications with fresh per-case setup and an explicit clock descriptor. Expected outcomes, setup edits, controls, operation inputs and paired schedules remain verbatim in `canonicalSpecification`.
- Normalized state is **test setup only**. `requestSpecification` is still an action/reference specification, not an executable HTTP request or verified actor. Historical `fixture-identity`, `fixture-api` and session labels are deliberately not upgraded into configured managed identities. The future CORE binding must explicitly supply issuer/sub/provider-session/application-session/principal/bootstrap records, selected lifetime rules and reviewed HTTP mappings; no implicit records are manufactured.
- `createUnboundSelectedAdapter()` exposes exactly `reset`, `issueCredential`, `request`, `barrier`, `release`, `inspect`, `dispose`. Every operation rejects with `QA_ADAPTER_UNBOUND`. Even inspect/dispose cannot falsely claim store observations or cleanup. There is no driver registration, environment auto-binding, demo fallback or expected-response emulator.
- `tests/security/fixtures/selected-adapter-requirements.json` records the exact interface input names and **14 preparation requirements** covering credential negatives, clock boundaries, provider/JWKS failures, session bridge, durable tombstones, mapping/MFA, PostgreSQL/retry/pool/migration proofs and both dispatch/revoke orderings. These are specification/checklist items, not new runnable integration cases or exhaustive parent-ticket acceptance.
- New contract tests check frozen hashes (including tamper rejection), lossless/per-case normalization, catalogue references, unchanged orderings, blocked operations, credential-safe failures and unchanged access-matrix classification. Their passing result proves scaffold integrity only.

## Proof boundaries and sequencing

CORE-04 must provide actual disposable PostgreSQL restart, concurrency, uniqueness, rollback, migration/ID preservation, pool/privilege isolation and uncertain-commit evidence. SQL mocks do not qualify. CORE-05 follows accepted CORE-04; CORE-06 follows accepted CORE-05. QA cannot bind this scaffold merely because an implementation exists on another branch: TL acceptance and exact reviewed integration are required.

Before each denial group, a separately reset complete setup must produce an authorized positive control through the real verifier/policy/repositories. Local synthetic verification may eventually substitute only the configured provider transport/session bridge. Neither a signed local token nor a provider double proves managed Supabase behavior. Actual managed schema, session bridge and logout/refresh need an explicitly approved isolated environment and separate accepted evidence. Fixtures contain no project endpoint, secret or connection string.

The canonical schedules stay distinct: revoke before durable `dispatch_started` means no admission/send; revoke after admission can still allow the already-admitted send, but no new admission or unauthorized result publication. The scaffold never promises no-send-after-revoke in the second ordering and never dispatches an effect.

## Run preparation safely

```sh
node ops/qa/run.mjs contracts --output /tmp/imulab-qa-selected-contracts
node --import ./tests/security/network-guard.mjs ops/qa/prepare-selected-adapter.mjs
node ops/qa/run.mjs security --output /tmp/imulab-qa-selected-security
node docs/technical-lead/sprint/checks/classify-security.mjs /tmp/imulab-qa-selected-classification.json
```

Run separately: the preparation CLI deliberately exits **2 (blocked)**; the security lane still exits **1**. The CLI emits the TL normalizer's specification-only summary followed by a JSON inventory containing only case IDs, proof requirements, statuses and tested-HEAD metadata. It does not dump normalized actors, sessions, raw health data or credentials. No test adapter operation is executed by preparation.

The **117 canonical specifications** and **14 selected requirements** are separate catalogues, not additions to or completions of the existing **354-case matrix**. That matrix stays **54 runnable / 300 blocked**. Existing security remains **13 pass / A45 fail**, with **C10 resolved fixture assertions**, exact 403/503 holds and future enabled-route 401 controls retained. No skip/todo/waiver or passing-security claim is introduced.

Exact source-commit results are recorded in `evidence/selected-adapter-preparation.json`. Earlier reports retain their original snapshots. New QA summaries continue to distinguish tested `commit`/`dirty` from `historicalInventorySnapshot`. Warning classification remains independent: no source or generated warning is fixed, suppressed or reclassified by this scaffold.

## Handoff requirements

TL/CORE should supply accepted implementation commit(s), registered migration paths/order, the actual test-only adapter export and safe reset/disposal/inspection contract, reviewed route/credential bindings, deterministic barrier hooks and separate PostgreSQL versus managed-provider evidence. QA will connect only after release of that integration scope. This scaffold grants none of those approvals.

All new edits are QA-owned. Main/production and other owners' runtime code remain untouched by QA; the authorized clean merge only imports already reviewed integration history. No push, service startup, paid resource or vendor action is performed.

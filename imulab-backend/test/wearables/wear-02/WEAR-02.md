# WEAR-02 — provider-neutral fixture/specification handoff

Prepared 21 September 2026. **Preparation only; WEAR-02 runtime is not accepted.** Garmin remains unavailable.

Owner branch: `codex/sprint-wearables`. Clean fast-forward merge of dispatch `ce3fffd13306cd62dfb4e91d4fdcf7548250bc3d` preserved the earlier WEAR commits. Frozen contract: TL-02 `1.0.0`, commit `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`. The source of permission is `docs/technical-lead/sprint/TL-02_FREEZE_NOTICE.md`; only provider-neutral WEAR-02 preparation was released.

## Deliverables and evidence boundary

- `fixtures.mjs`: 43 scenarios with complete synthetic starting records, explicit provider-double descriptions, operation inputs, expected results and schedules. Every lifecycle scenario is marked `BLOCKED_DRIVER_BINDING`.
- `fixtures.test.mjs`: frozen artifact hash checks, canonical fixture normalization, scenario consistency and assertion negative controls. These tests do not execute a lifecycle, identity verifier, token vault, database or vendor transport.
- `verify-observation.mjs`: test-only assertions for future observed results, captured unfiltered response bodies/logs and unchanged metric history. It does not supply a driver or compute a lifecycle outcome.
- This handoff: acceptance mapping, future adapter requirements, unresolved vendor inputs and TL-owned integration requests.

No production source, route, provider, shared type, package/config, migration, frozen document or canonical fixture is changed. The existing WEAR-01 hold remains the operative behavior. `fixture-cloud` exists only in this fixture package; it is not registered as an application provider. The conditional positive cases cannot enable Garmin.

## Specification vocabulary

Use the frozen `fixture-input-v1` normalizer from `docs/technical-lead/sprint/checks/validate-contract-fixtures.mjs`. Each scenario names a complete setup and applies ordered `setupEdits`. Nested values replace rather than deep-merge, and each case receives an isolated clone. No scenario name creates implicit identity, permission, account links or provider evidence.

`begin`, `complete` and `refresh` are test operation aliases, not new HTTP endpoints or an OAuth grant/version. `request.actorRef` and `sessionRef` refer to fixture records for the selected CORE adapter; runtime request bodies must never contain a trusted actor or `setupEdits`. `credentialVariant` tells the future adapter what actual synthetic credential to issue or invalidate, never what verification result an API should trust.

`input.providerAdapterReceiptRef` selects the explicitly declared local provider double. It is fixture-only transport configuration, not a client-submitted authority. Success requires a future independently exercised provider adapter to supply matching external identity, permission and credential-binding evidence. A string receipt reference, authorization artifact, email, external ID or nonempty code is insufficient at runtime. Doubles use no provider URL, grant type, signing method, real scope name or secret bytes. Their exact wire encoding remains blocked on approved vendor specifications.

The fixture's ten-minute intent lifetime (09:55–10:05 UTC, with five minutes remaining at the 10:00 test clock) is a deterministic synthetic test value, not a chosen Garmin or application lifetime. The valid-before/expired-at/expired-after cases specify the exact `now >= expiresAt` denial boundary; the approved intent lifetime must be bound later. Return URLs use reserved `.invalid` hosts and an explicit fixture registration list; they are not registered deployment callbacks or approval of a real redirect scheme. Provider identity and credential-subject agreement are checked together; first-time linking does not assume that the caller can predeclare an authoritative provider subject.

`expected` is an internal test observation vocabulary, not a shared DTO. `httpStatus: null` and `errorCode: null` mean a vendor-dependent transport mapping is deliberately unspecified; they do not request null fields in an API response. The populated 400/401/403/404/503 codes follow frozen validation, identity, capability, resource concealment and unavailability precedence. The future structured `CAPABILITY_UNAVAILABLE` envelope does not replace WEAR-01's existing string error in this preparation.

Effects count committed logical changes by the operation under test, not SQL statements or the vendor protocol's HTTP round trips. One `providerInvocation` is one admitted invocation of an abstract provider operation; the approved protocol may require multiple requests. Independent revoke steps, minimal denial audits and reconciliation receipts are outside `accountLinkWrites` and are still required. Completion/refresh never writes a measurement or successful-sync timestamp. Verified authorization, verified ingestion and freshness are separate.

## Acceptance matrix

| WEAR-02 requirement | Synthetic specification | Evidence still required for runtime acceptance |
|---|---|---|
| Approved test account connects | Owned begin, matching identity/credential/permission completion, atomic intent claim, custody before connected response | Real approved Garmin handshake through verified CORE actor/policy and durable storage, under separately authorized sandbox execution |
| Arbitrary code/redirect rejected | Missing/unknown state, arbitrary artifact/client-claimed subject, unregistered or swapped/private return URL, wrong subject/client/provider/environment, mismatched provider identity/credential evidence, provider identity collision | Approved provider exchange and redirect rules; actual negative route tests and provider identity binding |
| Expired/replayed state rejected | One tick before expiry allowed conditionally, exact/after expiry denied, consumed state denied, concurrent completion admits one operation | Actual transactional claim, concurrent requests, restart and replay proof with the accepted repository |
| Refresh failure visible | Renewal positive control; rejected authorization requires reauthorization; dependency outage remains unavailable; uncertain outcome requires reconciliation; revoked link cannot revive | Approved refresh/rotation/expiry/revocation semantics and secret-store implementation; actual safe error/UI behavior |
| Secrets never reach client/logs | Explicit credential references, secret sentinels in provider failure, unfiltered response/log capture; assertion rejects leaks | Real synthetic issued-token and provider-response redaction tests, restricted durable custody, reviewed key/rotation access and safe DTO mappings |
| No falsely healthy connection | All authorization-only results retain unverified ingestion/unknown freshness, no last-sync timestamp and no metrics | WEAR-03/04/05 processing evidence before any observed metric or healthy ingestion claim |

Additional credential negatives cover missing, forged, expired, revoked, wrong-issuer/audience/environment and service credentials, unavailable verification, missing connect capability and a different athlete. A supported fixture-provider positive control precedes each denial group in a future run. The globally unavailable Garmin case deliberately rejects before credentials or parsing, even with ready/pull/rollout flags forced on.

## Durable admission, uncertainty and revocation

Use frozen `dispatch_started` ordering. Revocation committed before admission means no provider invocation. Admission committed first permits the one already-admitted effect to reach the provider even if revocation occurs before its send; no new admission or authorization-result publication follows. The paired schedules intentionally assert different effects. They do not promise that revocation can undo a request already admitted.

State claims, authorization fences, operation ownership and eventual link/credential metadata must use the accepted transaction boundary. Provider calls remain outside transactions. Uncertain exchange/renewal or failed credential custody cannot return connected or healthy; retain a reconciliation record and do not automatically replay without approved provider replay/reconciliation semantics. A refresh failure cannot rewrite old measurement timestamps or invent a successful ingest. Lifecycle cleanup and user-facing disconnect remain later WEAR-06 scope.

## Frozen provenance and revision preservation

The retained synthetic summary has internal `revision: 7` and independent opaque `sourceRevision: "vendor-z2"`. The derivative pins `{ summaryId, revision: 7 }`, keeps method/version and `containsSynthetic: true`, and remains `kind: synthetic` even with provider `garmin`. Lifecycle actions preserve this history exactly. Plan/AI transformations inherit synthetic provenance under the same frozen rule; this package implements neither those transformations nor ingestion.

Unknown source revision stays null with `not_supplied`; unknown correction ordering quarantines without replacing current data. `vendor-a9` is not ordered against `vendor-z2` lexically. `manual` is false for the synthetic records. No new metric/method registry, freshness threshold or observed Garmin data is approved. These are references to already resolved frozen semantics, not reopened product questions or an independent WEAR-05 dispatch.

## Future test-adapter binding — NOT IMPLEMENTED

Bind to the selected CORE adapter in `TL-02_PLATFORM_BINDING.md`, once CORE-04/06 and vendor prerequisites are accepted and TL explicitly releases implementation:

1. `reset({caseId, setup, clock})`: use the normalized setup in an isolated disposable PostgreSQL test namespace. Translate fixture aliases through reviewed mappings; never run these setups against real accounts or production. Record migrations and deterministic clock; do not fall back to the prototype maps.
2. `issueCredential({sessionRef, variant})`: use actual synthetic credential signing/verification and the configured provider/session bridge as required by CORE. Credentials remain request-local. The fixture's actor/session descriptions do not bypass current-session verification, ownership or policy.
3. `request({credential, method, path, body, requestId})`: TL must bind each operation alias to a reviewed real route/worker entry. Separate actual operation inputs from fixture transport/fault controls. Invoke the real verifier, policy, lifecycle and repositories; replace only the approved provider transport with the declared double. Never select application outcomes from `scenario.expected`.
4. `barrier(name)` / `release(name)`: implement the paired admission/revoke, concurrent claim and uncertain-outcome schedules using real transactions and process restart where required. A sleep or an in-memory map is not concurrency/restart proof.
5. `inspect({caseId})` / `dispose()`: capture committed logical effects, original public response bodies, logs, safe status and restricted synthetic summary history. Map generated aliases consistently without deleting unexpected fields or secret material before inspection. Feed observations into `assertWear02Observation`; dispose of the isolated store.

`verify-observation.mjs` scans fixed synthetic markers and exact expected projections. Its hand-authored matching observation is only a positive control of the assertion helper. Corrupted observations prove that the helper rejects false authorization, token leaks, replay, fabricated sync timestamps, source-revision substitution and synthetic-provenance loss. Neither a helper pass nor a mocked response proves runtime protection. Future driver tests must additionally track the actual synthetic credentials they issue and demonstrate that capture is complete; the fixed sentinels alone are not a general secret detector.

## TL requests and remaining prerequisites

No shared patch is needed to land this preparation. Later TL work must register operation-to-route/error/DTO mappings, exact action capabilities, authenticated transport, test-adapter integration and approved callback policy. CORE supplies accepted repositories, identity and policy; any domain migration needs an explicit owner assignment and TL registration. No package, shared contract or migration is added here.

Garmin inputs still required under TL-03: accountable program/application owner and documented partner approval; approved API products/permissions and current authorization/token/revocation specifications; sandbox identities and securely delivered credential references; registered exact redirects/callback destinations; supported identity binding, exchange/refresh/rotation/expiry and replay/reconciliation rules; event trust/retry rules for later ingestion; consent/retention/attribution requirements and an explicitly authorized verification plan. No protocol, commercial permission or live credential is inferred from repository placeholders or frozen provider-neutral contracts.

The earlier draft.2 provenance/revision questions are resolved by frozen `TL-02_FINAL_SEMANTICS.md`. Technical architecture selection is settled by TL/CORE; provisioned services, managed-provider compatibility and application acceptance remain separate evidence gates.

## Local verification

Run from the repository root, with Node's built-in test runner and no new dependency:

```sh
node --test imulab-backend/test/wearables/wear-02/fixtures.test.mjs
node --test imulab-backend/test/wearables/wear-01.test.mjs
node docs/technical-lead/sprint/check-ownership.mjs --owner WEAR --base ce3fffd
git diff --check
```

The first command also invokes the frozen normalizer's 117 specification checks and verifies its pinned artifact hashes. Its report explicitly says `applicationPolicyExecution: NOT_RUN`. Lifecycle cases continue to say `BLOCKED_DRIVER_BINDING`; no passing security baseline or completed WEAR-02 lifecycle is claimed. The WEAR-01 command exercises the existing disabled handlers/worker against synthetic local inputs.

Recorded results on this owner branch:

| Check | Result | Limit |
|---|---|---|
| WEAR-02 fixture consistency and assertion controls | 53 passed, 0 failed, including 43 scenario checks | No lifecycle/provider/repository implementation executed |
| Frozen contract normalizer and pinned hashes | 117 unique specifications normalized; all artifact hashes match | Specification integrity, not application policy acceptance |
| Existing WEAR-01 backend regressions | 7 passed, 0 failed | Existing disabled handlers/worker only |
| Existing WEAR-01 client regressions | 4 passed, 0 failed | Catalog and cycle consumer; no device rendering or live vendor connection |
| Ownership gate against `ce3fffd` | Passed; four WEAR-owned files, no denied paths | TL still reviews the specification and controls integration |
| Whitespace/diff check | Passed | No runtime or release claim |

Client regressions reused the original checkout's installed TypeScript through `NODE_PATH=/Users/christymarshall/Desktop/IMULAB_app/imulab-client/node_modules`; no dependency installation, symlink, lockfile or package change was needed. No database, listener, vendor call, deployment or paid resource was used. Full client build/lint was not rerun because no client/runtime code changed.

Owner disposition: the released fixture/spec preparation is ready for TL review. Parent WEAR-02, actual Garmin authorization/refresh and all ingestion remain blocked on the listed runtime/vendor prerequisites and a separate dispatch. No shared edit is claimed applied.

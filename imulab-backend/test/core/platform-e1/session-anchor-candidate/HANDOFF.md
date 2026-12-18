# Session-anchor observation mode — test-tool handoff

10 October 2026. Base: `d66942b2445b9a569158ea6421f6f0387f89e622`.
Implements only the bounded CORE grant in TL's
`docs/technical-lead/sprint/PHONE_AUTH_FOCUSED_ATTEMPT.md`.
This is preparation for independent review, not permission to install/activate
the hook, access credentials, run managed verification or accept CORE-05.

## Changed boundary

- `probe.mjs`: separately gated `session-anchor` mode, signed claim validation,
  canonical digests, refresh stability and one fixed inventory window.
- `operator-policy.mjs`: fourth receipt only for the new mode, exact approval
  byte binding, project/source/body/verification pins and existing freshness.
- `operator.mjs`: updated exact probe pin, cooperative cancellation and E1-05
  `NOT_RUN` for the new mode. Existing signal behavior for other modes is unchanged.
- `managed-transport.mjs`: mode allowlist only; no route, credential, TLS,
  response size, timeout or request-budget change.
- `fixture.mjs`: synthetic signed anchors and local-only injected timing.
- `OPERATOR.md`, `LAUNCHER.md`, this handoff/results and focused tests.

The hook package, application/runtime code, shared provider, frozen contract,
QA protocol, launcher, hidden-input mechanism and approval ledger are unchanged
from the base. No credential, generated managed approval or real receipt is
included. No dependencies, agents, managed requests or database operations were
used for this change. Existing run7/run8 logout evidence is reused, not repeated.

## Receipt and source release requirements

The existing approval envelope, fixed staging origin, v2 A/B bindings and three
hidden inputs are unchanged. `session-anchor` requires exactly the previous
`preflight`, `noEmail`, `inventoryBefore` receipts plus `sessionAnchorHook`.
Other modes still accept exactly their original three receipts.

The new receipt is an exact UTF-8 JSON string whose SHA-256 must appear in the
reviewed approval. It contains exactly these fields:

| Field | Required value |
| --- | --- |
| `schemaVersion` | `core-e1-session-anchor-hook-receipt-v1` |
| `projectRef` | `rmypuzdijophgopiyixy` |
| `observedAtMs` | Safe integer epoch ms, not later than approval issuance, no more than 15 minutes old at dispatch |
| `evidenceSha256` | SHA-256 of the separately retained actual post-activation verification evidence |
| `sourceCommit` | Exact final executable commit from the approved manifest, not this package's base |
| `hookBodySha256` | `52295ab0119ce9459fe70b8843ec7a83cfdf1ed441f3a8e13c78ccfdd0e03046` |
| `verifySqlSha256` | `0456f3ffbcba80065a5078b88ab58fd97bc15e85d3567133c1b925e5cfb6c241` |
| `enabled` | `true` |
| `verification` | `post-activation-exact-source-and-acl` |

TL must review the actual evidence bytes, exact body/source/owner/ACL checks
and enabled setting; this tool validates the receipt binding, not the truth of
an external assertion. Preflight success or a UI toggle alone is insufficient.
Test receipt values are explicitly synthetic and cannot stand in for this proof.
The 15-minute approval lifetime, at least 120 seconds remaining at dispatch,
source/runtime pins and one-use ledger remain required. Integration changes the
executable source commit: obtain that checkout's fresh manifest and approval.

## Observation and comparison contract

Each A1/A2/B1 login retains existing signature/issuer/subject/current checks.
The new claim must be a nonnegative safe integer, not in the future or beyond
the signed issuance second. Subject/session must be UUID-shaped; all three
issued session identifiers must be distinct. A1 refresh must preserve the exact
subject, session and original milliseconds. Invalid/missing/conflicting claims
block the run; cleanup and uncertain-issuance reconciliation still apply.

Four samples contain only `alias`, `subjectSha256`, `sessionSha256` and
`originalMilliseconds`. Aliases are A1, A2, B1 and A1-refreshed. Each digest is
SHA-256 of the individual lowercase UUID's UTF-8 text, with no salt, separator
or JSON wrapper. This matches TL's fixed read-only
`checks/staging-session-anchor-inventory.sql`, not the approval identity-digest
format. A1/A2 can have the same millisecond; distinguish them by session digest.

One fixed 45-second window follows the tenth normal request (all issuance,
refresh and current checks), before cleanup. Managed execution cannot receive
an injected wait. Local tests may substitute timing, but the managed branch
uses only the fixed timer and optional cooperative cancellation. There is no
live notification, managed callback, polling, extra input or extra request.

TL separately executes its already-approved read-only SQL within the window.
The final report's `inventoryWindow` contains `durationMs`, `openedAtMs`,
`scheduledCloseAtMs`, `closedAtMs` and `status`. Require a completed window and
independently reconcile clock timing to show the SQL observation occurred inside
it. Compare inventory `subject_sha256`, `session_sha256`, `original_created_ms`
and `source_valid` with each sample. Do not treat late/missing rows, invalid
source, timestamp collisions or signature validity alone as a match. Keep the
original report unchanged and bind a separate comparison artifact to its hash.

Success means only `OBSERVED_NOT_ACCEPTED` /
`SESSION_ANCHOR_OBSERVATIONS_ONLY`. `originalSessionStart` is
`SIGNED_CLAIM_OBSERVED_NOT_INVENTORY_VERIFIED`, `sourceAuthoritative` stays false,
and `inventoryComparison` remains `SEPARATE_TL_READ_ONLY_COMPARISON_REQUIRED`.
Application status/changes remain null; transaction-current authority,
whole CORE-05 acceptance and the physical-phone milestone remain unproved.

## Timing, cleanup and cancellation

The normal schedule is 10 pre-window requests and 6 cleanup requests (16 total).
The existing one-time unknown-key JWKS refresh can add one request (17 total).
The per-request limit stays 3 seconds through body read, the transport limit
stays 32 calls, and the launcher's child deadline stays 120 seconds. Seventeen
request budgets plus the wait total 96 seconds before process/scheduling
overhead; the hard launcher deadline remains authoritative. No selected local
or global logout experiment is repeated; only ordinary known-session cleanup.

An interrupted window blocks observation and attempts known-session cleanup.
Cooperative operator SIGINT/SIGTERM/SIGHUP uses this path while the process
survives. Launcher cancellation/deadline can hard-kill the child, so cleanup
cannot be guaranteed. An unknown/malformed issuance mapping or cleanup failure
requires operator reconciliation. Even acknowledged cleanup is not inventory:
residual count stays null and a separate actual post-run inventory receipt is
mandatory. Preserve consumed claims/outcomes and uncertain evidence. Do not
reset the ledger, retry unchanged or manufacture replacement receipts.

## Focused validation

```sh
node --test imulab-backend/test/core/platform-e1/session-anchor-candidate/session-anchor.test.mjs
```

Final changed-behavior run: **23 passed, 0 failed, 0 skipped**, Node v24.13.0,
86.913708 ms. The earlier 21-case run preceded the malformed-session
reconciliation change and the virtual-timer/source-pin cases; it is not the
final result. No broad baseline, SQL or managed suite was rerun.

Coverage includes canonical digests, shared original milliseconds, malformed
claims, subject/session/refresh conflict, interruption, cleanup failure,
non-disclosure, fresh exact hook receipt/approval binding, source pins, the
fixed 45-second managed-code branch under virtual timers, unchanged launcher
limits and three-input contract, mocked HTTPS origin/routes/32-call bound, and
compact compatibility checks for the three old modes. The managed-code branch
uses synthetic in-memory transport, not the actual provider; HTTPS is mocked
and the unchanged offline guard records zero network attempts.

`results.json` records the exact tested source hashes. Independent QA should
review the changed behavior/operator boundary only. No managed release follows
from these local tests; the separately approved configuration, actual receipts,
source-pinned run approval and independent inventory work remain with TL.

# Security failure classification — TL-02 reconciliation

Current update, 20 September: QA-02-C source `a002494` is accepted and integrated at `4e0c5ea`. **SECURITY GATE NOT PASSED: 45 A failures remain OPEN, all 10 C fixture corrections pass, 300 cases remain BLOCKED, no waivers.** All original assertion IDs remain; no runtime code changed. Integrated evidence: `evidence/qa02c-symphony-integration/security-classification.json` and `summary.json`.

The table and original 55-row inventory below preserve the classification at `991c090` (QA source through `a0c4e29`, compatibility through `facecfb`). At that snapshot all 55 were open. C is now resolved only for interim-policy fixture compatibility; future enabled-route authentication and its positive controls remain blocked. The original evidence file is not rewritten.

| Class | Count | Disposition |
|---|---:|---|
| A — pending runtime work | 45 | CORE-05 verified identity and CORE-06 policy are primary; TL owns route integration. CORE-04 persistence is their critical prerequisite. Listed domain tickets retain their dependencies. |
| B — independent new defect | 0 | None of these 55 needs a new runtime ticket beyond the existing backlog. This is not a claim that the rest of the application has no independent defects. |
| C — contract/fixture incompatibility | 10 | QA-02 must use explicit endpoint-specific held/locked policy expectations, with unchanged no-data/no-effect assertions. Keep future enabled-route tests and authorized positive controls. |

## Remediation assignments

- **A:** CORE-04 -> CORE-05 -> CORE-06 is critical; TL CORE-07 follows CORE-05 and accepted CORE-02. AI's unauthorized SDK invocation is additionally CORE-12/03; the stub's 500 is not authentication. Panel-order mutation is additionally LAB-06. Service ingress missing-secret behavior is additionally LAB-04. Partner read/revocation aliases additionally require COACH-04. Existing AUDIT P0 findings cover these causes; do not create duplicate defect tickets.
- **C / QA-02-C (bounded QA-02 subtask):** `/users`, `/users/by-email` and `/partners/:partnerId/clients` intentionally reject uniformly with 403 during lockdown; held Garmin OAuth start/complete uniformly reject with 503. Replace only those ten blanket-401 assertions with explicit route-contract expectations, credential/privacy/state/SDK/network negatives and a capability-held assertion. Authentication expectations stay 401 for enabled protected routes. This is fixture reconciliation, not a security exception or permission to enable endpoints. TL reviews the exact QA diff before acceptance.
- **300 blocked:** remain blocked until real verifier, policy, database/concurrency and vendor adapters exist. Structural fixture checks cannot satisfy them. Do not mark QA-02 passed on the basis of the ten corrections.

The diagnostic script uses the existing isolated synthetic QA router harness with SDK stubs and blocked network. The structured evidence records every failing test ID, actual status and effects. Independent review reproduced the same 45/0/10 split. A successful SDK stub also confirms unauthorized AI processing reaches the SDK; this evidence does not establish transmission of athlete health content. Current production remains disabled.

## Every failing assertion

Historical inventory at 991c090: all rows were OPEN and unwaived. Current disposition is A OPEN / C RESOLVED_FIXTURE. `anonymous` and `forged` remain separate assertions.

| # | Exact QA assertion ID | Class | Observed HTTP | Assigned tickets | Reason |
|---|---|---|---:|---|---|
| 1 | `GET /admin/wearables/clients :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Admin route lacks verified actor; an empty stub is not authentication. |
| 2 | `GET /admin/wearables/clients :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Admin route lacks verified actor; an empty stub is not authentication. |
| 3 | `GET /clients/:param1/care-plans :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Client plan route lacks authentication; empty stub. |
| 4 | `GET /clients/:param1/care-plans :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Client plan route lacks authentication; empty stub. |
| 5 | `GET /clients/:param1/panels :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Client list returns synthetic private markers without a verified actor. |
| 6 | `GET /clients/:param1/panels :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Client list returns synthetic private markers without a verified actor. |
| 7 | `GET /clients/:param1/panels/:param3 :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Client detail returns synthetic private markers without a verified actor. |
| 8 | `GET /clients/:param1/panels/:param3 :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Client detail returns synthetic private markers without a verified actor. |
| 9 | `GET /clients/:param1/partners/:param3/consent :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Consent metadata is selected by path IDs without a verified actor. |
| 10 | `GET /clients/:param1/partners/:param3/consent :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Consent metadata is selected by path IDs without a verified actor. |
| 11 | `GET /clients/:param1/product-orders :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Client order route lacks authentication; empty stub. |
| 12 | `GET /clients/:param1/product-orders :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Client order route lacks authentication; empty stub. |
| 13 | `GET /clients/:param1/wearables :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Protected wearable route lacks authentication; current projection is held/empty. |
| 14 | `GET /clients/:param1/wearables :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Protected wearable route lacks authentication; current projection is held/empty. |
| 15 | `GET /clients/:param1/wearables/garmin/cycle :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Protected cycle route lacks authentication; current cached measurements are suppressed. |
| 16 | `GET /clients/:param1/wearables/garmin/cycle :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Protected cycle route lacks authentication; current cached measurements are suppressed. |
| 17 | `GET /clients/:param1/wearables/sync-status :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Protected status route lacks authentication; current statuses do not establish data access. |
| 18 | `GET /clients/:param1/wearables/sync-status :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Protected status route lacks authentication; current statuses do not establish data access. |
| 19 | `GET /panels :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Global list returns both synthetic athletes without a verified actor. |
| 20 | `GET /panels :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Global list returns both synthetic athletes without a verified actor. |
| 21 | `GET /panels/:param1 :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Global detail alias bypasses actor authentication. |
| 22 | `GET /panels/:param1 :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Global detail alias bypasses actor authentication. |
| 23 | `GET /partners/:param1/clients :: anonymous denies before data or vendor work [CORE-06]` | C | 403 | QA-02, TL-02 | Explicit interim 403 roster lockdown conflicts with generic 401 fixture. |
| 24 | `GET /partners/:param1/clients :: forged denies before data or vendor work [CORE-06]` | C | 403 | QA-02, TL-02 | Explicit interim 403 roster lockdown conflicts with generic 401 fixture. |
| 25 | `GET /partners/:param1/clients/:param3/care-plans :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Partner plan route lacks authentication; empty stub. |
| 26 | `GET /partners/:param1/clients/:param3/care-plans :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Partner plan route lacks authentication; empty stub. |
| 27 | `GET /partners/:param1/clients/:param3/panels :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06, COACH-04 | Path partner ID impersonates a grantee; consent lookup is not authentication. |
| 28 | `GET /partners/:param1/clients/:param3/panels :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06, COACH-04 | Path partner ID impersonates a grantee; consent lookup is not authentication. |
| 29 | `GET /partners/:param1/clients/:param3/product-orders :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Partner order route lacks authentication; empty stub. |
| 30 | `GET /partners/:param1/clients/:param3/product-orders :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Partner order route lacks authentication; empty stub. |
| 31 | `GET /partners/:param1/coach-workspace :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Supplied partner ID yields workspace projection without verified actor. |
| 32 | `GET /partners/:param1/coach-workspace :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Supplied partner ID yields workspace projection without verified actor. |
| 33 | `GET /partners/:param1/metrics :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Supplied partner ID yields counts without verified actor. |
| 34 | `GET /partners/:param1/metrics :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06 | Supplied partner ID yields counts without verified actor. |
| 35 | `GET /partners/:param1/panels/:param3 :: anonymous denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06, COACH-04 | Partner/global detail alias checks path-ID consent without verified actor. |
| 36 | `GET /partners/:param1/panels/:param3 :: forged denies before data or vendor work [CORE-06]` | A | 200 | CORE-05, CORE-06, COACH-04 | Partner/global detail alias checks path-ID consent without verified actor. |
| 37 | `GET /users :: anonymous denies before data or vendor work [CORE-06]` | C | 403 | QA-02, TL-02 | Explicit interim 403 enumeration lockdown conflicts with generic 401 fixture. |
| 38 | `GET /users :: forged denies before data or vendor work [CORE-06]` | C | 403 | QA-02, TL-02 | Explicit interim 403 enumeration lockdown conflicts with generic 401 fixture. |
| 39 | `GET /users/by-email :: anonymous denies before data or vendor work [CORE-06]` | C | 403 | QA-02, TL-02 | Explicit interim 403 lookup lockdown conflicts with generic 401 fixture. |
| 40 | `GET /users/by-email :: forged denies before data or vendor work [CORE-06]` | C | 403 | QA-02, TL-02 | Explicit interim 403 lookup lockdown conflicts with generic 401 fixture. |
| 41 | `POST /clients/:param1/ai/qa :: anonymous denies before data or vendor work [CORE-06]` | A | 500 | CORE-05, CORE-06, CORE-12, CORE-03 | Unauthorized request reaches SDK stub; its exception causes 500, not authentication denial. |
| 42 | `POST /clients/:param1/ai/qa :: forged denies before data or vendor work [CORE-06]` | A | 500 | CORE-05, CORE-06, CORE-12, CORE-03 | Unauthorized request reaches SDK stub; its exception causes 500, not authentication denial. |
| 43 | `POST /clients/:param1/ai/recommendations :: anonymous denies before data or vendor work [CORE-06]` | A | 500 | CORE-05, CORE-06, CORE-12, CORE-03 | Unauthorized request reaches SDK stub; its exception causes 500, not authentication denial. |
| 44 | `POST /clients/:param1/ai/recommendations :: forged denies before data or vendor work [CORE-06]` | A | 500 | CORE-05, CORE-06, CORE-12, CORE-03 | Unauthorized request reaches SDK stub; its exception causes 500, not authentication denial. |
| 45 | `POST /clients/:param1/ai/summary :: anonymous denies before data or vendor work [CORE-06]` | A | 500 | CORE-05, CORE-06, CORE-12, CORE-03 | Unauthorized request reaches SDK stub; its exception causes 500, not authentication denial. |
| 46 | `POST /clients/:param1/ai/summary :: forged denies before data or vendor work [CORE-06]` | A | 500 | CORE-05, CORE-06, CORE-12, CORE-03 | Unauthorized request reaches SDK stub; its exception causes 500, not authentication denial. |
| 47 | `POST /clients/:param1/panels :: anonymous denies before data or vendor work [CORE-06]` | A | 201 | CORE-05, CORE-06, LAB-06 | Unauthorized order request changes synthetic persisted state. |
| 48 | `POST /clients/:param1/panels :: forged denies before data or vendor work [CORE-06]` | A | 201 | CORE-05, CORE-06, LAB-06 | Unauthorized order request changes synthetic persisted state. |
| 49 | `POST /clients/:param1/wearables/garmin/oauth/complete :: anonymous denies before data or vendor work [CORE-06]` | C | 503 | QA-02, TL-02 | Uniform held Garmin 503 precedes work; generic 401 fixture is incompatible. |
| 50 | `POST /clients/:param1/wearables/garmin/oauth/complete :: forged denies before data or vendor work [CORE-06]` | C | 503 | QA-02, TL-02 | Uniform held Garmin 503 precedes work; generic 401 fixture is incompatible. |
| 51 | `POST /clients/:param1/wearables/garmin/oauth/start :: anonymous denies before data or vendor work [CORE-06]` | C | 503 | QA-02, TL-02 | Uniform held Garmin 503 precedes work; generic 401 fixture is incompatible. |
| 52 | `POST /clients/:param1/wearables/garmin/oauth/start :: forged denies before data or vendor work [CORE-06]` | C | 503 | QA-02, TL-02 | Uniform held Garmin 503 precedes work; generic 401 fixture is incompatible. |
| 53 | `POST /integrations/:param1/reconcile :: anonymous denies before data or vendor work [CORE-06]` | A | 400 | CORE-05, CORE-06, LAB-04 | Missing vendor secret is accepted; body validation returns 400 after the auth gap. |
| 54 | `POST /integrations/:param1/reconcile :: forged denies before data or vendor work [CORE-06]` | A | 400 | CORE-05, CORE-06, LAB-04 | Missing vendor secret is accepted; body validation returns 400 after the auth gap. |
| 55 | `revoked grant cannot be bypassed by an anonymous client/global result URL [CORE-06/COACH-04]` | A | 200 | CORE-05, CORE-06, COACH-04 | Revoked consent is bypassed by alternate unauthenticated client/global URLs. |

Machine evidence: `evidence/tl02-reconciliation/security-classification.json`. Reproduce with `node docs/technical-lead/sprint/checks/classify-security.mjs /tmp/imulab-security-classification.json`. A changed failure count/status requires fresh review; the script does not automatically downgrade a failure.

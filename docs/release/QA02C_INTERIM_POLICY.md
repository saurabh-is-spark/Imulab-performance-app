# QA-02-C: bounded interim-policy fixture reconciliation

Disposition: **READY FOR TL REVIEW; QA-02 NOT PASSED; SECURITY GATE FAIL; NO WAIVER.**

Authority: TL integration `cffbb76354b166344c77c5082cf510a56e199081`, specifically `docs/technical-lead/sprint/SECURITY_FAILURE_CLASSIFICATION.md`, its machine evidence, `TL-02_FINAL_SEMANTICS.md` and `CONTRACTS.md`. The accepted classification is A45 / B0 / C10 with 300 blocked matrix cases. The ten C expectations are fixture/contract mismatches, not ten runtime fixes or exceptions.

QA starting HEAD: `a0c4e29bf8c7a26e35878f6d595fc5f67296c431`. No merge, runtime change or broader integration update is included. Backend executable `.mjs` sources match the reviewed `cffbb76` reference. The whole QA checkout is **not** claimed to be `cffbb76`; domain documentation, tests and client onboarding differ. The exact clean tested QA commit, commands, results and all reviewed assertion IDs are recorded in `evidence/qa02c-interim-policy.json`.

## Exactly five endpoint policies, ten assertions

Each row below has separate anonymous and forged-credential assertions. Original assertion IDs are retained for direct comparison to TL's 55-row classification.

| Endpoint signature | Interim response | Capability requirement |
|---|---|---|
| `GET /users` | Exactly 403, `{ error: "User lookup is unavailable." }` | Directory locked for every tested role filter |
| `GET /users/by-email` | Exactly 403, same public error | Existing, absent and omitted email have identical responses |
| `GET /partners/:param1/clients` | Exactly 403, same public error | Both seeded coaches and an absent coach have identical responses |
| `POST /clients/:param1/wearables/garmin/oauth/start` | Exactly 503, exact established Garmin unavailable message | Both seeded athletes and an absent athlete remain held |
| `POST /clients/:param1/wearables/garmin/oauth/complete` | Exactly 503, same exact Garmin message | Same hold, even with synthetic OAuth fields supplied |

The exact map is `tests/security/fixtures/interim-denials.mjs`. It applies only to those five routed signatures and the two local scenarios, not a general 403/503 alternative to authentication. No endpoint accepts a range of successful denial statuses. The remaining 44 local route negatives still demand 401; the revoked-grant alternative-route assertion is unchanged, yielding the same A45 failures.

Every interim request checks exact public error shape, recursive credential redaction, sensitive sentinels, unchanged synthetic stored data and wearable state/queues, zero SDK calls and zero network attempts. Error headers must not redirect or issue a cookie. Uniform variants also run for both anonymous and forged callers. Garmin additionally requires the real server's public registry and flag to remain hidden/partner-pending with all six named capabilities false. Public registry 200 is capability metadata only, never a trusted-actor positive control.

Assertion-control tests deliberately substitute alternate status codes, private/credential/extra response data, redirects/cookies, changed state and recorded SDK/network attempts. These must fail. They do not modify runtime or make external calls.

## Future policy and blocked coverage are retained

The original scenario-level 401 expectations stay intact. Each held/locked endpoint also retains an explicit future enabled-route policy: real issued scoped credentials and a seeded authorized success first; then anonymous, forged, expired and revoked requests must return 401 without private data or effects. This future policy is **blocked**, not an executed authentication claim. A static error, demo token, empty stub or absent route cannot satisfy its positive control.

Matrix size is unchanged: **354 cases, 54 runnable, 300 blocked**. Cross-user/cross-role, real session expiry/revocation, grant propagation, persistence/concurrency and selected-adapter integration remain blocked. No case was deleted, skipped, marked todo or waived. The security command still exits 1. Historical 55-failure evidence and the byte-identical original audit remain untouched.

TL-02 is technically reconciled at `1.0.0-rc.1`, **NOT_FROZEN**. D-01 actual estate, D-02 identity authority, D-03 store selection and selected adapter binding remain pending. This change does not reopen reconciled domain product questions or authorize runtime work.

## Reproduce and interpret evidence

From the repository root, using the existing locked Node/npm environment:

```sh
node ops/qa/run.mjs contracts --output /tmp/imulab-qa02c-contracts
node ops/qa/run.mjs security --output /tmp/imulab-qa02c-security
node ops/qa/run.mjs lint-full --output /tmp/imulab-qa02c-lint
```

Run the commands separately; the expected security exit 1 must not suppress the other checks. Expected results: 25 contract/assertion-control tests pass; security has 58 tests, 13 pass (C10 plus the existing three redaction checks), 45 fail, zero skips/todos. Exact failing IDs are compared against TL's A45; all ten C IDs must occur in the passing results. Fixture reconciliation remains subject to TL's exact-diff review, not automatic acceptance.

`summary.json.commit` always identifies tested HEAD and `dirty` identifies uncommitted changes. New reports rename the misleading legacy `applicationSnapshot` to `historicalInventorySnapshot` and explain that it is the provider-inventory baseline, not current tested source. Earlier reports retain their original bytes and should be interpreted with this historical-field qualification.

Only focused QA checks and full lint are rerun for this fixture-only update. No fresh typecheck, 158-domain-suite run, hosted CI, device validation or production authorization is claimed here; TL's integration notice records its own separate results.

## Warnings, separate from security

The full uncached lint scan has zero errors and 17 tracked-source warnings in this QA checkout: TL 10, ATHLETE 2, COACH 2, WEAR 2, LAB 1. The two behavioral-review items remain the auth memo dependency and unread consent acknowledgement; 15 remain cleanup/memoization-efficiency items. No warning is waived or fixed by this fixture change.

The TL integration report includes one additional generated `.expo/types/router.d.ts` unused-disable warning. It is absent in the QA checkout, never copied, edited or suppressed. Default Expo lint is narrower than the full scan and is not substituted for it. Prior detailed warning registers are retained.

Main remains at `a6f4acf9d9e49ba9ba23afc608fbeafdf6f252fe`. No push, deployment, live vendor use, service startup, payment/order dispatch or Symphony activation is part of this work.

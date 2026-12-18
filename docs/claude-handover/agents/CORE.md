# CORE handoff

## TL reconciliation

TL reconciliation: CORE-03 validator c72bedf has since been independently accepted by QA 075cd40 and integrated through 2ab3de2, recorded in CORE_03_VALIDATION_ACCEPTANCE_20261029.md. It remains unadopted by routes. The owner statement that QA disposition is unknown is superseded. On 29 October DNS/TLS observations were reviewed by QA 603901a; managed application acceptance still remains held.

## Owner response

## CORE handoff ;  30 October 2026

**Status reference:** TL reports integration `660278a99d0515951fa9d03fa0fa1422e9299753`. TL-02 is frozen and Supabase selected. Managed application-session acceptance remains outstanding; the latest one-run proposal is **HELD** for specific permission. FE-02 remains dependent on CORE-07.

### Owned scope
- CORE-05 parent connection diagnostics and bounded execution tooling: `imulab-backend/test/core/sessions/application-managed/`.
- Related recovery baseline pins, fixture and handoff: `imulab-backend/test/core/sessions/application-recovery/`.
- Isolated CORE-03 validator: `imulab-backend/src/validation/requestValidation.mjs:1`, with tests/evidence under `imulab-backend/test/core/request-validation/`.

### Accepted local work
Primary correction `7d168f55b2345e983e30c31cddcf6ac68c9c9d98` preserves safe connection categories, separates work from cleanup failures, and recognizes only the pinned driver’s exact untyped timeout wrapper as `DRIVER_CONNECTION_TIMEOUT`. Typed categories retain precedence; arbitrary messages remain `OTHER`. Messages, causes and credentials are not emitted. Deadlines and connection/security guards are unchanged.

Recovery commit `310f6ad03a93a7db2f419edb17220591d7d546dd` pins both existing byte-equality checks and its fixture to that exact primary. It introduces no alternate baseline or relaxed consumed-run checks.

TL reported QA acceptance at `4b29c358`, integrated through `d05726e`. Owner evidence: **4/4** focused diagnostic tests, **1/1** consumed-primary test, syntax/whitespace checks and a clean recovery manifest. Installed dependency digest remained unchanged. This accepts **local source preparation**, not managed composition. Checkout `99f4` remains reserved at `310f6ad...`; do not modify it without release.

### Preparation-only work
CORE-03 candidate `c72bedf46199dbffe1e68d88f14581afa1ceb1d8`, branch `codex/core03-request-validation`, adds only the validator, focused test and handoff. It provides strict parsed-JSON validation, safe fixed errors, immutable schema snapshots and bounded depth/work. Owner tests passed **6/6**. Limits include depth 8, 128 schema nodes, 4096 work units, 64 fields, 256 array items and 4096-unit strings.

I have no subsequent QA/TL acceptance record for this candidate. No routes adopt it; validation grants no authorization and does not complete CORE-03.

### Managed and phone evidence
The consumed 28 October run `fe2b156e-4ce0-4d75-bf5b-401107739016` reported `ENOTFOUND`, one owner connection attempt, zero owner SQL and null child proof. Source inspection places failure in Node’s OS-backed hostname lookup before TCP/TLS/authentication. The underlying resolver/network cause remains unknown.

The 27 October credential-free IPv6/TLS receipt is historical, not proof of today’s driver resolver path. Final cleanup disposition belongs to TL/QA’s postflight records. I established no physical-phone acceptance.

### Next step and checks
Current authorization ends with this handoff. CORE-03’s next step is independent QA/TL disposition. CORE-05 must not retry a consumed run; any further diagnostic or managed operation needs fresh authorization.

Focused commands already used, from the corresponding checkout:
```sh
node --test imulab-backend/test/core/request-validation/request-validation.test.mjs
node --test imulab-backend/test/core/sessions/application-managed/owner-diagnostics.test.mjs
node --test --test-name-pattern='consumed failed primary' imulab-backend/test/core/sessions/application-recovery/package.test.mjs
```
Changed modules also passed `node --check`; staged changes passed `git diff --cached --check`. No broad suite is required merely to reproduce this handoff.

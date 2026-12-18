# Local-only anchor rejection diagnostic

10 October 2026. Implements only TL's scoped diagnostic grant after run9.
Changes: `probe.mjs`, `rejection-diagnostic.test.mjs`, this handoff.

On anchor rejection, `sessionAnchor.failureSubtype` is one fixed string:
`SUBJECT_SESSION_FORMAT`, `MISSING_CLAIM`, `NON_SAFE_INTEGER`, `NEGATIVE`,
`AFTER_VALIDATOR_CLOCK` or `AFTER_ISSUANCE_SECOND`. The top-level reason remains
`SESSION_ANCHOR_INVALID`. No values, identifiers, timestamps, tokens, claim
contents or arbitrary messages are added. The subtype is absent on successful
anchor checks, unrelated errors and other modes.

Guards retain their original order and short-circuit behavior. Missing versus
present non-safe-integer is distinguished only after the original integer guard
fails; null is present, not missing. Clock reads, rejection conditions, cleanup
flags and request paths remain unchanged. Run9's unknown root cause is not
resolved or inferred from this reporting correction.

Focused validation (Node v24.13.0):

```sh
node --test imulab-backend/test/core/platform-e1/session-anchor-candidate/rejection-diagnostic.test.mjs
```

**15 passed, 0 failed, 0 skipped; 58.717083 ms.** Covers all six subtypes,
first-failure precedence, exact clock-read counts, unchanged rejection and
cleanup, redaction, zero/equality boundaries and bypass in other modes. Positive
boundary/other-mode tests deliberately stop at the first current check; no full
login/refresh/logout schedule or baseline suite was rerun. Existing signed
synthetic fixtures and offline guard only; zero external network attempts.

Tested probe SHA-256:
`a1d20ec1e498e94b50dc8c3b9ef7aad38213705a8ef8c98b13e54e00436e3012`.
Test SHA-256:
`7378a2236044c6b8bd494d1fec2e776b4d0ed6f7fbe5b9ddac590e5c0b89a29c`.

Operator/launcher, hook SQL/configuration, credentials, runtime/shared and QA
files are untouched. The operator's previous probe hash pin is deliberately
unchanged under this grant, so this changed probe is not a matching managed
release. Independent delta review and any separately authorized source-pin
release remain with QA/TL. No managed operation, retry or new approval was made;
the consumed run9 approval remains consumed and the one-attempt stop remains.

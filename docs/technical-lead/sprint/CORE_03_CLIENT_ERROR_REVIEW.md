# Shared client error redaction — TL acceptance

30 September 2026. **ACCEPTED: shared HTTP-provider error redaction only.**
This is a bounded TL-owned correction supporting CORE-03. It does not accept
whole CORE-03, CORE-07, FE-02, trusted identity or a staging/phone journey.
Baseline: dff15ace36d28cd8bf4b0de370910ace684199d4.

## Defect and change

The ordinary, optional-workspace and login request paths previously copied the
entire error body and request path into Error.message. The lookup path contains
an email query. Network exceptions and JSON-parser exceptions also propagated
unchanged. Those errors can reach screen messages and hybrid-provider logs.

TL changed only services/providers/httpBackend.ts in the runtime. Failed HTTP
responses now report the numeric status using a fixed template without reading
the error body. Network exceptions are replaced with a fixed unavailable message;
JSON decoding failures get a fixed invalid-response message. Thrown values,
causes, messages and serialization hooks are not inspected or attached.

Successful requests retain their method, URL, body and public user projection.
Login401 still returns null, optional-workspace404/204 still returns null, and
ordinary204 still returns undefined. Ordinary404 remains a failure. Mutations
are never retried. Provider selection, demo restrictions and Garmin holds remain.

This deliberately conservative adapter displays no server message/details,
including from a frozen error envelope. It is not the complete CORE-07 error/
session adapter and does not add token transport, request-ID display, schema
validation or typed retry handling. Those remain within their recorded releases.
No contract meaning or wire response has changed.

## Verification

checks/client-error-redaction.test.mjs executes the actual TypeScript provider
through transpilation with only the fetch boundary substituted. No sockets,
credentials, services, database or real athlete data are used. Real Response JSON
decoding is used for malformed-success cases.

| Check | Result |
|---|---|
| Same focused suite against immutable dff15ac provider | 2 controls pass;11 failures reproduce the defect |
| Focused redaction suite on corrected provider | 13/13 pass |
| Existing shared-provider integration suite, unchanged | 14/14 pass |
| Full client TypeScript check | Pass |
| Focused provider ESLint | Pass |

Cases cover HTTP400/403/409/413/429/500/503, path/query secrecy, zero error-body
reads, network/string/object/timeout exceptions, hostile accessors, malformed JSON,
safe mutation denial without retries and successful/nullable controls. The first
combined run exposed an old test expectation for unavailable messages; TL selected
the fixed "The service is unavailable." copy and kept the existing suite unchanged.
Final evidence: evidence/client-error-redaction/combined.tap and summary.json.

These are local provider checks, not native rendering or managed-service proof.
CORE-05 and its managed-installation hold, CORE-06/07/FE-02, security13 pass/A45
fail/300 blocked and all release gates remain. Main and production are untouched.
Symphony did not dispatch this TL-owned fix and gains no activation acceptance.

## Backlog reconciliation

The earlier LAB error review/release attributed remaining outbound-order lifecycle
semantics to LAB-04/05. The authoritative BACKLOG.md assigns reservation-before-send,
vendor rejection truthfulness and crash/retry reconciliation to **LAB-06**, with
CORE-04, CORE-06 and TL-03 prerequisites. LAB-04/05 concern ingress/results.
The historical release remains intact; this correction does not release LAB-06,
which remains Conditional and held for its missing prerequisites.

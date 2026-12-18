# LAB order exception redaction — TL acceptance

30 September 2026. **ACCEPTED: the two released order-error boundaries only.**
This supports CORE-03; it does not accept whole CORE-03, LAB-04/05 or a live lab
integration. Release: dfc374ce2a405eaaeef3c1cac916c15a7bc1a462.

LAB completed and committed **7894399039f9f14ccbcd1e9798c5b72de42025aa** on
codex/sprint-lab-error-redaction. TL reviewed all six scoped files and independently
verified the exact commit, then integrated it unchanged as
**2b04c4d2270506b595e472098fd6d9a50252b1c9**. The LAB ownership gate passes; its
previous bloods branch and all frozen baseline/contract artifacts are preserved.

## Behavior

The provider catch now stores only the fixed "Lab order submission failed."
reason with the existing status:0 failure metadata. It does not inspect the
thrown value, message, stack, cause or serialization hooks. Only the existing
duplicate-order/sample branch creates LabOrderConflictError; that marker alone
returns the fixed409/IDEMPOTENCY_CONFLICT envelope with a generated request ID.
Other caught persistence failures use the accepted safe500/INTERNAL_ERROR helper.
Ordinary exception messages or objects claiming conflict cannot select a409.

The two runtime files contain17 added and5 removed lines; tests and handoff stay
in LAB's permitted folder. No shared router/http, credential, vendor, store schema,
transaction or deployment changes were made. Normal successful response fields
and unrelated synthetic records remain intact.

## Evidence and limits

The independent checks/lab-order-errors-integration.mjs reproducer starts the
actual server/router/handler/store in isolated demo directories. It substitutes
only provider work and, for selected failures, the createCanonicalOrder boundary.
Real provider transport is blocked and no real credentials are inherited.

| Evidence | Result |
|---|---|
| TL baseline on dfc374c | 1 positive control passed;10 cases failed |
| TL independent exact candidate | 11/11 passed |
| Owner focused actual-server suite | 15/15 reported passed in committed HANDOFF.md |
| Owner existing LAB suite | 41/41 reported passed; fixture checks retain specification-only status |
| TL integrated configured-auth and nonnumeric persistence/reload regressions | 2/2 passed |
| TL integrated backend check and existing CORE regressions | Passed;16/16 tests |

The independent cases include provider Error/string/object/cause/getter failures,
unknown persistence failures and deceptive duplicate text, the real duplicate
branch and successful control. Responses, saved failure records and ordinary
logs omit the sentinel. Existing unrelated records, generated correlation and
safe envelopes are verified. Every child and temporary dataset was removed.
Evidence and source hashes are in evidence/lab-order-errors/; integrated files
match the independently tested owner commit byte for byte.

The prototype still attempts an outbound call before local duplicate/persistence
checks, and a caught provider failure can still result in a local201. Those are
explicitly unaccepted lifecycle semantics under LAB-06; this correction does
not claim remote order success, reconciliation, idempotency or transaction
rollback. Existing outbound raw records are still appended before a persistence
failure. Successful raw provider-response retention and clinical/patient mapping
are outside this redaction scope. No real order was sent.

CORE-05 managed verification and CORE-06/07/FE-02 holds remain. Canonical security
stays NOT PASSED:13 pass/A45 failures/300 blocked, with no waiver. Main and
production remain unchanged. Symphony did not dispatch this work; its general
dispatch remains disabled. LAB's successful specialist turn took351.939 seconds;
that is elapsed execution, not measured coding cost. No new service, reset,
credit purchase or model/plan change was made by TL.

30 September reconciliation: BACKLOG.md assigns the outbound-order lifecycle to
LAB-06 (Conditional; CORE-04, CORE-06 and TL-03), not LAB-04/05. The original
release is retained as history. No LAB-04/05/06 runtime acceptance is implied.

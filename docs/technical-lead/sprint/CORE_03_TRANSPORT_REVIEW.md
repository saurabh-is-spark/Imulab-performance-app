# CORE-03 bounded transport review

30 September 2026. **ACCEPTED: the released HTTP transport slice only.**
CORE-03 as a whole remains OPEN. No dependent ticket is released by this acceptance.

CORE submitted 357e892795ee53a2e39cac500025715ff8ff91d4 from base
60dc1d32e7ce89f52fb7ba55eb5a12df71a66c91 on codex/sprint-core-request-bounds.
The clean five-file candidate passes its committed ownership gate. TL reviewed the
implementation and all focused tests, then cherry-picked it as
73a3180f3f10c3484eb356bd6520311b1db7b2b8. The held CORE-05 branch remains
975adda5c2dd8293b8fec1666cd33142544902fc and was not merged.

The reader caps bytes at 262144 and uses an absolute 10000 ms deadline. Lower
internal test limits are validated. It rejects declared/streamed oversize,
invalid UTF-8/JSON, incomplete and stalled input; it clears read resources and
bounds failed-request teardown. Values are provisional transport ceilings, not
approved lab payload limits. Server header/request sweep scheduling is not an
exact wall-clock guarantee; concurrent load/business-operation limits remain open.

TL centrally changed only router wiring: a request-local wrapper retains a
RequestBodyError through legacy domain catches, and the paired sendError closure
returns its safe frozen error envelope. The captured failure cannot cross requests.
Existing domain errors otherwise retain their prior behavior. The auth test's
single Buffer adaptation matches real IncomingMessage chunks, with no removed or
weakened assertions. Generated request correlation ignores user-supplied IDs.
Oversize maps to 413/PAYLOAD_TOO_LARGE; malformed/incomplete/parser failures map to
400/VALIDATION_FAILED; unknown uncaught errors use a generic 500/INTERNAL_ERROR.
No new contract code or security-policy exception is introduced.

## Independent integration evidence

- Focused transport tests: 15/15 pass, including bytes/UTF-8, declared/chunked
  bodies, stalls/drips/abort, parser errors, cleanup and healthy controls.
- Backend check: syntax/lab adapter pass; all 16 existing CORE tests pass.
- Existing integration checks: 14/14 pass.
- TL's separately written black-box actual-server probe: 6/6 pass. Auth and AI
  body catches preserve safe 400/413, server-generated IDs differ, sentinel data
  is absent from captured logs, and a healthy request follows each group.
- The actual-server probe uses explicit disposable demo data, a sanitized child
  environment and blocked provider transport. Child and temporary data are removed.
- Seven frozen artifacts and seven baseline hashes remain intact. Main unchanged.

Evidence is in evidence/core03-request-bounds/. summary.json pins the exact tested
runtime/test SHA-256 values. The baseline showed 1 pass/5 failures before the
transport patch. Initial integration execution under the default sandbox failed
because loopback listen was denied; the log is retained, and authorized local
execution then passed. No failure was waived. Early WIP checks are not acceptance.

## Remaining work and holds

The request-schema helper remains reserved for the single Symphony canary. Full
CORE-03 still needs route-specific limits, schema validation, rate/concurrency
controls, approved origins and complete domain/vendor error and log treatment.
These checks do not prove a production DoS boundary or accepted lab authentication.
The canonical security matrix is not rerun or reclassified: 13 pass/A45 fail/300
blocked remains NOT PASSED. CORE-05 managed compatibility, CORE-06/07, FE-02 and
LAB-04 prerequisite holds remain. No staging endpoint, main merge, vendor action,
production enablement, extra paid resource or new secret was introduced.

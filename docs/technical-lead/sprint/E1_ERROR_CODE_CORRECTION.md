# E1 logout-response parsing correction

10 October 2026. This is a three-file test-tool correction on integration, not a
runtime, provider-setting or frozen-contract change. TL recorded the exact scoped
ownership reassignment before editing; no new specialist turn or managed call ran.

Supabase's published [HTTPError structure](https://github.com/supabase/auth/blob/master/internal/api/apierrors/apierrors.go)
puts the HTTP status number in `code` and the reason in `error_code`. Its
[versioned response handling](https://github.com/supabase/auth/blob/master/internal/api/errors.go)
also supports the newer string `code` shape. Our old nullish-coalescing expression
chose the number first. Two focused tests reproduced the defect before the fix.
The raw managed response body was not retained in run6, so this proves a supported
format bug consistent with that run, not the exact deployed provider revision.

The correction retains the existing credential-error allowlist, refuses conflicting
or malformed fields, and does not treat an arbitrary403 or error message as proof
of logout. The exact probe pin in the operator is updated to the corrected bytes;
all frozen contract and protocol hashes remain unchanged. New regressions exercise
legacy response bodies across observe/local/global lifecycle and cleanup, plus
four supported code representations and ten malformed/conflicting/unknown cases.
All46 affected local checks pass. Source `c25fa2dc6da6791471b88a0e5b86016458287345`
also passes the committed receipt/TTY check, pinned bootstrap manifest and
ownership gate. No local result becomes managed acceptance.

See `evidence/platform-e1/error-code-correction-2026-10-10.json` for the exact
commands and limits. The original run6 report remains BLOCKED and immutable;
its demonstrated sign-in/current-user/refresh evidence and independently verified
zero-session inventory stand. Remaining logout assertions still need bounded
managed verification. Independent QA and the original session-start and
transaction-current authority gates continue to hold CORE-05 acceptance.

No private entry is required for this local correction. No new resource, purchase,
agent or managed retry was made. Task-attributable coding cost remains unknown.

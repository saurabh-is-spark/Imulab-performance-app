# Synthetic staging identity continuation: failed, contained

11 October 2026. The approved single continuation FAILED. Whole CORE-05 and the
phone milestone remain unaccepted. No further managed attempt or password entry
is released. Supabase remains selected; no platform review is reopened.

## Exact executed scope and outcome

- Run: `538e1270-6073-46e6-80e9-cfd44a9598d7`.
- Source: `e25c6b7bdcddeef9843366eb2bf678ed78717896`.
- Approval SHA-256: `1b8837199a3daa57d7cb0ef8f9421fc9c02fc91797e957aa84992279343ee888`.
- Result SHA-256: `b7ef576335dfdda92b7376dba0d45626e05ac46e90aa77f931e41b2ed3ef91ae`.
- Result: `FAILED/CLEANUP_REQUIRED`, exit 2; claim/outcome ledger matches.
- Primary failure: `RESTRICTED_PROOF/PROOF_FAILED`.
- Cleanup failure: `CLEANUP_OBSERVATION/CLEANUP_REQUIRED`.

The exact-state preflight passed and temporary provisioning COMMIT was acknowledged.
Restricted proof was dispatched, but no completed proof, binding readback or
verified backend identity was returned. This is narrower than a proven provider
incompatibility: the receipt does not identify the exact failing child operation.

Cleanup COMMIT was acknowledged: both role credentials were disabled and password
clearing acknowledged. The subsequent observation found one restricted-role backend,
so cleanup stopped before the two former-credential denial checks. Zero exact-target
termination checks were made because no verified connection identities were recorded.
No broad termination, role grant, provider change, Auth request or automatic retry
was performed. No success is inferred from the local correction's passing tests.

## Independent managed observation

One read-only SQL observation at `2026-10-11T21:49:29.044445+00:00` confirms:

- Both roles NOLOGIN, expired, NOINHERIT and without bypass/superuser/create-role.
- No remaining backend for either restricted role and no matching guard locks.
- Original synthetic user and approval still present, each count 1.
- Principals, mappings, bootstrap audit and application sessions each count 0.

No manual termination or other recovery write was necessary or performed. This
establishes observed containment. It does not substitute for the unperformed fresh
credential-denial checks or prove indefinite pooler-cache behavior. Password clearing
is the helper's acknowledged COMMIT fact, not a password-catalog read by TL.

Original CSV: `Supabase Snippet Untitled query (9).csv`, SHA-256
`5cded0f4c4c8c492d1d8ec130fc4e6eedf866cc52b252f7a5a83ac4835f57843`.
Exact CSV, parsed JSON and executed read-only SQL are saved beside the original
approval, manifest, launch, result and ledger receipts in
`evidence/core05-application-staging/`, with prefix `continuation-`.
The consumed temporary launcher and executable approval were removed only after
their exact bytes were preserved. Original ledger records remain unchanged.

## Next bounded action

CORE owns a read-only review of the saved result and restricted worker path to
identify the smallest failure window and separate confirmed causes from hypotheses.
QA independently reconciles the receipts and containment observation. Reuse existing
evidence; do not rerun managed checks, request secrets or launch broad test suites.

If the precise cause cannot be established from this evidence, provide a concise
backend-engineer handover with the failing operation, relevant code, evidence and
specific missing diagnostic. Do not commission anyone, change provider privileges
or create another retry. Further implementation must address a concrete finding.
Nothing is currently required from the user while this review is completed.

## Completed independent review and actionable handover

CORE read-only diagnosis `9dfdd0c` and QA `6317e1e` are integrated at
`0b522df`/`e722c09`. TL verified both integrated documents against their commits
and all 11 QA receipt hashes. No tests, managed checks or private entry were repeated.
QA accepts only the timestamped containment fact; both managed attempts stay failed.

The confirmed defect is in child diagnostics: worker preparation/acquisition/SQL/
I/O failures are collapsed into PROOF_FAILED; pool-close failure can also replace
the original child failure. The absence of every recorded identity narrows the
normal failure window to worker setup through first runtime identity emission.
It does not prove incorrect credentials, a TLS error, a permission issue or a
Supabase incompatibility. The exact operational cause cannot be recovered from
the existing receipt. An ordinary label mismatch no longer explains this result.

The smallest justified correction is fixed-enum child stages and allowlisted
SQLSTATE/transport classes, with original and teardown failures preserved separately.
Never record raw error messages, SQL, parameters, stack/detail/hints or secrets,
and never treat unverified identity as authority to terminate a connection.
This is a diagnostic correction proposal, not a claimed identity solution.

The experienced backend-engineer handover is
`imulab-backend/test/core/sessions/application-install/CONTINUATION-DIAGNOSIS-HANDOFF.md`.
It identifies exact executed source lines, immutable evidence and the missing
stage/error classification, and preserves current security requirements. CORE owns
the technical follow-up; TL owns scope/integration, with independent QA required.
No outside engineer has been contacted or commissioned. No user credential or
product decision is needed to review this handover. A new managed attempt remains
blocked until the diagnostic gap is addressed and a distinct bounded release exists.

## Local reporting defect corrected

The user instructed TL to continue. CORE 92e8544 and QA e2c9058 are now accepted
for the bounded local diagnostic correction and integrated at b102496/320ee72.
Ten focused owner tests were reused; QA/TL ran no tests. All eight integrated file
hashes match the independent review. Exact details and the separate read-only
catalog-permission observation are in CORE05_WORKER_DIAGNOSTICS.md.

This corrects missing child-stage/error reporting and preserves teardown separately.
It does not recover the original missing error, repair an established provider fault
or turn this managed failure into success. No new credential, approval window or
managed attempt has started. CORE-05 and phone acceptance remain open.

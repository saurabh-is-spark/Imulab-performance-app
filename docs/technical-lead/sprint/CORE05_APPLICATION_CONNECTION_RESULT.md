# Staging application connection check: original failure preserved

11 October 2026. **FAILED; managed binding and whole CORE-05 are not accepted.**
Run da5ba51b-315b-48d6-8832-681c31b60c2a, project rmypuzdijophgopiyixy,
execution source 09316e83cedb5fc4992e343a7b4dad366c3cc19f. The user approved the
bounded check and entered the existing database owner password privately once.
The one-use approval is consumed. No automatic retry or further password entry
is released. Supabase remains the selected platform.

## What happened

The exact pinned helper was launched manually in Terminal because native computer
controls refused access to Terminal. Its hidden prompt collected the password;
no credential was read by TL, placed in chat or persisted in the evidence.
The result records FAILED/CLEANUP_REQUIRED, null proof/readback and no captured
run-owned backend identities. Its SHA-256 is
4e459261822c9048746163cb086505fc02a93a836d45d73231963763f1ecbf26.
The ledger matches that result and exit 2. Approval SHA-256 is
50c6ffe0b620226fd02ed7fbebdca0ef6c63125124bfdaaa35d922f3883bf7a0.
Both original files are retained unchanged with the source/configuration pins.

Actual read-only staging observation at 13:42:28.663546 UTC established:

- The database owner connection and provisioning succeeded: the fixed synthetic
  application user and its exact approval record exist.
- Both temporary roles are NOLOGIN and expired, with no new bypass/elevated role
  attributes. No relevant advisory guard lock was observed.
- No completed subject mapping, principal, bootstrap audit or application session
  exists for the scoped synthetic subject. The intended identity link is unfinished.
- One idle runtime backend remained: PID 1210346, backend start
  2026-10-11T13:40:28.987714+00:00, database postgres, application Supavisor.
  It lacked the run label required by the old cleanup approval, so TL did not
  terminate it or broaden the permitted predicate.

A read-only follow-up at 13:53:51.975927 UTC established both roles still NOLOGIN/
expired and **zero backends for either role**. Exact user data and original approval
identity, mapping, role, approver and timestamp match the intended provisioning.
No manual termination or recovery write occurred. No further termination is needed
for the previously observed backend. This is observed containment, not evidence
of password-catalog clearing, former-credential denial or indefinite cache behavior.

The query was submitted once more between these observations, but browser focus
changed before its result was captured. No outcome is claimed for that submission.
The second saved observation used a fresh read-only query. Original CSV exports
and parsed JSON are retained; no Auth request or application proof was rerun.

## Cause and smallest correction

Confirmed helper defects: the routing guard rejects a different application label
before recording the verified connection identity; final reporting replaces the
primary failure with cleanup failure and loses acknowledged cleanup stages when
an idle backend remains. A pooler-labelled backend and absence of later binding
are consistent with that routing guard stopping the proof. The original work
failure was overwritten, so its exact triggering error is not independently proven.

The public Supavisor implementation uses pooler application names, corroborating
the compatibility risk without identifying staging's deployed revision:
https://github.com/supabase/supavisor/blob/main/lib/supavisor/db_handler.ex

CORE owns the bounded local correction granted in
CORE05_APPLICATION_CONNECTION_CORRECTION.md: preserve separate failure/stage
receipts; record exact verified physical connection identities without trusting
application-name preservation; retain strict TLS, role/database binding and narrow
termination; design exact-state continuation using the existing synthetic records.
No frozen domain semantics, provider settings, privileges, API routes or active
runtime are changed. QA independently reviews the correction before any new proposal.

The existing target is occupied and the original approval consumed. Do not rerun
the old command, recreate records, erase history or request another password until
a distinct reviewed continuation has its exact permission. No new user action is
needed while the local correction is prepared. No paid resource or new spending
commitment has been created. The phone journey remains gated by CORE-05 and the
recorded CORE-06/07/08 and FE-02/03 prerequisites.

## Evidence

All files below are in evidence/core05-application-staging/:

- connection-approval-20261011.json, connection-issued-20261011.json,
  connection-claim-20261011.json, connection-outcome-20261011.json.
- connection-result-20261011.json: original failed helper receipt.
- connection-reconcile-20261011.sql/.csv/.json: first read-only observation;
  CSV SHA-256 ce2110b36f23375ebc2835a0ad5a5a629704ef8cee2a1dedc04b56996f6c2911.
- connection-followup-20261011.sql/.csv/.json: later read-only observation;
  CSV SHA-256 83a5c63ad39004fc4c63364a307ebffcd1ba0e4f8ced8adbb73a03f39fabe94c.

QA failure reconciliation: 4b670900272f85675f26fcc920aa0e5bab585d05.
QA's later observation addendum is 91b9ce0d5d25c28fc222c0612e908226653f5c41,
integrated at 198cf16. TL accepts that scoped containment observation. Neither
review is a passing binding result. Existing accepted managed installation and provider evidence remain valid.

## Accepted local correction, not a managed retry

CORE b1111f6 is independently accepted by QA 18ae406 and integrated at
e2bb8da/e25c6b7. All ten changed files match the QA hashes; four original receipts
also match unchanged. Ten focused owner results are reused without QA/TL reruns.
The correction records verified physical identity before label diagnostics, keeps
work/cleanup failures and progress separately, and allows only exact retained-state
continuation. It does not change runtime, privileges or frozen semantics.

The concrete proposal is CORE05_APPLICATION_CONTINUATION_OPERATOR.md. TL checked
its new run/request UUIDs against the original IDs, covering QA's stated freshness
caveat. No new managed approval has been issued or executed. Original failure and
containment evidence above remain unchanged; neither is whole CORE-05 acceptance.

# Run10: stopped before any provider login

10 October 2026. Source ff866a11e161ca798e680ad030ae694761132467.
Run b2af4f63-76f0-4bd1-9a79-d029e23473fd.

The fresh signup/Data API/email safeguards and initial zero-session inventory
passed. The explicitly approved reserved synthetic invitation was rejected with
"Email delivery is disabled in synthetic staging" in the actual invitation UI.
No HTTP status is inferred from that message. The same token hook was enabled
and the read-only package/source/ACL verifier returned its expected body hash.

The user ran the one-use launcher. It produced PROTECTED_BINDING_INVALID with
managedCalls=0 and cleanup=NOT_NEEDED. Source control flow locates rejection in
prepareOperator after private entry, before deliverOperator. The key/password
format check failed; the report does not identify which field. Fixed identity
bindings had passed earlier and remain unchanged. This is not a failed Supabase
login, password-authentication decision or a new observation of run9's anchor.

Required private formats are a matching sb_publishable_ key without surrounding
spaces and 12-1024-character passwords. The user confirms the intended entries meet
these rules. This does not identify the actual rejected bytes or field. No values
were requested, retrieved or exposed.
Do not guess which field failed, recover private inputs or rerun this command.

The token hook is disabled again and email denial stays enabled. Read-only
post-inventory at17:52:59 UTC confirms zero sessions across the five fixed
fixtures, with no canary user. One initial cleanup query had editor-retained SQL
and failed parsing (42601); it was cleared and the exact read-only inventory
then succeeded. That UI error is separately retained. Browser control was
reconnected through the existing Chrome extension; future use should retain
that direct tab binding and select-all/delete before replacing Monaco content.

The original report, consumed run/approval claims, null-hash/null-exit launcher
outcome, actual UI receipts and inventory are preserved in evidence/platform-e1.
Run10's report SHA-256 is
`ddc44aad0a97bf13be26ed55d1f5ec8d84e47d880793a3379267d212fb380663`.
The ledger's missing report hash must not be filled in retrospectively.
Independent QA e7cb48f (integrated12646c3) accepts artifact reconciliation and
scoped cleanup with that ledger limitation. No runtime/CORE-05/phone acceptance
or managed retry follows.
No successful local tests or provider login/logout schedules were repeated.
No new paid resources, provider privileges, real data or spending commitments.

Local correction2885dfa is now independently accepted by QAeadab93, integrated
8e8de40. Each field is checked before acknowledgment; fixed guidance permits
correction without extending deadlines. Evidence: run10-entry-fix-2026-10-10.json.
This does not identify the original rejected field. No private entry now. A further managed
window requires a fresh specific release; the present one-use approval is spent.

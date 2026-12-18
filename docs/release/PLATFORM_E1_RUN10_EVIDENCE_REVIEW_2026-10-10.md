# QA: run10 pre-dispatch rejection and cleanup

10 October 2026. **Artifact reconciliation acceptable with the explicit ledger limitation below; attempt remains BLOCKED.** No tests or managed actions were repeated.

## Evidence and source

- Artifact pin `9bf187b5dbd1f51377175ae749eb48ba5c93bca5`; source `ff866a11e161ca798e680ad030ae694761132467`; run `b2af4f63-76f0-4bd1-9a79-d029e23473fd`.
- Original report SHA-256 independently matches `ddc44aad0a97bf13be26ed55d1f5ec8d84e47d880793a3379267d212fb380663`. Approval SHA-256 is `424f029daeba518c9a2046d414f6e3fc75d0766574c30edf015fc2bf5304a04e`.
- Matched all11 approved source-file hashes against Git, Node version/executable hash, exact approval bytes, all four receipt hashes and their committed evidence bytes. The specified original non-secret bundle contains only approval/receipts; SHA-256 `88bfd43d54d694c48e4b8279e2fe999f7aa1896ef1dfcf6a5e3030a2cb1a9a77`. No private credential source was read.
- Relative to accepted diagnostic1b08e48, the only executable change is the operator's literal probe pin, now matching the reviewed diagnostic probe. Launcher, private-entry mechanism, validation predicates, hook SQL and protocol are unchanged.

## Control flow and ledger limitation

`core-e1-launcher-blocked-v1 / PROTECTED_BINDING_INVALID`, `managedCalls: 0` and `cleanup: NOT_NEEDED` are consistent with `prepareOperator` rejecting private binding validation after entry but before `dispatched = true` and `deliverOperator`. Fixed identity bindings passed earlier. The report does not identify the invalid entered field; it is not a provider login/password-authentication decision. No token, anchor subtype, refresh or inventory window was reached, and run9's anchor cause remains unknown.

**Zero means zero probe-dispatched Auth calls, not zero staging operations.** The separately approved invitation/email-denial check, dashboard settings, hook activation/verification/disablement and read-only SQL occurred. Interpret TL's `managedAuthCalls: 0` narrowly in that same sense. The explicit invitation UI denial supports rejection by the email safeguard; no HTTP status or independent SMTP audit is inferred.

Run/approval claims match and remain `CONSUMED_NO_AUTOMATIC_RETRY`. The launcher catch path records **null report hash and null exit code**, consistent with these retained outcome bytes. The blocked report is separately hashed but contains no run/source identifiers and is not cryptographically linked by that ledger outcome; its association relies on TL's retained run-specific capture. Preserve this limitation and the original `NOT_RUN` preparation snapshot. Do not retroactively fill ledger fields or infer a ledger-recorded exit2.

## Chronology, cleanup and disposition

Times here are **Europe/London (BST)** on10 October. Fresh settings18:46:22, zero-session inventory18:46:49, invitation denial observed18:47:39 and hook verification18:48:44 precede approval18:49:30.367, claim18:50:10.829 and blocked outcome18:50:58.379. All receipts remain fresh even at outcome (oldest276378ms; approval remaining811988ms).

The retained hook-state evidence at18:52:01.178 shows token hook **DISABLED**, email denial **ENABLED**. The saved read-only SQL-editor error42601 is preserved separately; TL records retained prior SQL, corrected editor replacement and no Auth rerun. The successful fixed inventory at18:52:59.083192 shows zero session rows across A/B/priorA/priorB/canary and no canary user; A/B accounts remain. Before/after query hash `04b242367f58c956fa98e1e94a4c757770d67e1025856b74f2da4bfa47dd9c4a` matches committed read-only SQL. This accepts cleanup evidence only for those five named fixtures, not project-wide absence of sessions/resources. Review is of saved artifacts, not a new live observation.

**No further attempt is released.** Do not recover/reveal private inputs, guess the failing field, weaken validation or replay the consumed command. Any future input-UX change or managed attempt needs its own scoped review/release. QA made one documentation-only disposition: zero tests, managed calls, credentials, new agents, dependencies, runtime/hook/frozen changes. Prior evidence and canonical QA counts remain unchanged; CORE-05, QA-02 and physical-phone acceptance remain open/gated.

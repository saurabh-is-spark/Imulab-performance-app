# Independent QA — E1 run7 evidence close-out

10 October 2026. **Consistent evidence for the selected managed local-logout observations; not application or release acceptance.** Run7 correctly remains `OBSERVED_NOT_ACCEPTED / API_OBSERVATIONS_ONLY`. No blocking inconsistency found in this bounded artifact review following parser review `bbcb5c3`.

QA inspected the preserved non-secret files under `docs/technical-lead/sprint/evidence/platform-e1/` in the integration checkout, calculated hashes locally, compared records and checked the pinned source blobs. No tests, managed calls, new agents, runtime edits, protected input access or architecture research occurred. The pre-run inventory, referenced read-only SQL and narrowly relevant identity-digest/signature definitions were used only to resolve bindings and observation meaning; safeguards were not broadly re-audited.

## Binding and chronology

- Run `88fa9dba-8e1e-448d-bfd1-1a5c6668697d`, source `e4627a35b175eaf602601bcf57e60d5730249fa0`, project `rmypuzdijophgopiyixy`, mode `logout-local`. Approval/report source objects match, and all 11 recorded file hashes match immutable source blobs. Probe hash remains `0d9ef81c613182beed64db151b42e6940b60e73f56c4352bb44f56cd6e3b9bde`; frozen/protocol pins match. Node provenance is recorded attestation, not independently re-executed here.
- Serializing the preserved approval object reproduces approval-record hash `9a25a47b04389e6f0b9dc06832297f8076f28bba0db495ec73cbe0689a35cbf2`. Report, identical run/approval claims and outcome agree on the applicable identities; outcome binds the exact report hash below and records exit0. Approval/report receipt pins agree; protected receipt bytes were not reopened. A/B identity digests reproduce from the fixed SQL fixture emails plus inventoried subjects, and pre/post fixture records match.
- UTC chronology: issued09:21:15.984, claimed09:21:43.353, outcome09:24:03.910, inventory09:26:39.385074. Claim/outcome precede the recorded receipt deadline09:33:00.907 and approval expiry09:36:15.984. Approval wrapper `executionStatus: NOT_RUN` is the retained pre-execution snapshot; the later ledger records consumption/outcome. State remains `CONSUMED_NO_AUTOMATIC_RETRY`, not a reusable approval.

Exact preserved-file SHA-256 values:

| Artifact | SHA-256 |
| --- | --- |
| `run7-report-2026-10-10.json` | `a33004e87f986ebae0198cb927c734e25b9d64c059a9deb4d4d456a040ad84d2` |
| `run7-approval-2026-10-10.json` (wrapper, not approval-record hash) | `0bddfbfb7ac5f0fe30e582180001a62ee5bfedc54f9c04279d6510ccac1b880b` |
| `run7-ledger-2026-10-10.json` | `a553d618b87c3a60cd34d5731f6a89f06718447f1677877e0ee3351c401fd67a` |
| `inventory-after-run7-2026-10-10.json` | `2d771b6aaddf20541c1053b85ef669831720ea2572658e1814e2e094d1619612` |
| `inventory-after-run7-2026-10-10.txt` | `dcf8ab052ae7fbbf812c1bcc902c6146c7b37db7903fa4be5645464eab276942` |

## Supported observations and limits

- All 22 ordered observations agree with the managed/transport counts. A1/A2/B1 login and online controls return200; A1 refresh returns200 with stable subject/session, distinct A device sessions and a changed refresh token. Unchanged AMR is explicitly not trusted original-session-start evidence.
- Local logout is call11/204. Calls12–13 deny original and refreshed A1 tokens online with403/`session_not_found`. **A2 and B1 remain online-valid at calls14–15/200, before any cleanup begins at call17.** This supplies the preservation assertions missing from run6, independently of the later inventory. Call16 rejects revoked A1 refresh with400/`refresh_token_not_found`.
- The harness reports `signatureMayRemainValid: true` from its post-logout verification of the original token; QA checked the meaning in the pinned source, not a retained credential. Signature validity does not imply online authority. Cleanup acknowledges A1 already absent and logs out A2/B1, with all three subsequent online checks403/`session_not_found`.
- The inventory JSON exactly matches all five compact rows in the preserved SQL Editor text, including timestamp/operator/subjects/counts. At **10:26:39 Europe/London (09:26:39 UTC)**, A, B, priorA, priorB and canary each have zero session rows. The four non-canary fixtures retain one user and one identity each; canary has neither. This separately reconciles named-fixture session rows only: not zero accounts/resources, project-wide state, refresh-token-table inventory or continuing absence. Preserve report cleanup `ACKNOWLEDGED_NOT_INVENTORIED` and null residual count; the subsequent inventory supplements rather than rewrites it.

## Gates remain open

The missing bounded **local-logout provider observations** are now evidenced by run7; historical run6 remains unchanged. **Global logout remains unexecuted/unproved** and requires separate source-bound approval and fresh receipts, not reuse of this consumed ledger. **G1/G2, CORE-05, QA-02 and physical-phone gates remain open**: original-session-start provenance and transaction-current application authority remain blocked, application fields remain null and `core05Accepted` remains false. No inference is made about application expiry/activity/tombstone rules, MFA/SQL capability, revoke/admission/publication/replay fences or downstream acceptance. Canonical QA counts are unchanged. This closes only the requested evidence verification; no further execution is requested by this note.

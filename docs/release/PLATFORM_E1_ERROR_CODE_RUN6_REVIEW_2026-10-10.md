# Independent QA — E1 error-code correction and run6

10 October 2026. **ACCEPTABLE as a bounded test-tool correction. No managed lifecycle or CORE-05 acceptance.** No blocking defect found in the reviewed delta; no broad security clearance is implied.

Reviewed correction `c25fa2dc6da6791471b88a0e5b86016458287345` against `5c7449b9a8baf49e4681190235fe6b8ac2de6349`. Read the requested correction/result documents, correction evidence, run6 reconciliation, exact report, inventory and referenced inventory SQL/log evidence from immutable `d5da1be3a06e4a8620120a0c5ba68f539ab33e54`. No changing integration worktree, managed service, credential, runtime, contract or migration was modified or accessed for execution. QA performed local artifact/source inspection and only the two requested focused regressions; no additional reviewer was spawned.

## Correction and independent checks

- Legacy numeric `code` must equal the actual HTTP status; its allowlisted `error_code` supplies the reason. New string `code`, reason-only `error_code`, and matching duplicate reason fields are accepted. Unknown, malformed or conflicting fields remain uncertainty; null `error_code` cannot fall back to a different valid-looking `code`. No message matching or arbitrary403 acceptance was introduced.
- Caller status gates remain unchanged: a recognised body on an unsuitable HTTP status does not establish logout. Negative current-session and already-gone cleanup acknowledgement still require `session_not_found`; generic credential failure is not termination evidence. This does not undo the prior cleanup/provenance corrections.
- Independently calculated corrected probe SHA-256 **`0d9ef81c613182beed64db151b42e6940b60e73f56c4352bb44f56cd6e3b9bde`** matches the operator's exact literal pin. Protocol SHA-256 remains **`ebe9713b8209d941d90ee082954abcff3154ae45cac3692d76e87251298e1efa`**. The code change is limited to test-tool parsing, its operator pin and two regressions, with TL's associated evidence/ownership records.
- **2 tests pass, 0 fail, 0 skipped, exit0** against an immutable archive of the corrected candidate. These exercise three injected lifecycle modes, four accepted representations and ten rejected representations, including redaction checks. The reported 46 checks and committed TTY/source/ownership checks are TL's results, not rerun or counted as independent QA tests here.

Exact executed command:

```sh
NODE_OPTIONS='--import=/Users/christymarshall/.codex/worktrees/78e3/IMULAB_app/tests/security/platform-e1/offline-review-guard.mjs' \
  node --test --test-name-pattern='legacy numeric|error-code compatibility' \
  /private/tmp/imulab-qa-e1-c25fa2d.tSQNwv/imulab-backend/test/core/platform-e1/probe.test.mjs
```

Only injected in-memory transports ran, under the existing QA network-denial preload. No managed call, approval consumption or lifecycle retry occurred. The supplied upstream-format explanation supports the compatibility correction; QA did not independently query upstream or identify the deployed Auth revision. **Run6 retained no raw error body**, so numeric-code shadowing is a demonstrated format bug consistent with run6, not a proven reconstruction of that exact response.

## What run6 establishes

Run `d023f34b-b8e3-4cbb-b979-a0955eae2624` used source `d30e1ce1b8dc3edab114591f001265305c74d51e`, not the correction. Its report remains **BLOCKED / DEPENDENCY_UNAVAILABLE**, with 18 managed requests, local-logout mode, application fields null and CORE-05 false. QA verified the report's exact hash **`4aa917cfe73c8500d33cb5627c6961f36cae334aae24836526dadfb524169f3f`**, equality with the embedded reconciliation report, and matching run/source/approval identities and outcome report hash in the included one-use ledger records. The ledger remains consumed: no automatic retry.

The observations support A1/A2/B1 password sign-in and online controls returning200, successful A refresh with stable subject/session, changed refresh token and distinct A device sessions, then local logout204 and original-token online403. They do not establish a recognised post-logout reason under the corrected parser. The latest cleanup-related Auth log says `Session not found`; it is corroboration, not the missing HTTP body or a per-assertion substitute.

QA also verified inventory hash **`cb0b7b4a1582b70b272ccd5f052d2618d083493eae4b697f9d3f34fccaad8f77`** and its timestamp against reconciliation. This separate read-only snapshot records **zero session rows for A, B, priorA, priorB and canary at 09:54:49 Europe/London** (source08:54:49 UTC), after the recorded outcome. A/B/priorA/priorB each still have one user and one identity; canary has none. The referenced SQL counts only those fixed fixture aliases. This is stronger than the earlier dashboard no-match, but is **not** zero remaining accounts/resources, a project-wide session inventory, a refresh-token-table inventory or a guarantee about later state. QA checked the recorded artifacts, not a fresh managed query. Preserve the original report's unknown cleanup count; attach the later scoped inventory rather than rewriting its result.

## Exact remaining scope

1. With new source-bound approval and fresh timed preflight/fixture receipts, complete a bounded **local-logout** schedule: required healthy controls; recognised original-token denial under the corrected parser; refreshed-token online denial; A2 and B still online-valid **before cleanup**; revoked refresh rejection; and any claimed post-logout signature-validity observation. The intended later assertions were not reached in run6. Cleanup204/403 responses and a later zero-session snapshot do not substitute for preservation checks.
2. The **global-logout** schedule remains separate: both A sessions denied, B preserved before cleanup, revoked refresh denied, and appropriately scoped independent post-run reconciliation. Run6's local mode supplies no global proof. Do not reuse its consumed approval or turn the local correction into an automatic managed rerun.
3. Original-session-start provenance, exact application12h/30m/activity/tombstone semantics, current MFA/SQL capability, provider-check-to-SQL authority, app revoke/admission/publication/replay fences and the physical-phone journey remain separate unproved gates. Only the missing bounded lifecycle observations should be scheduled next under their explicit release; this note requests no broad regression or new architecture work.

The parser correction can be retained as test tooling. This QA review closes the requested independent review of that correction and these historical run6 artifacts, **not** the skipped managed assertions. Canonical QA counts and CORE-05/QA-02/downstream holds remain unchanged. Only this QA evidence note is committed; no task-attributable billing amount is inferred from test duration or managed request timing.

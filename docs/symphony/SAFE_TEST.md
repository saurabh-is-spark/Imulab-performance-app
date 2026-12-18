# Safe canary and rollout acceptance

The direct app-server synthetic coding canary already passed; **the real GitHub-backed Symphony canary remains pending** because tracker tokens are not configured. Do not use the former as the latter's acceptance record.

1. Keep `control.enabled=false` and all live backlog issues free of `symphony:eligible`. Leave existing sprint agents and their heartbeat untouched.
2. Finish the dedicated runner and repository-scoped token setup in README. Authenticate the isolated Codex home using normal ChatGPT login. Run unit tests and regenerate the app-server JSON schema into a temporary directory. Verify `on-request`, `workspace-write` and `workspaceWrite` are supported; omit all programme fields.
3. Create just one issue `[SYM-001] Symphony synthetic canary` in the repository, with labels `symphony:canary` and `status:Ready`. Its task: create only CANARY.md containing `IMULAB_STANDARD_OK` plus newline in an empty workspace. No application files, services, installs, data or vendor calls are needed. Record its exact number.
4. Set `IMULAB_CANARY_ISSUE_NUMBER`, `IMULAB_CANARY_WORKSPACE_ROOT` (new empty root), `IMULAB_CANARY_RECEIPT` (protected nonexistent file), and the standard binary/control/home/token paths from README. Launch only this workflow:

```sh
"$IMULAB_SYMPHONY_BIN" \
  --i-understand-that-this-will-be-running-without-the-usual-guardrails \
  "$IMULAB_CONTROL_ROOT/docs/symphony/CANARY_WORKFLOW.md" \
  --logs-root "$IMULAB_RECEIPT_ROOT/canary-logs"
```

The preview acknowledgement is required by the pinned executable; it does not override the explicit sandbox or approval policy. The hook validates the exact single issue number and an empty workspace before the worker starts. The worker has no tracker tool. A trusted after-run hook verifies file contents, persists Review/Blocked, updates the issue label and posts the result. Subsequent attempts are denied by the receipt, including after a restart. Stop this dedicated process after the result; it is never the live sprint service.

5. Verify exactly one `GH-N` workspace, one CANARY.md, a completed normal-model turn, no forbidden request fields and an external Review receipt/comment. Mark Done only after TL accepts this evidence. A failed hook, missing file, extra file, approval request or timeout fails the canary. Do not put fake success in the control file.
6. Test negative admission offline: unmet/reopened/missing dependencies, duplicate canonical IDs, closed-but-unaccepted tickets, external status disabled/absent, FE-02 hold, live-sprint reservation, disabled scope and persistent Blocked receipt. `test_control.py` and `test_integrity.py` cover those policies without dispatching backlog work. Also test absent/non-ancestor Git prerequisites and freeze, wrong HEAD/branch/remotes, dirty checkout, source/manifest drift, phase mismatch, foreign receipt selection, metadata tampering, and files created/modified/deleted by tests (including ignored files).
7. On the actual runner, exercise OS denials using harmless sentinel files representing TL-owned, sibling, controller and personal-data paths; test denied network destinations with synthetic requests; never probe real athlete data or production endpoints. Confirm the worker cannot read host tracker credentials, write control files, edit shared router/types/config, push, merge or access deployment/vendor credentials. The supplied runner verifier must attest these actual denials. A prompt or passing diff check alone is insufficient.
8. Test host-side failure handling: remove tracker read access, fail one required test, crash/restart the supervisor and reopen a predecessor. Each must persist or surface Blocked and prevent another coding attempt until its prerequisite is resolved. Preserve logs and candidate files before terminal cleanup.
9. TL records canary and runner evidence, accepted Wave-1 commit, real TL-02 freeze commit and one explicitly bounded Pilot implementation scope in the protected control file. Start the Wave-2 supervisor only then. Keep maximum concurrency one. TL reviews the first candidate and integrates it manually before admitting broader work. CORE-03 request-validation helper plus synthetic tests is only a conditional candidate after freeze; it must exclude shared router/identity/store/vendor changes and must not complete CORE-03 as a whole. `cffbb76` remains 1.0.0-rc.1 NOT FROZEN; nothing is released now.

Re-run the direct bridge canary when updating Codex (empty output directory required):

```sh
python3 -B tools/symphony/smoke.py \
  --workspace /private/tmp/imulab-new-canary \
  --output /private/tmp/imulab-new-canary-result.json
```

Do not reuse or reset an active workspace. Archive evidence, create a new workspace, and use a fresh canary issue/receipt for another real tracker test.

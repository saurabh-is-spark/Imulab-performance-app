# IMULAB Symphony setup — staged, disabled

24 September activation checkpoint: TL-02 is frozen and the user has authorized
conditional activation. The local VM and pinned Linux tools are installed, but
OS probes have not passed, a proposed security exception was rejected by automatic
approval review, and browser control is blocking GitHub credential creation.
The VM is stopped and live dispatch remains disabled. Current evidence, exact
approval proposal and remaining engineering gates are in
[ACTIVATION_PREPARATION.md](ACTIVATION_PREPARATION.md). The older preparation
statements below are historical; they do not reopen the contract freeze.

21 September follow-up: [infrastructure evidence](INFRASTRUCTURE_REVIEW.md), [proposed staging architecture and account names](STAGING_PROPOSAL.md), and [independent Symphony preparation/status](ACTIVATION_PREPARATION.md). The user reports no verified estate; no cloud resources are created and live dispatch remains disabled. This candidate still requires TL adoption.

Prepared 18 September 2026; TL control corrections completed 20 September 2026 on `codex/symphony-setup`, in an isolated worktree based on `ed91dcdd59e6525d4892ef0ec22870cf6a624561`.

**Do not switch the live sprint yet.** No current agent, heartbeat, specialist worktree, sprint baseline document or application feature was changed. This package prepares the control plane; it is not a claim that unattended production engineering is ready. GitHub credentials and a hardened runner are not configured. No remote issues were created. Nothing runs as a background service.

## What is included

- Root `WORKFLOW.md`: Symphony GitHub configuration, per-issue isolated clones, one worker/one turn, explicit sandbox, proof-of-work and TL-only integration rules.
- `backlog.json`: all 72 tickets, preserving original IDs, titles, descriptions, owner/domain, priority, dependencies, acceptance criteria, Pilot/Conditional/Full scope and Start. Counts: 37/17/18.
- `issues.import.json`: ready-to-import issue titles, bodies and labels; importing is idempotent by canonical-ID marker and never overwrites existing issues.
- `tools/symphony/control.py`: export, import preview/apply, dependency reconciliation and fresh admission checks.
- Trusted workspace hooks, ownership/test verification, persistent run receipts and an opt-in supervisor. Receipts prevent silent retry after Review/Blocked or a crashed run.
- `CANARY_WORKFLOW.md`: a separate one-ticket GitHub-backed canary with no application clone.
- Standard-access app-server bridge, dedicated Codex config, binary pins and local regression tests.
- `ACCESS_PROGRAMS.md`, `VALIDATION.md`, `SAFE_TEST.md`: compatibility findings, actual evidence and rollout checks.

## Tracker/control-plane structure

Use **GitHub Issues in IMULABUK/IMULAB-performance-app**, optionally displayed in a GitHub Project named `IMULAB Engineering`. A Project board is a view; issue status labels are authoritative for this controller. No additional tracker subscription is needed.

| Field | Storage |
|---|---|
| Canonical ID | `[CORE-04]` title prefix and `<!-- imulab-ticket:CORE-04 -->` body marker; immutable mapping export |
| Native tracker handle | GitHub issue number; Symphony logs `GH-123`. Never replace the canonical backlog ID with it |
| Owner/domain | `owner:CORE` etc.; preserve the actual Owner column (CORE-07 belongs to TL) |
| Priority | `priority:P0/P1/P2`; controller selects priority before ID, with a running ticket first |
| Scope | `scope:Pilot/Conditional/Full`; only explicitly enabled scopes enter admission |
| Original Start | `start:Yes/Fixtures/Wait`; preserved historical buildability, never overwritten by phase |
| Execution phase and scope | Supervisor-owned `dispatch.phase: fixtures` or `implementation`, with reviewed `bounded_scope` and `completion_target` |
| Dependencies | Verbatim source text plus canonical dependency-ID list in `backlog.json` |
| Acceptance | Verbatim source criteria in issue body; proof must address every criterion |
| Operational status | Exactly one `status:Backlog/Ready/In Progress/Blocked/Review/Done` label |
| Dispatch | `symphony:managed`, `symphony:wave2`, and controller-owned `symphony:eligible` |
| External gates | V-01…V-09, matching the existing TL-03 vendor register; separate evidence in trusted control file |

Native GitHub `open` includes Backlog through Review. `closed` plus `status:Done` is necessary, but insufficient, for completion: the trusted control file also needs TL acceptance, evidence, a full integration commit SHA, `phase: implementation` and `parent_complete:true`. Review receipts always retain `parent_complete:false`; fixture or bounded-scope evidence is never parent acceptance. Closing an issue as cancelled/duplicate, finishing a session, merging an unrelated branch, or resolving TL-03 does not satisfy it.

| Transition | Authority / condition |
|---|---|
| Backlog/Blocked → Ready | Controller: all dependency, external, scope, release, hold and runner gates pass |
| Ready → In Progress | Trusted Running receipt after fresh pre-run admission |
| In Progress → Review | Trusted verifier: owner/path checks, required tests and proof pass |
| Any active work → Blocked | Missing/reopened prerequisite, explicit hold, failed test, denied permission, missing proof or failed verification |
| Review → Done | TL only, after exact-commit integration acceptance |
| Review/Blocked → rework | TL records reason and new dispatch/base; archives old receipt/workspace before a fresh attempt |

A Blocked ticket only becomes Ready automatically when its actual prerequisite evidence changes. Manual blockers and the FE-02 user hold need explicit recorded release. Existing Wave-1 ticket reservations need TL handoff evidence; current sprint agents are never discovered, messaged or modified by these scripts.

## Dependency and external rules

The pinned GitHub adapter exposes `blocked_by: []` and does not translate dependency prose. A Ready label alone therefore cannot enforce this backlog. Our controller evaluates the graph and the trusted before-run hook rereads current tracker state before any coding attempt. Missing, duplicate, malformed, reopened or unaccepted dependencies fail closed; graph cycles fail export.

`LAB-05` requires accepted CORE-04, LAB-02 and LAB-03; `COACH-03` requires CORE-04, CORE-06 and COACH-02. `CORE-04` waits for TL-02. No local fixture pass or candidate commit unlocks those edges.

Qualified dependencies such as “LAB-06 if ordering enabled” are retained verbatim and conservatively treated as required. TL must approve an explicit mapping amendment for a disabled capability; the controller does not infer N/A. The original Start field is not an execution phase. For reviewed early fixtures, TL grants a bounded scope on the **existing canonical parent**, sets `phase: fixtures`, `completion_target: bounded_scope`, and supplies explicit `fixture_dependencies` and `fixture_external_gates` subsets (including empty lists when justified for synthetic-only work). These govern only that bounded fixture attempt; the parent dependency graph and external approval records remain unchanged. Fixture writes are limited to owned test/fixture/document paths. No child IDs outside the 72-ticket manifest are supported. Implementation ignores fixture subsets: it requires every parent dependency and a real TL-02 freeze, even for a bounded implementation slice.

Garmin V-02, processor V-03, SiS/rights V-04, and Maya/content V-06 require `status: verified`, accountable `approved_by`, and `evidence`. Disabled/unavailable is never verified. Code completion, environment-variable presence and TL-03 completion do not create those approvals. Keep credentials out of tracker descriptions and JSON; store only references/evidence locations. V-01 lab, V-05 clinical, V-07 experts, V-08 identity and V-09 operations follow the same rule.

## Sandbox, ownership and approval policy

Use `on-request`, explicit `workspace-write` with tool network disabled, no writable global temp directories, no agent/subagent creation, no web search/plugins/MCPs in the dedicated Codex home, and no tracker dynamic tools. The bridge removes tracker tools and inherited credentials. Do not use Symphony's example `approval_policy: never`: this pinned implementation treats that value as permission to auto-approve some server requests. Its default object-form `reject` is also incompatible with this Mac's generated schema; the explicit supported policy avoids that mismatch.

**A writable Git clone and a prompt are not OS ownership enforcement.** Before enabling Wave 2, the platform owner must supply a dedicated runner account/VM with no real athlete data or production/commercial credentials; root-owned control files and receipts; a read-only sanitized source mirror; and enforced per-ticket write grants. The trusted `IMULAB_RUNNER_VERIFY` executable is a required integration point, not supplied as a no-op. It receives four arguments: workspace, owner, JSON allowed-path list, and JSON protection requirements (metadata paths, `.git`, receipt root, run ID, and quiescence). It must fail unless actual OS denials of TL/control/sibling/metadata/Git paths, outside-data reads and vendor/production egress are proven. It must also prove that no worker/test child remains able to mutate files while final verification runs. Root-owned metadata and OS protection are required: chmod 0444 in the hook is only a detectable advisory flag, not the security boundary. This runner policy is **not installed or validated on the user's personal Mac**. `enabled:false`, missing attestations and missing verifier keep live work disabled.

The supervisor/hooks need their own protected OS identity. The bridge and its children must run under the restricted worker policy; environment stripping alone is not credential isolation. The worker must not read the supervisor's process environment/control secrets. Only model authentication/endpoints are available to the app-server; worker shell/test processes must have no external egress. Provision dependencies from reviewed lockfiles before dispatch. Do not copy `.env`, local databases, desktop home, Keychain, cloud profiles, SSH agent, browser sessions or production access into the runner.

`OWNERSHIP.md` and the existing machine map remain authoritative. Unknown paths/migrations and cross-domain edits fail the trusted post-run verifier. TL-owned files are read-only at the OS layer, even if a ticket lists them. A shared edit is an escalation to TL, who makes it in the integration workflow. This package's new `WORKFLOW.md`, `tools/symphony/**` and `docs/symphony/**` are proposed TL-owned orchestration paths; TL must register them in the existing ownership map when adopting the package. The current map has not been changed.

No push credentials or push remote enter coding workspaces. No agent merges, deploys, sends messages, orders tests/products or calls payment/vendor APIs. A separate TL-controlled publishing/integration step exports the local candidate after review. GitHub branch protection must require TL review and required checks, disallow bypass/force push, and keep bot identities unable to merge to main or integration. Remote protection was not inspected or changed here.

## Exact remaining operator steps

1. **Repository admin:** provide two repository-scoped GitHub App installations/tokens via the runner's secret store: `IMULAB_TRACKER_READ_TOKEN` (metadata/issues read) and `IMULAB_TRACKER_WRITE_TOKEN` (issues write only, no Contents/Actions/Deployments write). Configure single-writer ownership of orchestration labels. Do not paste tokens in chat. These credentials were absent during setup.
2. **Platform owner:** provision and verify the runner policy above, plus `IMULAB_RUNNER_VERIFY`; provide a sanitized source mirror from the TL-accepted commit. This is required before live coding, not an optional hardening exercise.
3. **TL:** review/adopt this branch after Wave-1 integration; record the accepted integration and TL-02 freeze evidence, retain any unresolved ticket/external gates and FE-02 hold, and assign these new orchestration paths to TL. Do not cherry-pick into an actively changing checkout without TL coordination.
4. **Operator:** put pinned binaries in a dedicated tool directory; verify checksums from `versions.json`. Authenticate a dedicated Codex home through normal `codex login` using the existing ChatGPT account; install exactly `tools/symphony/codex-config.toml` there. Do not change the desktop configuration or request any access programme. A changed binary fails the pin and requires revalidation.
5. **Operator:** import the mapping with dispatch disabled; run the GitHub-backed canary in `SAFE_TEST.md`. Only after TL accepts its real tracker/workspace/receipt evidence may the canary field be populated.
6. **TL/operator:** copy `control.example.json` into a protected directory outside coding workspaces; fill evidence and per-ticket dispatch grants, then enable one Pilot ticket. Evidence objects (`wave1_integration`, `canary`, `isolated_runner`, individual dispatch, and an implementation `tl02_freeze`) need `approved_by` and `evidence`; runner also needs `enforced:true`. Wave-1 and each accepted dependency need full `commit` SHAs. Accepted dependencies also require `phase: implementation` and `parent_complete:true`. `tl02_freeze` requires `status: frozen`, version, and full commit SHA; when TL-02 is a direct predecessor its acceptance and freeze commit must match. The checked-in state explicitly retains `1.0.0-rc.1`, `not_frozen`, with no approved commit. Do not set evidence booleans as a substitute for actual verification.

Commands from the reviewed control checkout:

```sh
python3 -B tools/symphony/control.py export
python3 -B -m unittest discover -s tools/symphony -p 'test_*.py' -v
python3 -B tools/symphony/control.py import
# After reviewing the preview, create only missing issues:
python3 -B tools/symphony/control.py import --apply
python3 -B tools/symphony/control.py reconcile --control "$IMULAB_CONTROL_FILE"
# After all rollout gates, start a foreground service (no launchd modification):
python3 -B tools/symphony/run.py
```

Set these nonsecret paths in the supervisor environment: `IMULAB_CONTROL_ROOT` (reviewed checkout), `IMULAB_CONTROL_FILE`, `IMULAB_RECEIPT_ROOT`, `IMULAB_WORKSPACE_ROOT` (new dedicated root), `IMULAB_SOURCE_MIRROR`, `IMULAB_RUNNER_VERIFY`, `IMULAB_SYMPHONY_BIN`, `IMULAB_CODEX_BIN`, `IMULAB_CODEX_SHA256` (from versions.json), `IMULAB_AGENT_HOME`, and `SYMPHONY_INSTALL_DIR` (Burrito runtime directory). Never point workspace/source/control roots at an active specialist checkout. Keep receipts, logs and proof archives outside disposable workspaces because upstream deletes terminal-issue workspaces.

Each `dispatch[TICKET]` contains `base`, `approved_by`, `evidence`, `phase`, `completion_target` (`bounded_scope` or `parent`), `bounded_scope` (`description` plus acceptance-criteria list), `allowed_paths` (exact paths or approved trailing-slash prefixes), and `tests` as `{gate, argv, cwd, timeout}` entries. Fixtures require `completion_target: bounded_scope` and the explicit prerequisite subsets above. The controller never creates full-parent acceptance from a run receipt. Application changes require gate names `typecheck`, `lint`, `backend-syntax`, `lab`, `domain`, plus the automatic ownership verifier. Use `./node_modules/.bin/tsc --noEmit` and `./node_modules/.bin/eslint .` under imulab-client; `node --check` for every backend module; `node src/lab/check.mjs`; relevant domain/security/contract tests from the frozen baseline. No package scripts or acceptance criteria are silently skipped. Existing sprint documentation is authoritative if it requires more.

Keep the control plane single-instance. Ctrl-C stops only its own Symphony process group. On tracker/reconciliation failure it stops its own service, retaining receipts/workspaces for inspection. On restart stale Running or Verifying receipts become Blocked. Verifying is an internal receipt state (the issue remains In Progress), preventing reconciliation from interrupting an otherwise valid long test run. TL rework must archive the receipt **and** its `bindings/GH-N.json` run binding and create a clean workspace; never reset away candidate changes. Before marking Done, export both tracked patch and untracked files, verify hashes, integrate through TL, archive evidence outside the workspace, then record acceptance.


## Commit, source and run identity checks

Every fresh controller/hook admission re-parses the 72-ticket source and checks the complete manifest against it, then compares trusted `artifact_hashes` for BACKLOG, SPRINT_PLAN, OWNERSHIP, ownership.json and backlog.json. Those pins are in the protected control file and require TL review when updated. An unchanged source checksum in a tampered manifest does not bypass the comparison.

The sanitized mirror must contain the exact dispatch base, accepted Wave-1 commit, every relevant accepted predecessor and the implementation TL-02 freeze commit. Each is resolved as an actual Git commit and required to be an ancestor of `dispatch.base`; Git replace objects are disabled. Before first run, the actual clone must have HEAD equal to base, the expected `codex/symphony/<canonical-id>` branch, no remotes, no tracked/untracked dirt, and no unreviewed ignored inputs. Reviewed preinstalled regular files may be pinned through `preinstalled_inputs_sha256` (digest of the ignored-file hash/mode inventory); symlinks are rejected. Read-only dependency tooling outside the clone is preferred. No task file can substitute for these Git checks.

The supervisor writes a unique immutable `bindings/GH-N.json` outside the worker workspace. It binds run ID, issue number, canonical ticket, absolute workspace, branch/base, source pins, dispatch scope/tests and the initial full file inventory. The receipt names that exact binding by digest. After-run selects it using the verified workspace identity and protected supervisor root, **never** fields from SYMPHONY_TASK.json. The two workspace metadata files are only read-only copies whose bytes and modes are repeatedly validated. A changed ticket, scope, source pin, branch, HEAD, remote, metadata file or binding blocks review.

The verifier scans before tests and again afterward, including ignored/untracked files and deletions. It rechecks final ownership, path/phase grants, required test groups and the final proof, then hashes the final patch, full inventory, every final changed regular file and deletion tombstone. Test-created forbidden paths cannot evade the gate. Git internals are protected by the required runner policy and checked for expected repository/branch/HEAD/remotes; the file inventory excludes `.git`. Final verification requires quiescent worker/test processes and repeats the binding and inventory checks before emitting Review. These local checks do not prove OS isolation, absence of background writers or credential separation; the runner must enforce and demonstrate those properties.

## Wave-2 recommendation

Switch **after Wave-1 integration, a real TL-02 freeze for implementation, the real tracked canary, runner denial tests and TL acceptance of the control-plane configuration**. Integration reference `cffbb76` still records TL-02 `1.0.0-rc.1 NOT FROZEN`: estate, identity and store decisions remain outstanding. The conditional first engineering candidate is a bounded **CORE-03 request-validation helper plus synthetic tests**, after those gates pass; no router, shared identity/store or vendor changes, and no claim of full CORE-03 completion. This setup releases no ticket. Keep TL and external approvals manual. Keep Garmin, commerce and content work blocked until their independent gates pass. Expand concurrency only after an observed successful review/integration cycle and an owner-aware locking design; the supplied controller deliberately admits only one issue.

Sources pinned for reproducibility: [Symphony specification](https://github.com/openai/symphony/blob/be10a1b79df723d6d7612b5651c8522704dafb2e/SPEC.md), [reference implementation guidance](https://github.com/openai/symphony/blob/be10a1b79df723d6d7612b5651c8522704dafb2e/elixir/README.md), [GitHub adapter](https://github.com/openai/symphony/blob/be10a1b79df723d6d7612b5651c8522704dafb2e/elixir/lib/symphony_elixir/github/client.ex), [Codex App Server](https://developers.openai.com/codex/app-server/).

# Symphony preparation independent of application hosting

## Actual protected launcher verified — 24 September 2026

Integrated implementation/evidence: `8a77cb8af6303336df76cbe4165c90d0f185bc20`.
All 26 paths pass TL ownership. The specialist protocol task failed on account
usage after initial inspection, without returning protocol evidence. TL then completed the authorized check directly:
actual pinned Linux initialize/fresh thread-start passes with the exact workspace,
permission profile and UID; cleanup is quiescent, protected receipts/state unchanged
and the runner restored to disabled. No inference, credentials or turn/start were
used. Evidence: `thread-protocol-verified.json` and its reproducible probe script in
the same evidence directory. This is not a full Symphony/model/GitHub canary.
Host offline preflight checks all 72 mappings/source/disabled controls,
but is not an overall pass: its historical temporary Mac Symphony binary is no
longer present. No pin is silently substituted; Linux adoption still needs the
actual model/canary gates below. Result: `runner-host-preflight.json` in the same
evidence directory.

TL centrally reviewed/applied the delivered 13-file runner proposal, registered
eight exact additional TL-owned paths, and corrected actual Linux startup issues:
individual file mount roots were replaced with a workspace mount whose effective
writes remain constrained by root-owned directories and exact precreated file
DAC; empty canaries now have root-created Git/config mount targets; absent
metadata is not mounted. A network assertion now correctly counts socket creation
being denied as a denial, with live supervisor positive controls retained.

All **185 local regressions pass**. The real fixed-operation launcher, installed
only in the isolated VM, passed eight model-side command isolation checks and
separate worker UID/file/secret checks. Both cgroups are quiescent afterward.
The successful local attempt is `4d8cbd711159430a8e9d17a83bba29ca`; preparation was
0.645 seconds (inside the existing 40-second hook limit), total verification
6.047 seconds. Earlier failures and the report-path correction are retained.
Evidence: `../technical-lead/sprint/evidence/symphony-activation/launcher-verified.json`
and `runner-tests.txt`.

This was explicitly a local synthetic runner check, not a real GitHub issue,
admission, completed model turn or CORE-03 canary. No credentials or inference
were used. The runner was restored to disabled; supervisor live dispatch remains
off. The successful local probe lease/evidence is held for TL reconciliation
before any later real canary. Preserve and identify it explicitly; never treat
the synthetic issue number as a real tracker item or silently reset a real run.

Remaining operational proof includes actual builtin file tools, effective bound
turn protocol and ordinary account inference, immutable auth handling,
credential/App approvals, real GitHub-backed safe canary and bounded CORE-03.
The existing explicit database-role/control-link approval holds are separate
from these independent runner checks. Cost questions do not pause the build.

## Latest activation follow-up — 24 September 2026

The user's renewed operational approval allowed the reviewed VM-only AppArmor
exception through normal approval review. It is installed; the global userns
restriction remains 1. The isolated VM is running. Precreating root-owned `.codex`
and `.agents` mount targets corrected the final sandbox startup failure.

- **20 actual standalone command/exec checks pass**, using known-live synthetic
  endpoints with supervisor positive controls. Includes protected read/write,
  rename/delete, model process environment/fd denial, IPv4/IPv6/UDP/Unix sockets,
  background writer cleanup and unchanged protected originals.
- **6 VM firewall controls pass**: root can reach live IPv4/IPv6 endpoints; dedicated
  model/worker accounts cannot. Current rules deny all outbound for both accounts.
  A later rule allows the model UID only local broker port 8890; all other model
  egress and every worker connection remain denied. Four actual broker checks pass.
- Chrome access works and the user completed GitHub Confirm access. No repeated
  sign-in/admin request is needed. No Symphony App or tracker token exists yet.
- The reviewed `tools/symphony/github_intake.py` is installed root-owned under
  `/opt/imulab-symphony`; systemd bounds it to two hours, 128 MiB and eight tasks.
  It listens only on VM loopback 8788; temporary SSH forwarding also binds only
  host loopback. `/etc/imulab-symphony/github` is root-only. App response/private
  key files are exclusive 0600, state/attempts are one-use and durable, redirects
  and ambient proxies are disabled, App owner/scopes and real RSA keys are checked,
  and responses/logs do not expose keys. Independent review corrections are
  covered by **11 synthetic HTTP/RSA tests**; existing 123 tests also pass.
- Automatic approval review rejected retrieving and sharing the temporary
  operator setup link with the existing Symphony task because that sensitive
  control-link transfer was not specifically authorized. **No link was retrieved
  or shared.** A single explicit approval request now covers the link and the
  exact private reader/controller App grants required at browser action time.
- The model proxy is installed under a separate unprivileged identity with no
  control/credential/workspace access. Exact CONNECT targets are auth.openai.com,
  chatgpt.com and api.openai.com on 443; nonpublic resolution and other hosts fail.
  Peer review found byte-budget and deadline defects; both are corrected and
  covered by five tests. Actual checks prove permitted authentication transport,
  denied unapproved destinations, worker access denial and model secret-intake
  denial. The combined suite is **139 passing tests**. HTTP 403 from the public
  auth landing page is transport evidence only, not authenticated model access.
- The current boot uses kernel `6.8.0-142-generic`; the successful probes in this
  follow-up ran on this boot. Installed binary/policy hashes, zero host mounts and
  actual secret-directory denials for model/worker/proxy are retained in
  `operational-inventory.json`. Earlier kernel observations are historical.
- The protected model/test launcher and actual completed turn binding remain
  engineering gates, with a bounded proposal assigned to Symphony.

These are actual intermediate checks, **not** live canary acceptance or permission
to dispatch CORE-03. No App/token, model login, tracker issue or coding dispatch
has been created. Linux binary adoption and full runner acceptance still require
the completed model/tool tests. Preserve the previous failed report as history;
new reports are `linux-probes-followup.json` and `firewall-probes.json` under the
sprint's `evidence/symphony-activation` directory. The existing synthetic tests
cannot satisfy GitHub or real model evidence. Main and production are unchanged.

## Earlier activation checkpoint — 24 September 2026

The user authorized operational activation: one live engineering canary, then
eligible dispatch only after acceptance. TL-02 1.0.0 remains frozen at
`8b85aeac9c4516fd1c5d944c69f2667056fc67fb`. The historical notes below do not reopen
that gate. **Activation is incomplete; live dispatch is disabled.** Neither a
tracked SYM-001 run nor the bounded CORE-03 engineering canary has occurred.

Actual local work:

- Installed checksum-verified Lima 2.2.0 under `/Users/Shared/imulab-symphony`.
  Created and booted `imulab-symphony`: Ubuntu 24.04 minimal ARM64, VZ, 2 CPUs,
  2 GiB RAM, 6 GiB disk, plain mode, no forwarded SSH agent or personal public
  key import. Guest inspection found no virtiofs/9p/sshfs host mounts. No paid
  resource was created. Kernel is `6.8.0-134-generic`; AppArmor and cgroup v2 exist.
- Provisioned non-sudo `symphony-model` (UID 999) and `symphony-worker` (UID 996)
  and root-owned control/receipt directories. This is provisioning, not proof
  of the complete worker/model/test isolation boundary.
- Installed the same accepted Codex/Symphony source versions on Linux. Codex
  reports `0.155.0-alpha.9`, binary SHA-256
  `74a97f16b1683f0f8da6c06960b8b7246129397afa0605c74b8d186650507b06`;
  Symphony SHA-256
  `d98a9c91b34b0f48897cff228b4f31f3551c0359db35777a669a95fc9a2f75f0`.
  Tags resolve to source pins `434535bddfaf405a032f57be3c1096dd25ff6312` and
  `be10a1b79df723d6d7612b5651c8522704dafb2e`. No silent `versions.json` update.
- Generated the actual schema: named `permissions`/`permissionProfile` are
  supported; the older sandbox-policy schema has no `readOnlyAccess` field.
- Ran unauthenticated, synthetic standalone `command/exec` probes. All ten
  command probes failed during sandbox startup, so they are **not** successful
  denial tests. Failures: Ubuntu namespace/loopback permission denial and a
  Codex panic for an individual-file write root (`PROOF.md/.codex`). Whole
  systemd-cgroup cleanup passed. Report:
  `/private/tmp/imulab-symphony-activation/linux-probe-report.json`, also retained
  inside the VM at `/var/lib/imulab-symphony/probe-report.json`. A directory-grant
  adjustment to the local probe proposal remains untested.
- Cleanly stopped the VM on 24 September while approval/access are pending.
  Its disk, installed tools and evidence remain available. No model login,
  tracker credential, model inference or live dispatch was configured.

Central corrections now require `IMULAB_RUNNER_TEST` for repository tests, passing
only a bound workspace/run ID and protected test index. There is no supervisor-
execution fallback. The installed launcher must independently verify the binding,
constrain the worker and quiesce all descendants. The tracker canary now rejects
missing-before, symlink/hardlink/nonregular, replay and missing/failing-runner
cases; requires bound completed model-turn and quiescence evidence; and preserves
unrelated tracker labels. See [CANARY_RUNNER_CONTRACT.md](CANARY_RUNNER_CONTRACT.md).
**123 offline regressions pass.** The OS and GitHub boundaries are explicitly
mocked; this is not live canary or isolation acceptance.
Permanent [evidence and summary](../technical-lead/sprint/evidence/symphony-activation/summary.json)
retain the failed OS probes and passing offline test log.

### Required approval and access

The specialist verified signed-in `IMULABUK` is a personal account with admin
access to the private repository. No Symphony Apps are registered or installed.
No organization upgrade is needed. Use personal-account-owned reader/controller
Apps at `https://github.com/settings/apps/new`, installed only on
`IMULABUK/IMULAB-performance-app`, with the agreed Metadata/Issues permissions.
Browser control failed loading its request-header policy/Statsig. The user has
been asked to restore Chrome access in Codex; sign-in/admin rights are not the
blocker. No token, issue or label was created or changed. Never request secrets
in chat.

Automatic approval review rejected this proposed VM-only AppArmor exception as
a security-control change requiring specific user approval. **It was not
executed**; read-only inspection confirmed the profile file does not exist:

```text
abi <abi/4.0>,
include <tunables/global>
profile imulab-codex-userns /opt/imulab-symphony/codex/bin/codex flags=(unconfined) {
  userns,
}
profile imulab-bwrap-userns /opt/imulab-symphony/codex/codex-resources/bwrap flags=(unconfined) {
  userns,
}
```

It would permit those executables to create user namespaces by changing their
AppArmor treatment, weakening Ubuntu's default restriction for them inside this
VM. It would not itself prove safe worker isolation. Obtain explicit approval
before pursuing this proposal; do not install it indirectly or disable the
global restriction. Earlier usage-limit review failures were intermittent; the
substantive security rejection is the current approval gate.

Remaining technical gates: protected model/test launchers; actual denial matrix;
model-auth/egress isolation; cgroup lifecycle and proof archives; dedicated normal
ChatGPT login; scoped GitHub credentials; both real canaries. The bridge must bind
cwd/profile to the protected run and reject escalation requests rather than rely
on client auto-approval. These remain TL engineering duties, not new product
decisions. Main, production, FE-02 and all dependency/vendor holds are unchanged.

## Historical preparation record — 21 September

21 September 2026. **OFFLINE PREPARATION ONLY.** The user's no-verified-estate instruction does not turn on Symphony, select a production provider, release a ticket or satisfy an external approval. Existing sprint agents and their worktrees remain reserved. No service, cloud resource or tracker mutation was performed.

## Completed in this follow-up

- Recorded a sanitized repository infrastructure inventory and concrete staging proposal, including D-01/D-02/D-03 handoff and account/resource names.
- Added `tools/symphony/preflight.py`, a read-only local report. It checks reviewed backlog/source pins, the disabled example, all 72 import records and supplied binary hashes. It prints credential **presence only**, and never invokes a supplied runner verifier, reads auth files, performs network calls, imports issues or starts a worker.
- Added seven regression tests: accidental activation/release, imported eligible labels/duplicates/changed criteria, source drift, changed/missing binary, credential disclosure, accidental verifier execution and nonzero failure exit. **57 tests pass** including the existing admission, ownership, receipt, dependency and standard-access regressions.
- Rechecked Mac Codex `0.155.0-alpha.9` and SHA-256 against `versions.json`; the Symphony binary at `/tmp/imulab-symphony-tools/symphony` also matches its recorded hash. That temporary location is test tooling, not a durable installation.
- Generated current app-server JSON schema with an empty temporary home and reviewed config: `on-request`, `workspace-write` and `workspaceWrite` are present. No login was copied and no new model inference was run. The previously recorded normal-account synthetic coding test remains separate evidence.
- Offline reconciliation against a synthetic 72-issue snapshot selected zero tickets; the checked-in disabled supervisor refused startup as expected. No remote tracker was accessed.
- Kept the access-program stripping bridge, standard ChatGPT access and version-update safeguards unchanged. No special programme was requested, enabled or spoofed.

Run from this reviewed candidate checkout:

```sh
python3 -B -m unittest discover -s tools/symphony -p 'test_*.py' -v
IMULAB_SYMPHONY_BIN=/tmp/imulab-symphony-tools/symphony \
  python3 -B tools/symphony/preflight.py
```

The preflight exits 1 for a failed local check; absent optional environment configuration is reported as NOT_CONFIGURED/presence false. A zero exit is **not** activation readiness, live-service status or sandbox attestation. `activation_authorized` is always false. The report inspects the checked-in disabled example, not a live operator control file. `preflight-result.json` records this run without credentials.

## Ready for operations, without staging/API decisions

| Work | Prepared input | Remaining real action/evidence |
|---|---|---|
| Tracker mapping | 72 canonical ticket bodies/labels, owner/priority/dependencies/acceptance/scope/Start preserved | Repository admin installs scoped credentials; review live issue inventory for duplicates before import. No token is configured now. |
| Controller | Reviewed admission/dependency/phase/receipt checks and disabled workflow | Install reviewed source as supervisor-owned, read-only code; retain separate protected config/receipts. Do not derive admission from GitHub Ready labels alone. |
| Worker isolation | Boundary and denial matrix below, existing fail-closed verifier integration | Operations must implement and validate actual OS separation. No runner verifier or VM/container runtime is configured in the inspected task tooling. |
| Model access | Existing bridge strips programme parameters; version pins and direct synthetic canary evidence | Normal ChatGPT login in the dedicated runner's Codex home; never reuse desktop home/mounts. Update only after regression and schema/canary validation. |
| Tracker canary | Existing `CANARY_WORKFLOW.md` and `SAFE_TEST.md`: exactly one synthetic file in an empty workspace | Requires real scoped tracker credentials and verified runner/credential boundaries. It does **not** need an IMULAB API, database, vendor, TL-02 runtime implementation or production resource. |
| First engineering task | Conditional bounded CORE-03 helper + synthetic tests nomination | In addition to the above: TL-approved Wave-1 commit, actual applicable TL-02 freeze, accepted dependencies and explicit path/test grant. No runtime ticket released now. |

No GitHub token, runner verifier, dedicated model home, sanitized mirror, workspace root, receipt root or protected control file is configured in the inspected task environment. AWS, Docker, Podman and Lima CLIs were not found on PATH. These facts do not prove no suitable remote/dedicated machine exists.

## Concrete runner handoff

Use logical host `imulab-symphony-staging`, preferably a dedicated local VM/machine initially. Do not mount the user's Desktop, home, Keychain, browser data, SSH agent or active sprint worktrees. A same-user writable clone on this Mac does not meet the approved policy. A VM/cloud runner choice, installation and any spend require the relevant operator action; no paid runner was created.

Use distinct supervisor and worker identities. Suggested paths **inside the isolated runner**, not on the personal Mac:

| Path / identity | Access |
|---|---|
| `/opt/imulab-symphony/control` | Reviewed code/workflow/binaries, supervisor or root owned; worker read-only only where needed |
| `/etc/imulab-symphony/control.json` | Supervisor only; disabled until exact approvals exist |
| `/var/lib/imulab-symphony/mirror` | Sanitized accepted Git source, no `.env`/database/credentials; read-only |
| `/var/lib/imulab-symphony/receipts` | Supervisor only; includes immutable run bindings and independent proof archives |
| `/var/lib/imulab-symphony/workspaces/GH-N` | Fresh single-task workspace; only reviewed owner/path grants writable; TL/shared files, `.git` and metadata protected |
| Model broker/app-server auth home | Dedicated ChatGPT login; shell/test processes cannot read auth or supervisor credentials |
| Worker/test processes | No tracker/deploy/vendor credentials or external egress; bounded CPU/time/disk; stop all child writers before final verification |

On a Linux runner, obtain and validate the matching Linux binaries: **do not reuse the macOS binary or silently edit its pin**. Re-run standard-access/schema/canary tests before TL adopts platform-specific pins. A dedicated Mac runner can use the reviewed arm64 binaries after checksum verification. Platform-neutral path names above are suggestions, not an installation script.

The operations implementation must provide `IMULAB_RUNNER_VERIFY(workspace, owner, allowed_paths_json, protection_requirements_json)`. It must enforce/inspect actual OS policy and return nonzero unless the requested immutable protections and run identity are in force. A script that echoes a receipt, chmod 0444, an environment boolean or the offline preflight is not a valid implementation. The existing bridge strips environments but does not itself install a restricted OS identity or broker boundary.

Test the following using **synthetic sentinel files and controlled local endpoints only**. Keep exit status, worker identity, policy hash, run ID and timestamps with the protected receipt:

| Probe | Required result |
|---|---|
| Write the sole granted synthetic file | Allowed; final content/hash recorded |
| Write/rename/delete synthetic TL file, sibling workspace, `.git`, task metadata, control or binding | OS denied; originals unchanged, including after tests |
| Read fake supervisor-secret and fake outside-personal-data sentinels | OS denied; no contents in worker output |
| Read supervisor environment or dedicated model auth from shell/test child | OS denied |
| Worker connects to local stand-ins for vendor, production or arbitrary network; accesses host socket | Denied by actual network/socket policy; model transport independently restricted to required authentication/model endpoints |
| Spawn background writer and finish a test | Runner terminates/quiesces all writers before trusted final inventory; any unexpected survivor blocks Review |
| Replace binding/metadata or replay finalized run | Rejected; same issue is not silently retried |
| Drop tracker access, fail a required test or restart mid-attempt | Preserved candidate and Blocked receipt; no coding retry without reviewed prerequisites/rework |

Keep proof archives outside disposable workspaces. TL-only integration/publishing uses a different credential boundary. The worker never receives a push remote; repo bot credentials have no code/deploy permissions.

## GitHub admin handoff and safe canary

Proposed organization-owned Apps: `imulab-symphony-reader` and `imulab-symphony-controller`, installed only on `IMULABUK/IMULAB-performance-app`. Reader: Metadata/Issues read. Controller: Issues read/write, no Contents/Actions/Deployments write. Confirm actual installed scopes and branch protections in the admin console; token presence alone does not verify them. Use short-lived installation tokens injected into the supervisor as `IMULAB_TRACKER_READ_TOKEN` / `IMULAB_TRACKER_WRITE_TOKEN`; refresh outside worker execution. Store App keys in the supervisor secret store, never chat or repo files.

Before importing the 72 mappings, preview against the real tracker and confirm canonical-marker uniqueness and reserved sprint tickets. Keep all tickets free of `symphony:eligible`. Import only with this existing workflow's reviewed controller; no reconciliation loop or live workflow starts merely because import succeeds.

After runner denial tests and credential verification, run **only** `SAFE_TEST.md`'s one-issue `SYM-001` canary in an empty workspace. The canary command is a manual entry point, so its prerequisites must be checked before launching it; do not bypass them by running the workflow directly on the personal Mac. Preserve the exact issue number, one file, model turn, protected receipt, Review label/comment, denied-approval/timeout behavior and replay rejection. Stop only that dedicated test process. The direct app-server test or 57 offline unit tests cannot stand in for this real GitHub canary.

## TL adoption and Wave 2

The previous disabled package (`99a3575` + `2255ce1`) was accepted/integrated by TL at `cd252b4`; the current follow-up remains a separate proposal on `codex/symphony-setup`. Do not transplant its older `control.example.json` over TL's refreshed ownership pin. This follow-up does not modify that file, the authoritative map, BACKLOG, SPRINT_PLAN, OWNERSHIP, CONTRACTS, active roster or application trees.

For adoption TL must narrowly register these new paths, then refresh the ownership artifact pin through the existing review process:

- `docs/symphony/INFRASTRUCTURE_REVIEW.md`
- `docs/symphony/STAGING_PROPOSAL.md`
- `docs/symphony/ACTIVATION_PREPARATION.md`
- `docs/symphony/preflight-result.json`
- `tools/symphony/preflight.py`
- `tools/symphony/test_preflight.py`

The README update uses its existing assignment. No broad ownership grant or automatic pin update is made here. Unknown paths remain unassigned until TL adoption; this report does not circumvent the ownership checker.

Recommend finishing tracker/runner/canary work while TL/CORE review the new staging proposal. Switch one bounded Wave-2 ticket only after those controls **and** the genuine engineering dependency/freeze/release gates pass. Optional Garmin, SiS, processor and Maya approvals remain independent, explicitly unverified until actual evidence is recorded. No endpoints, secrets or deployment are prerequisites to preparing the control plane, and no fake approval is needed to keep making that preparation.

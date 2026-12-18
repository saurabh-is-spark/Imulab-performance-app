# Validation record — 18 September 2026

Passed locally:

- Inspected SPRINT_PLAN.md, BACKLOG.md, OWNERSHIP.md and live sprint STATUS, AGENT_ROSTER, OWNERSHIP_ENFORCEMENT, vendor register and ownership checker. Preserved FE-02 hold, current ticket reservations, unfrozen TL-02 and unresolved external gates.
- Exported exactly 72 unique canonical tickets: 37 Pilot, 17 Conditional, 18 Full. Original metadata/acceptance text preserved; unknown IDs and graph cycles fail export.
- Eleven unittest cases passed, covering dependency status/acceptance, external approval, scope/activation/canary gates, user holds/sprint reservation, persistent receipt gating, ambiguous IDs/status and standard-access request sanitization.
- Mac: arm64, macOS 15.7.3. Python 3, Node and Git available. Codex `0.155.0-alpha.9` supports `app-server` and schema generation; normal ChatGPT login is available. `mise`, Elixir, Mix and GitHub CLI were absent on PATH. No installation of those tools is needed for the verified official self-contained Symphony ARM64 executable.
- Downloaded official Symphony nightly matching source `be10a1b79df723d6d7612b5651c8522704dafb2e`; verified SHA-256 recorded in versions.json. Used an isolated `/tmp` Burrito installation.
- Generated local app-server schemas and verified explicit `on-request`, thread `workspace-write` and turn `workspaceWrite` policy. Avoided the reference's incompatible default `reject` object and auto-approval behavior of its example `never` policy.
- Standard-access read-only app-server probe completed and returned IMULAB_STANDARD_OK with normal advertised account default `gpt-6-astra`. The personal `gpt-5.3-codex` default was rejected; it was not changed globally.
- Final standard-access bridge passed a real synthetic coding canary: only CANARY.md was created with expected exact contents. No programme fields were present in client requests. This was a direct app-server test, not GitHub tracker orchestration.
- The pinned Symphony executable parsed and started an empty-memory-tracker copy of the workflow, reported 0/1 agents and no retries, and was stopped after six seconds. Root workflow GitHub configuration was inspected against the pinned adapter; no live tracker token was available.

Not performed / required before live rollout:

- No remote issue import, GitHub-backed canary, branch-protection change, runner OS policy installation, privilege/network denial test or production activation.
- The trusted runner verifier remains an explicit deployment integration point. No claim that the personal Mac currently enforces per-ticket ownership/read isolation.
- No runtime application tests or changes were made; each future coding dispatch must run its approved tests. Existing sprint baseline failures are neither fixed nor waived by these orchestration tests.
- No source-code build of Symphony or complete upstream test suite (Elixir/Mix unavailable); used the checksum-verified official executable for the bounded boot test.
- No original failing access-program request was captured; the exact original injecting caller is unproven. The new bridge removes all selectors and fresh live inference passed.
- Live sprint remains active in its original checkout. No current agents were interrupted, replaced, sent instructions, or reassigned. No merge, deployment, real athlete data access or commercial action was performed.

The temporary isolated login copy used for the probes is removed after verification. Future execution requires a dedicated Codex home authenticated normally, not a copy of the desktop's plugins/configuration.

## TL review corrections — 20 September 2026

Resumed the existing partial edits from the usage-limited attempt; no work was reset or duplicated. Corrections are confined to the Symphony branch.

- **50 tests passed** with `python3 -B -m unittest discover -s tools/symphony -p 'test_*.py' -v`. The added tests use disposable synthetic repositories and local processes; no GitHub, model, production or vendor requests.
- Final-state tests cover test-created/modified/deleted files, ignored files, ownership/grant violations, missing application test groups, symlinks, metadata modification and final proof modification/deletion. Successful proof hashes match the files after tests, including deletion tombstones.
- Actual Git tests cover missing commits, ancestor requirements for accepted predecessors and TL-02 freeze, stale HEAD, wrong branch, unexpected remotes, dirty/untracked checkout and unreviewed ignored inputs.
- Source tests cover manifest tampering with an unchanged source checksum, source changes since export, ownership hash changes, missing pins, and fresh hook rejection before any tracker read.
- Phase tests preserve historical Start while requiring explicit fixtures/implementation dispatch. Implementation requires accepted full dependencies and a real freeze; fixture acceptance cannot satisfy a parent dependency. The bounded fixture result cannot complete its parent.
- Receipt tests cover a worker changing the ticket ID in SYMPHONY_TASK.json, a swapped run ID/workspace, mutation during tests, replay rejection, and a mocked before/after lifecycle that repeatedly rechecks the same supervisor binding. OS enforcement is mocked, not claimed.
- Python syntax, JSON and all trusted source hashes pass. The 72-ticket manifest and import payload remain unchanged from 99a3575. Offline reconciliation with the disabled control config selects no ticket.
- `git diff --check` passes. No runtime application files, current sprint documents, existing agents, integration branch, main, remote issues or runner configuration were changed by these corrections.

Integration reference `cffbb76` remains TL-02 `1.0.0-rc.1 NOT FROZEN`. The control example has no approved freeze commit, no dispatch grants and `enabled:false`. Bounded CORE-03 validation-helper work is only a future candidate after the real freeze and rollout gates, never a full CORE-03 completion claim.

Still unproven: separate protected supervisor/worker identities; actual per-path/metadata/Git write denials and outside-data read denials; process quiescence during verification; credential separation and network restrictions; repository-scoped tracker credentials; real GitHub-backed canary; TL acceptance and integration. Advisory chmod and repeated hashes do not establish OS isolation. `IMULAB_RUNNER_VERIFY` remains a required, unimplemented deployment integration point and now receives the fourth protection/quiescence argument documented in README. No service or live dispatch was activated.

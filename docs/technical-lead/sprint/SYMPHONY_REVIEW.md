# Symphony review — 99a3575

Current disposition, 21 September: **ACCEPTED as disabled preparation; activation NOT APPROVED**. Source `99a3575` and correction `2255ce1` are integrated at `cd252b4`. TL reviewed the four corrections below and reran all 50 tests successfully on integration. The original review is retained below as history. TL remains sole integration/Done authority. No live dispatch, main merge or production deployment is authorized.

TL assigned exactly 23 new orchestration paths under SYMPHONY_OWNERSHIP_ASSIGNMENT.md, preserving all 186 original assignments and all seven baseline hashes. The disabled control example's ownership pin is refreshed for that explicit extension; no real control configuration or approval was created. All 72 original nine-field backlog records and parsed dependencies match. Offline reconciliation selects zero tickets. Evidence: `evidence/qa02c-symphony-integration/summary.json`.

The four findings are closed for local code acceptance: final filesystem/proof scan; real prerequisite ancestry and checkout/source validation; protected execution phase with bounded parent scope; supervisor-selected run identity and repeated validation. Runner enforcement remains an external prerequisite: mocked denial tests and advisory read-only metadata do not prove actual isolation, process quiescence, credential separation or egress controls. No GitHub-backed canary was run here. CORE-03 remains only a conditional future canary candidate after all previously recorded gates.

## Governance verification

Independent comparison against the accepted BACKLOG.md found all 72 ticket IDs and all nine fields unchanged: title, owner, description, verbatim dependencies, acceptance, priority, scope and historical Start. Parsed dependencies also match. Scope counts remain 37 Pilot, 17 Conditional, 18 Full. The source hash is valid. Eleven supplied orchestration regressions pass in an isolated temporary extraction; this is not runner isolation or GitHub canary proof.

WORKFLOW.md reserves integration and Done to TL, prohibits agent merge/push/deploy/vendor actions, and requires exact owner/path grants plus review proof. `control.py` rejects TL-owned automated tickets. `control.example.json` defaults to disabled with no released tickets, approvals or grants. Existing sprint reservations and FE-02's user hold are preserved. Approval records describing an unavailable vendor cannot satisfy a verified external prerequisite.

The dependency graph agrees with current sprint governance: CORE-03/04 require TL-02; CORE-05 requires CORE-04/TL-02; CORE-06 requires CORE-05/TL-02; TL-owned CORE-07 requires CORE-05/02; FE-02 still waits for CORE-07 and its explicit TL release. TL-02 is now frozen 1.0.0 at 8b85aeac9c4516fd1c5d944c69f2667056fc67fb; this alone does not authorize a dispatcher. No dispatcher may turn a candidate, synthetic proof or successful process exit into dependency acceptance.

## Required corrections assigned to Symphony setup

Line references below refer to the reviewed commit, not a moving branch.

1. **P1 — final candidate verification:** `tools/symphony/verify.py:11` scans paths before tests at line 36, without a final scan. A reproduced synthetic test creates a file but returns Review with `changed_paths: []` and no hash for it. Rescan/revalidate final changed and untracked files, modes, paths and proof after all tests. Include every final candidate file or reject test mutations. Regression coverage must include created, modified and deleted files.
2. **P1 — accepted dependency and checkout binding:** `control.py:91` only shape-checks acceptance/base SHAs; `hooks.py:55` checks a worker-local base marker. Resolve actual commits in the sanitized mirror and require every accepted prerequisite/freeze commit to be an ancestor of the approved base. Check actual HEAD, expected branch, clean first-run checkout and absence of unexpected remotes. Revalidate source/manifest hashes on fresh hook admission, not only the controller CLI.
3. **P2 — execution phase versus historical Start:** `WORKFLOW.md:58` makes Start=Fixtures permanent, conflicting with CORE-03's post-freeze implementation. Preserve original Start and add an explicit supervisor-approved execution phase. Implementation requires all gates; fixture-only completion never finishes the parent. Use a bounded scope on a canonical ticket, or explicitly support reviewed child IDs before promising child admission; the current 72-ID lookup rejects arbitrary children.
4. **P2 — trusted run identity:** `hooks.py:33` chooses the post-run receipt using mutable worker `SYMPHONY_TASK.json`, which `verify.py:13` exempts. Select the receipt through supervisor-owned run/issue/workspace/base identity and verify that binding at completion. Worker metadata is informational and must be protected from mutation by the runner.

These corrections were supplied by the existing Symphony setup task at 2255ce1 and accepted as described above. They do not reassign application ownership, permit application runtime edits or enable dispatch.

## Activation and one-ticket canary gate

The user/platform owner must provide repository-scoped GitHub credentials through the runner's secret mechanism. Operations must provide an isolated runner with a sanitized source mirror, protected control/receipt files and actual denial evidence for filesystem, secrets and egress. The existing normal-account app-server coding canary is useful bridge evidence, but is not the required GitHub-backed safe canary.

Activation order: resolve the four findings; verify repository credentials and enforced runner isolation; pass the GitHub-backed safe canary; obtain TL acceptance of exact Wave-1 integration and an actual immutable TL-02 freeze; then TL may release **one bounded CORE-03 canary**. No current release is issued. Limit it to a request-validation helper and synthetic tests in CORE-owned paths, with reviewed test commands and accepted dependency ancestry. No router, shared contract/provider, identity/session, database, vendor or deployment changes. Completion is partial CORE-03 evidence, not parent-ticket acceptance.

After that application canary passes independent checks and TL integrates/accepts it, TL may approve Symphony as the Wave-2 dispatch/control plane with explicit per-ticket grants and unchanged dependencies. General live dispatch stays disabled until that decision. CORE-04/05/06 and TL CORE-07 remain the critical path; automation does not change their order. Symphony must never merge integration/main or deploy production autonomously.

## Follow-up acceptance — 21 September 2026

Candidate 650ec023f258794cdafd1499bcefeddfdd172cbd is accepted and merged at 66dfebf00cc0a38380d90f772914f91b4a9e9235. All seven changed paths pass ownership after six exact new TL assignments (29 Symphony paths total). The user authorized no-verified-estate inspection, staging proposal and independent offline preparation, with paid resources/deployment requiring approval. TL/CORE subsequently selected the design in TL-02_PLATFORM_BINDING.md; the proposal contains no existing-account claim.

TL independently ran 57 tests on candidate and integration; all pass. Offline preflight verifies 72 mappings and disabled controls, reports missing runner/profile/credentials and never authorizes activation. No supplied verifier execution, credential output, GitHub mutation or live dispatch occurred. Actual isolation and GitHub safe canary remain external gates. CORE-03 is the single nominated bounded engineering canary; it remains undispatched, while CORE-04 proceeds through the existing specialist task. Earlier acceptance statistics above are historical. No control-plane activation approval is granted.

# Operation 2 approval record, 4 November 2026

## What was approved

On 4 November 2026 the user approved, in chat ("Yes, approve", after the proposal's listed changes were restated), the single run of Operation 2 as described in `PROFILE_OPERATION2_PROPOSAL_20261031.md` ("What the user is asked to approve"): the temporary hook enablement and 15 minute runtime login, and the permanent synthetic rows (one profile per athlete at revision 1 with history, one retained session per athlete with its logout record, audit, cleanup and operation rows, each fence 3 to 4). Approver label for the bundle: `IMULAB Test` (the label the user chose for the Alderley order the same day; TL will use it unless the user names another).

## What this does not approve

The phone window, any retry after a failure (a retry needs a fresh approval with a baseline that states what the inventory then shows), provider recovery (its own approval), any other SQL, any Auth or role change beyond the proposal, real data, or any further spending beyond the IPv4 add-on already enabled.

## Sequence on the day

Conditions 1, 2 and 4 are met (`PROFILE_OPERATION2_READINESS_20261104.md`). The remaining steps run in this order, all within one 15 minute approval window:

1. The user runs the read-only `inventory.sql` in the dashboard SQL editor and pastes the receipt into chat. TL saves it outside the repository, takes its SHA-256 as `--evidence-sha256` and its `observed_at` as `--observed-at-ms`, and checks it shows A and B at fence 3, no sessions, no provider sessions, profile revision 0, both roles with login false. The receipt is retained as evidence without secrets.
2. The user enables the session hook in the dashboard (Authentication, Hooks, "Customize Access Token (JWT) Claims", pointing at `imulab_staging_session_claims.custom_access_token_hook`) and confirms in chat. The inventory's `hook_body_sha256` must equal the pinned value.
3. TL issues the bundle from the clean worktree `op2-source` with `issue-approval.mjs` (expected package and pins digests from the accepted record). The bundle is written under the user's home directory, not the repository. It expires 15 minutes after issue.
4. The user, in a fresh Terminal tab at `op2-source/imulab-backend`, runs the launch line TL gives (clean environment, core dumps off, `operator.mjs --approval-bundle <path> --approval-sha256 <hex>`) and enters the owner password and both athlete passwords in the hidden prompts.
5. The user disables the hook, runs `inventory.sql` again and pastes it. TL records the report and both inventories; independent QA reviews before TL accepts anything.

If the run reports anything other than `OBSERVED_PENDING_OPERATOR`, stop, do not rerun, and follow the "If it fails" table in the package `HANDOFF.md`.

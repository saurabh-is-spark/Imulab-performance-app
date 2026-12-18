# Integration ownership protocol

Effective at sprint activation. The accepted `../OWNERSHIP.md` remains the authority for all 186 audited files; `../SPRINT_PLAN.md` defines proposed modules. `ownership.json` is a machine-readable derivative, not a replacement ownership decision.

- Only TL integrates `codex/sprint-integration`. No force push, shared-checkout competition, direct domain edits to shared files, or unregistered migration.
- Each domain dispatch records ticket, owner, branch/worktree, starting integration commit, allowed existing files/proposed modules, dependencies and required acceptance evidence. No domain implementation is dispatched in this activation.
- A new path must match the accepted proposed ownership or receive a narrow recorded assignment. Unknown files fail the ownership check. New layouts, shared contracts/types/providers/config and the migration index stay with TL.
- A schema/migration, role/capability, runtime feature flag, checkout/callback policy or public contract change needs TL review even where its primary editor is a domain owner.
- Proposed domain code changes must remain on that owner's branch. Shared changes are a separate TL patch, with the originating ticket and interface rationale recorded.

Before reviewing any candidate, run:

```sh
node docs/technical-lead/sprint/check-ownership.mjs --owner CORE --base <integration-commit> --head <candidate-commit>
```

The command also includes tracked working-tree changes and untracked files unless `--committed-only` is supplied. It checks both paths of a rename as deletion/addition. Run it from a clean candidate checkout for a PR check. A denied or unclassified path blocks integration. TL cannot use its owner value to bypass domain ownership. Files requiring TL review are reported explicitly; the script cannot prove a human review occurred.

TL may use `--worktree /absolute/path/to/specialist/worktree` to inspect a candidate without changing its files or branch. The checker uses the integration checkout's accepted map and verifies the candidate belongs to the same Git repository. Untracked dependency symlinks are reported as unassigned and must not be committed. Byte-identical copies of accepted baseline evidence remain TL-owned; synchronize the documentation baseline or exclude those copies from a domain's changes before integration.

For this activation only, new `docs/technical-lead/**` coordination/baseline artifacts are assigned to TL. Existing audit documents were described as TL/QA-owned in the baseline; TL is the single editor during activation. Later QA edits require a scoped assignment rather than two simultaneous editors. The derivative map locks all 186 original assignments and enumerates new prefixes from the accepted plan. Domain migration files must be assigned individually; an unknown migration fails closed.

Review record must include changed-file check output, ticket acceptance evidence, unresolved baseline failures, shared-file/migration decision where applicable, and the exact integration base/head. This local check is active; remote branch protection and CI enforcement are not claimed and require repository-admin configuration in the QA release workstream.

CORE-05 clarification, 23 September: the authoritative migration registration index is TL-owned `MIGRATION_REGISTER.md`. CORE-owned `src/persistence/migrate.mjs` may mirror only the exact registered sequence under the narrow authorization recorded there, including the explicit controlled through-version test selector. CORE cannot independently register/reorder migrations or relax ledger/checksum/provider gates. This changes no original ownership assignment or shared-file editor.

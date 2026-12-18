# Four activation corrections for TL review

20 September 2026. Review base: `99a3575`. Changes remain on `codex/symphony-setup` only; this document does not authorize activation.

| Finding | Correction | Regression evidence |
|---|---|---|
| Verification occurred only before tests | Full filesystem inventory before and after tests, including ignored/untracked files and deletions; final owner/path/phase/test-group checks; final proof and file hashes; repeated identity and stability check before Review | FinalFiles tests exercise forbidden new/modified/deleted files, allowed output/tombstone hashes, late missing test groups, symlinks and changed/deleted proof |
| Prerequisites were metadata only; actual workspace not validated | Fresh source/manifest/pin comparison; resolve accepted Wave-1/predecessor/freeze SHAs in the sanitized mirror; require ancestry in dispatch.base; check actual clean clone HEAD, branch, remotes and ignored inputs | CheckoutAndHistory and SourcePins use actual synthetic Git objects and changed source files |
| Historical Start conflated with execution permission | Separate protected phase, bounded scope and completion target on canonical parent; explicit fixture prerequisite subsets; implementation requires all parent prerequisites and real TL-02 freeze; Review always leaves parent_complete false | Phases plus fixture-path and bounded-review tests |
| After-run selected receipt through worker metadata | Supervisor binding keyed by verified GH workspace, with run/issue/canonical-ticket/workspace/base/scope/source identity; receipt digest binding; protected metadata copies; repeated checks before and after tests; finalized run replay rejected | RunIdentity tests include foreign ticket substitution, swapped receipt/workspace, metadata mutation and a mocked full before/after lifecycle |

The internal Verifying receipt state keeps a valid test run In Progress during controller polling. It never means Done; restart converts stale Running/Verifying to Blocked. A finalized receipt and binding must be archived by TL before an explicitly approved fresh attempt.

Validation: 50 local unit/regression tests pass; Python/JSON parsing, source pins and `git diff --check` pass; disabled offline reconciliation selects zero of 72 tickets. No new app-server inference, external requests, application tests or application changes were needed for these control corrections.

**No activation:** `cffbb76` still records TL-02 1.0.0-rc.1 NOT FROZEN. Actual runner isolation/credential boundaries/quiescence, repository credentials, real GitHub canary and TL acceptance remain unproven prerequisites. The conditional future canary engineering scope is CORE-03 request-validation helper plus synthetic tests after freeze, excluding router/shared identity/store/vendor changes and excluding full-parent completion. No ticket is released here.

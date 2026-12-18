# QA: integrated terminal-reader correction

11 October 2026. **ACCEPTED for integration: `a50a829aa2d2ab1734084421fb0e76dd6650082e`. No concrete blocker in this correction.** This closes the owner-password validation conflict against exact merged baseline `68faeb231fd5a50aaa352e4fe3234ea3f44cf531`; it does not retroactively accept that uncorrected reader or authorize execution. Original helper acceptance `7fb9b76` remains scoped to `337b86b`.

## Exact merged-reader assessment

Independent byte comparison proves the corrected reader is the complete integrated baseline with exactly one substitution at `imulab-backend/test/core/platform-e1/terminal-input.mjs:62`: add `!ownerOnly &&` before the existing E1 format-validation condition. Owner entry therefore no longer requires a publishable-key prefix or E1 password length. It retains nonempty bounded UTF-8 input, hidden entry, cancellation and the existing8192-byte buffer limit. E1 still uses its exact integrated validators, guidance, same-field correction, following-pasted-field discard and unchanged return shape. Field120000ms and total420000ms deadlines, signal/error handling and terminal restoration/clearing are byte-unchanged.

**Required final integrated reader SHA-256:** `37ef15b278b47f8172dd49ce8097a458a718919bd658ada0e053f752d7ebd1aa`. This matches both the candidate and current CORE file, not the original helper reader. The uncorrected integrated reader SHA-256 is `04609cccd1e3dfaca4c4d9e6228a88f02b9191b8fd300a9055e288eb69de14b5`.

At inspection, integration HEAD was still `68faeb2` and its reader still had the uncorrected hash. **TL must merge this correction and verify the required hash before preparing an executable source-pinned approval.** Preserve integration's `operator-policy.mjs` and `probe.mjs`; the older CORE branch policy lacks the integrated validator exports and is not the execution target. The fixture dependencies match current integration: policy SHA-256 `2a5942563238e4790a053940ebe1083b4275e5aee8165200eb48b95ec02e6069`, probe `fab74b03e8639e0fd72992e1655fbba7301ce8bc9096105a1f899ffe0e73f913`.

## Focused evidence and scope

All four correction files match immutable Git/current CORE. The ten original helper files outside the reader match the integrated baseline; nine remain unchanged by this correction. `binding.test.mjs` only removes the moved PTY block, without changing its other checks. The new dedicated test uses actual corrected reader bytes and exact integrated policy/probe blobs, not mocked validators or database/helper fixtures.

Reused CORE's **6 passing targeted checks, zero failures/skips, 675.831166 ms**: exact source equality; reproduction of merged owner rejection; normal/long owner acceptance and cancellation/oversize containment; realistic E1 hidden return/cancellation; invalid-format correction/pasted-field discard; and original key/password deadline equality under virtual time with real PTYs. This is owner execution evidence, not a QA rerun or six managed/private-input attempts. The test SHA-256 is `58b2082090b4327a8ad8405c5f3f685b682c70c6e41606085beee83c284b979d`; correction handoff SHA-256 is `951b4cb729a827f86a8880bb671f8c73af73a1a691f0c92d2d5e875b9958476d`.

No distinct concrete risk justified more execution. QA ran zero tests, database/provider/browser calls or private-input operations, created no agents/resources and changed only this report. Helper/managed-installation evidence is reused unchanged. Integration hash confirmation, fresh approval/source manifest and the previously stated managed routing/cleanup/logging limitations remain gates. No managed execution, whole CORE-05/QA-02 or phone acceptance follows.

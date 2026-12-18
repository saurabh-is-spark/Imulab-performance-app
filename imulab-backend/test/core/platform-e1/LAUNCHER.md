# Executable local E1 launcher

This completes the local launcher for the accepted operator `c52215a`
(integrated by TL as `00b2675`). It does not execute managed verification,
provision identities, release a no-email receipt or accept CORE-05.

## Host and exact commands

Use a new, dedicated local terminal on this reviewed macOS/POSIX host. A trusted
`/bin/sh`, `/usr/bin/env`, `/usr/bin/shasum`, `/usr/bin/git` and the explicitly
reviewed Node executable are required; production code has no new package
dependency. The focused PTY tests additionally use `/usr/bin/python3` standard
library only. If these host paths are unavailable, stop instead of substituting
an unreviewed executable. The bootstrap verifies Node's digest **before** Node
starts, clears the inherited environment, sets umask 077, and irreversibly lowers
both inherited soft and hard core-dump limits to zero. The launcher independently
checks those inherited kernel limits before reading input.

For this host, the reviewed Node is `/usr/local/bin/node`, v24.13.0, SHA-256
`aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287`.
Use the exact independently reviewed digest, not an automatically approved new
digest after an executable change. From any directory, the following performs
only a local startup check, no input or network:

```sh
/bin/sh /Users/christymarshall/.codex/worktrees/99f4/IMULAB_app/imulab-backend/test/core/platform-e1/launch.sh /usr/local/bin/node aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287 --check-host
```

Replace `--check-host` with `--manifest` to obtain the actual source/runtime
manifest **after committing/integrating all launcher files**. TL must approve
that exact commit and manifest; an earlier operator-only approval cannot be
reused. The launcher files are now included in `source.files`.

**Managed release is on hold:** the replacement identities below were supplied
by TL from the verified inventory at `2026-10-10T08:30:51.8262+00:00`. This binding
update remains test-tool work only. TL must review and approve the fresh exact
source and current receipts before any managed execution; no runtime acceptance
or CORE-05 acceptance follows.

After TL releases the replacement bindings, actual receipts and exact source
approval, open a **new dedicated terminal window** with no work to preserve.
Run the following complete command first, using TL's non-secret bundle, digest
and report paths. Do not paste credentials together with the command:

```sh
exec /bin/sh -c 'exec /bin/sh /Users/christymarshall/.codex/worktrees/99f4/IMULAB_app/imulab-backend/test/core/platform-e1/launch.sh /usr/local/bin/node aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287 --approval-bundle /ABSOLUTE/REVIEWED-BUNDLE.json --approval-sha256 APPROVED_64_HEX_DIGEST > /ABSOLUTE/NEW-REDACTED-REPORT.json'
```

The outer `exec` replaces the interactive shell before the noninteractive inner
shell attempts report redirection/startup. Completion, cancellation, timeout or
startup failure therefore ends the dedicated session; it does not return to a
shell that could execute late entries. Do not remove `exec`, add a fallback
shell, or reuse a working terminal. An inactive “process completed” window is
not an input prompt. Type only while the matching numbered `(hidden):` prompt
is visible. At `STOPPED`, “Private entry complete”, or `PRIVATE ENTRY CLOSED`, stop typing/pasting;
close the terminal when finished and follow TL's handoff. Never enter a login
or password at a shell prompt and never rerun the consumed command.
`PRIVATE ENTRY CLOSED` is a neutral input-state notice, not a successful test
result or CORE-05 acceptance. Only input timeout/cancellation displays `STOPPED`.

Each field is format-checked before "received" is displayed. If its format is
invalid, the same hidden prompt names that field and allows a correction within
the original deadline. Re-enter only that field. The rejected entry and any
following text in that pasted chunk are discarded. No value is displayed,
trimmed or normalised. The key format and 12-1024-character password limits are
unchanged, and final full binding validation still runs before dispatch. Format
acceptance does not verify a key or password with Supabase. Corrections do not
extend the 120-second field or 420-second total deadline or release a new run.

For integration elsewhere, use the absolute launcher path in that checkout and
regenerate/review its manifest. Do not run unreviewed Node flags or start the
JavaScript launcher directly. Both terminal stdin and terminal stderr are
required; stdout may be redirected to a **new** redacted report artifact. No
secret is an argument, environment variable, file or stdout message. Do not
redirect stdin from a file/pipe, run under session recording/keylogging, paste
credentials into chat, or use an untrusted terminal/runtime/checkout. Clearing
the environment cannot repair an already-compromised parent OS or binary.

## Approval bundle and private credential delivery

The bundle is a bounded, owned, non-symlink, singly-linked regular file (at most
65,536 bytes, not writable by group/others). It contains exactly:

- `approval`: the exact reviewed approval JSON **string** from `OPERATOR.md`.
- `receipts`: exactly the three JSON strings `preflight`, `noEmail`, and
  `inventoryBefore`, with the same schemas and exact-byte digest binding.

It must contain **no credentials**. The externally supplied approval digest
pins its approval string; the launcher never approves an input's own digest.
All receipt/source checks and the exact fixed identity-digest comparison run
before credential prompts or approval consumption. Invalid/missing receipts or
mismatched identities block without private input, ledger consumption or network.

The current **test-only, not released** fixed nonsecret bindings are:

| Alias | Email | Subject UUID |
| --- | --- | --- |
| A | `e1-athlete-a-20261010-v2@imulab.invalid` | `d9cba130-64e3-4a90-87c1-70a362e0b3d6` |
| B | `e1-athlete-b-20261010-v2@imulab.invalid` | `df80f9df-efc7-4500-99af-b558ce200f65` |

These are source-bound metadata, **not fields to type**. The launcher checks
both exact `identityDigest` values against reviewed approval before entry, then
constructs the unchanged operator credential envelope with these identities.
Unknown replacement IDs must not be guessed or supplied through hidden prompts.

Once the approval is durably claimed, exactly three hidden prompts collect:

1. The existing public publishable key, not an admin/service key.
2. Account A's password.
3. Account B's password.

No login/email/UUID entry is required. Enter one value per prompt and press Return. Ctrl-C, Ctrl-D or
Escape cancels. Typing/pasting is invisible: no entered value or length is
displayed. Each numbered step shows a static `Step N/3 received.` acknowledgement
after Return. Each field allows 120 seconds, with an overall maximum of 420
seconds for the whole input phase, and retains the 8,192-byte cap. Progress never
extends the overall deadline. On timeout/cancellation, stderr identifies the
static step that stopped, confirms no test has started, and says not to rerun
the old command. The one-use claim stays consumed; obtain a fresh approved run.
The final receipt/approval freshness checks still apply after entry.
Backspace handles UTF-8 characters. Echo is disabled and restored on completion,
cancellation and handled termination. SIGKILL cannot run a restoration handler;
if necessary, restore the terminal with `stty sane` before further use.

The approved identity digests and all preflight/expiry checks are revalidated
after input. The launcher starts the fixed reviewed operator with a clean
environment and a new anonymous pipe/Unix socket at descriptor 3, writes the
bounded envelope, then closes it. Secret input never goes through child stdin,
shell interpolation, environment variables or a repository file. Only that child
inherits the private descriptor. The operator explicitly masks that descriptor
in every source-check Git subprocess; Node does not do this automatically for
inherited descriptors. Stderr from the child is discarded; bounded
redacted JSON is checked before being emitted. Buffers are cleared after use;
JavaScript string zeroization and OS-memory erasure are not promised.

## One-use ledger and uncertain outcomes

The launcher always uses `~/.imulab-e1-approval-ledger`, resolved from the current
OS account in the clean environment. There is no command-line/environment ledger
override. Its parent must be owned and not group/world writable; the ledger must
be a real owned 0700 directory, not a symlink. Claims are exclusive 0600 files
keyed by both approval digest and run UUID, with file and directory fsync.
Concurrent processes cannot both claim the same approval. The ledger contains
only source/approval/report digests, run UUID, timestamps and fixed status codes.

A claim is consumed **before prompting**, and remains consumed on cancellation,
invalid credentials, timeout, process failure or uncertain mutation. Partial
claims are never rolled back. Do not delete, replace, copy away or reset the
ledger to retry; obtain a new reviewed run/approval after appropriate independent
reconciliation. This is same-account durable replay protection, not tamper-proof
storage against the account owner/root or a global multi-host ledger. Execute
on only this designated host/account, with TL's execution ledger as the
cross-host authority.

The outcome sidecar records the exact emitted report SHA-256 and exit code, or
null on uncertainty. It is **not** a provider cleanup receipt. A child execution
deadline, lost output or abnormal exit means reconciliation, never a clean
zero-call claim. No automatic retries, extra cleanup privileges, new credentials
or provider actions are added. Keep all claims/outcomes and the redacted report.

## Remaining external inputs — do not invent them

TL handles recovery/replacement of fixture passwords that may have been entered
at a shell prompt. Do not look up credentials or inspect history. TL has supplied
the replacement identity records above. A separately authorised operator must
provide the matching private passwords and the existing public publishable key;
privileged provisioner credentials must never enter this launcher or probe.
The launcher deliberately does not discover secrets or provision/reset accounts.

No approval is issued by this correction. A bare HTTP 403 is not proof of a
denied email delivery. TL must supply the actual reviewed no-email canary,
fresh preflight and dedicated zero-session pre-inventory receipts and approve
the exact launcher manifest before the executable managed command can proceed.
After execution, the separate privileged operator must inventory/reconcile
actual residual resources and bind that receipt to the report/run. Neither the
local ledger nor API logout acknowledgment proves zero residual sessions.

Focused offline validation:

```sh
node --test imulab-backend/test/core/platform-e1/launcher.test.mjs imulab-backend/test/core/platform-e1/operator.test.mjs
```

Tests use only synthetic credentials, temporary ledgers, local pseudo-terminals,
isolated shells with no personal history, and in-memory or pre-network-rejected
operator calls. A harmless late sentinel demonstrates that the dedicated `exec`
session cannot execute further input; a no-`exec` negative control demonstrates
the opposite risk. Neither test reads credentials or personal history. They are not managed
evidence and do not resolve immutable session-start or transaction-current
provider authority. Frozen semantics and the three existing probe modes remain
unchanged; the following test-only mode extends the source-pinned probe.

## Session-anchor mode: same launcher, separate release

The `session-anchor` extension changes the operator/probe manifest, not this
launcher's hidden-input or ledger mechanism. Use only a newly reviewed manifest
and one-use approval for the final executable commit; old approvals cannot be
reused. No managed release or hook configuration approval is granted here.

The existing non-secret approval/receipt bundle gains `sessionAnchorHook` only
for this mode. Its fresh post-activation exact-body/source/ACL/enabled evidence
and schema are described in `OPERATOR.md`; it is not another credential prompt.
The fixed v2 identities, exactly three hidden inputs, anonymous descriptor,
scrubbed startup and durable one-use ledger are unchanged.

The probe performs A1/A2/B1 login, A1 refresh and current checks, then one fixed
45-second inventory window before ordinary cleanup. The normal schedule uses
16 requests, or 17 with the existing bounded JWKS refresh. The child still has
a 120-second deadline, the transport still allows at most 32 requests, and
there is no selected logout repeat, new callback, polling or pause prompt.

TL runs the already-approved read-only inventory independently during that
window and compares its observation time, separate lowercase-UUID SHA-256
digests and original milliseconds with the final report. Distinct A1/A2 sessions
may share milliseconds; use the session digest to distinguish them. This does
not replace the separate post-run cleanup inventory. The report remains
`OBSERVED_NOT_ACCEPTED`, with `sourceAuthoritative: false` and CORE-05 unaccepted.

Cancellation, a deadline or an uncertain child outcome retains the consumed
ledger claim and requires independent reconciliation; never rerun the old
command. Cooperative operator signal handling can attempt cleanup, but cannot
promise cleanup after the launcher's hard kill or other process loss.

Changed-behavior offline validation only:

```sh
node --test imulab-backend/test/core/platform-e1/session-anchor-candidate/session-anchor.test.mjs
```

These synthetic tests include an in-memory managed-mode branch with virtual
timers and mocked HTTPS, not real managed calls. See
`session-anchor-candidate/HANDOFF.md` and `results.json` in that directory.

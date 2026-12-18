# Protected synthetic canary runner contract

This is a prerequisite for the tracker canary, not authorization to dispatch
engineering tickets. Live dispatch stays disabled. Only the Technical Lead may
accept the resulting evidence and approve a later activation.

## Trusted entry points

The supervisor supplies the canonical absolute `IMULAB_CANARY_RUNNER` executable
path and invokes `canary_hooks.py`. The hook invokes exactly one of:

```text
/protected/runner prepare-canary /protected/receipts/canary.json
/protected/runner verify-canary /protected/receipts/canary.json
```

There is no shell, configurable argument list, or arbitrary command execution
interface. The runner obtains its configuration from protected installed files.
Its process environment contains only a fixed PATH and LANG; tracker credentials
are not forwarded. Any privilege transition must admit these exact operations
and validate the receipt path, not accept arbitrary elevated argv.

The receipt directory must already exist, be canonical, supervisor-owned and
0700, and lie outside the entire worker workspace root. In the separated-identity
VM deployment this means a root-owned supervisor directory that the worker
cannot traverse. The executable and its installation ancestors must be protected
against worker writes/renames. The hook checks the immediate directory and pins
the executable's SHA-256 between operations. The installation/runner must prove
the full OS boundary, including any interpreter, dependencies and configuration.
These checks are not a replacement for separate identities or OS isolation.

The hook exclusively creates `<receipt>.binding.json` and `<receipt>` before
preparation. The binding records a generated run ID, issue number, absolute
workspace path, workspace device/inode, receipt path and installed runner path.
The receipt carries the binding digest. The runner must validate the protected
binding independently and may not trust a worker copy or an arbitrary supplied
path. It must never modify the hook's receipt, binding or finalizer-claim files.
It owns separate protected per-run evidence and lifecycle records.

## Preparation and launch

`prepare-canary` accepts only a Preparing receipt and a fresh, exclusively reserved
run. It verifies the empty synthetic workspace and the intended OS constraints,
then prepares the fixed model-run entry point. It must not report success until
the actual isolated launch path is bound to this run/workspace. Preparation must
not launch a model prematurely: the subsequent trusted app-server launcher must
require this same receipt in Running state and consume the reservation once.
No substitute direct same-UID app-server path is acceptable.

Return one JSON object on stdout, no prose. Required preparation fields are:

```json
{
  "schema": 1,
  "operation": "prepare-canary",
  "run_id": "<protected binding run_id>",
  "issue": 42,
  "workspace": "/isolated/workspaces/GH-42",
  "binding_sha256": "<integrity.digest(binding)>",
  "isolated": true,
  "prepared": true
}
```

`integrity.digest` hashes UTF-8 JSON with sorted keys and compact separators.
Use the binding's actual identity values. Failed preparation, a missing adapter,
nonzero exit, a timeout or invalid evidence makes the attempt Blocked and the
before hook fail. A zero exit with no evidence cannot pass.

## Verification and model-turn proof

`verify-canary` accepts only a Verifying receipt with the same reserved run. It
must quiesce and reap the complete run (including detached descendants), prove
that no worker/model/test process can still write the workspace, and independently
check the effective OS restrictions. It must retain protected proof identifying
the OS processes/security controls and the trusted app-server event sequence.
No worker-generated JSON, marker file, log claim or zero exit is proof of a turn.

The runner must bind actual thread/turn identities from the trusted app-server
channel to this exact launch reservation. Only a terminal successful completed
model turn from this run qualifies; failed, interrupted, cancelled, absent,
unmatched or replayed events must fail. The runner must reject reuse of another
run's completion evidence even if the workspace and marker match. Approval
requests must not become implicit approval: the installed launcher must deny
forbidden permission requests and enforce its fixed sandbox policy.

The verification response has the same identity fields, `operation` set to
`verify-canary`, `isolated: true`, and:

```json
{
  "quiescent": true,
  "model_turn": {
    "run_id": "<same protected run_id>",
    "source": "trusted-app-server",
    "status": "completed",
    "thread_id": "<actual thread ID>",
    "turn_id": "<actual turn ID>"
  }
}
```

The strings and boolean fields describe a trusted adapter contract; they do not
authenticate arbitrary JSON. The Technical Lead must review the real adapter
and validate its OS and event provenance before accepting any canary result.
An adapter that merely echoes the receipt and `true` is not a valid implementation.
Adapter timeout/failure must trigger its independent fail-closed lifecycle
cleanup; termination of the hook alone does not quiesce detached descendants.

After successful runner verification, the hook checks exactly one regular,
non-symlink, non-hardlinked CANARY.md containing `IMULAB_STANDARD_OK` plus newline.
Extra entries, directories, FIFOs and other nonregular files fail. Only this
combination produces Review, which remains subject to Technical Lead acceptance.

## Replay and recovery

Only a bound prior Running receipt may enter verification. An exclusive,
persistent `<receipt>.finalizing.json` claim and Verifying state prevent parallel
finalizers and replay. Review and Blocked are terminal for this attempt. A crash
in Preparing/Verifying, incomplete exclusive creation, or pending tracker
publication needs supervisor/TL reconciliation; hooks do not silently reset.

Tracker writes add the result status and delete only known obsolete workflow
status labels. They do not replace unrelated labels, even those added between
the read and write. The protected receipt is finalized before publication.
Publication failure leaves `publication: pending` and cannot authorize a rerun;
the TL can reconcile the tracker from the existing proof. No merge, deployment,
production resource, real athlete data or external commercial action is allowed.

## Validation and update gate

`test_canary_hooks.py` mocks both `subprocess.run` at the runner boundary and
GitHub. It checks binding/replay rejection, fixed argv, credential-free runner
environment, failure handling, required successful-turn evidence, filesystem
entry checks and label preservation. It does not run a real model, access a
tracker, validate credentials, or prove OS isolation.

Before activation, validate the actual installed adapter/launcher, run one
synthetic canary, inspect the protected turn and isolation proof, and obtain TL
acceptance. Keep the regression suite and this contract in the update review
gate; a Symphony/Codex update must not substitute zero exit or the marker file
for the required trusted completed-turn evidence.

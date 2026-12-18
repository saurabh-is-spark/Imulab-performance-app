# Operation 2: held proposal

31 October 2026. **HELD. Not approved and not run. This document grants no permission.** Package: `imulab-backend/test/core/sessions/profile-operation2/` (see its `HANDOFF.md`). QA: `docs/release/PROFILE_OPERATION2_QA_REVIEW_20261031.md`, final verdict ACCEPT WITH CONDITIONS after two rejected candidates.

## In plain language

A one-off automatic test against the real staging project, lasting at most 3.5 minutes. Synthetic athletes A and B sign in with their real test accounts, save profiles to the real database through the real server code, and log out. It proves the server path works and that B cannot reach A's data. It does not involve a phone.

## Accepted code

These values must match the clean-start `operator.mjs --manifest` output, compared by hand and recorded before an approval is issued. `issue-approval.mjs` compares only the package and pins digests (QA finding R1). TL chose this mandatory comparison over one more code change. Only `commit` may differ, and only by commits that add records.

| Value | SHA-256 or version |
| --- | --- |
| `packageSha256` | `f4110a4a395bc967907698fdb8b496b34901cce3ae199f3eb8688cb0df6aee19` |
| `pinsSha256` | `adfa1391c4de92c697cb5ae432c41fbe4699d1bf8d115aa26634363b3d61dc24` |
| `filesSha256` | `5c0862083e03688bb56c9dfb39b0500303ae48aa6649534b5d20f35a76ebd7ca` |
| `dependenciesSha256` | `210f7528bbe05100a572f0816a3b4a2cd6be7c625daf79cd6dd8a1913b443ac5` |
| `nodeSha256` | `aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287` |
| `nodeVersion` | `v24.13.0` |
| `configurationSha256` | `202683b0efbee36fa3dbeb72ca0a5c19a88a200fd26aa5205469d43b3bd46873` |

Accepted code commit: `0e2ac69`.

## What the user is asked to approve when the time comes

Temporary changes, all reversed by the run or the operator:
- The session-start hook is enabled in the dashboard for the run, then disabled.
- `imulab_session_runtime` gets a generated login, valid at most 15 minutes, then disabled and cleared.

Permanent changes on staging, all synthetic:
- One profile row per athlete at revision 1, with history.
- One retained session row per athlete with its logout record, plus activation, revocation, cleanup, operation and audit rows.
- Each athlete's fence moves from 3 to 4.

These cannot be deleted by design. Capabilities stay in place for the phone test.

What the user must do: enter the database owner password and both athlete passwords in hidden prompts in their own Terminal. These are never shared with TL.

Limits: 2 logins, 2 logouts, 18 application calls in a normal run, 80 provider calls, 1400 child SQL statements, 10 child connections, 180 seconds of work and 30 of cleanup. It refuses before changing anything if the network round trip is above 100 ms.

If it fails: the approval is consumed. `HANDOFF.md` "If it fails" lists each state and its remedy. A retry or provider recovery needs a fresh approval. TL accepts that logout after cancelling mid-request is best effort, since the runbook recovers from it.

## Conditions before any approval is issued

1. The IPv6 and owner connection route is proven from the owner's machine (`EH-001_NETWORK_CAUSE_20261031.md`, design review item I5). The current Wi-Fi cannot reach the database. The iPhone hotspot is to be tried. A read-only reachability check comes first, and it is not an approval to run.
2. The manifest is compared with the table above and recorded.
3. The read-only `inventory.sql` is run fresh within the last few minutes (QA finding R2: the evidence must be well inside 15 minutes), and it shows A and B at fence 3, no sessions, no provider sessions, no profile rows, both roles disabled.
4. The tool root and a real `jose` directory are restored, as `HANDOFF.md` describes.
5. The hook is confirmed in the dashboard.
6. The user gives a specific yes to this document's listed changes. QA then reviews the real result before TL accepts anything.

## Not proven until the run

Live provider behaviour, TLS on the real connection, real latency, the correctness of athlete B's password, the hidden prompts on the owner's terminal, and `operator.mjs` with a real bundle.

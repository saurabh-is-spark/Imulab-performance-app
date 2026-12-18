# IMULAB engineering handover queue

Prepared 29 October 2026 from existing records. This is a holding queue for bounded human or specialist review, not an implementation or continuous investigation assignment.

## Operating rules

- Follow [SPRINT_PLAN](../SPRINT_PLAN.md), [BACKLOG](../BACKLOG.md), [OWNERSHIP](../OWNERSHIP.md) and the current opening of [STATUS](STATUS.md). This queue changes no ticket acceptance or pilot security gate.
- The initial assignment granted only this file. TL's 29 October extension grants one lookup and its linked receipt only. Other files are read-only. No commits, branch changes, runtime/shared edits or repeated tests.
- Every new action needs a bounded assignment with an owner, exact scope, limits and expected evidence. Recording a proposal does not authorise execution.
- TL can assign eligible local specialist work under existing user authorisation without asking the user to approve routine technical choices again. Separate managed-operation permissions and spending boundaries still apply.
- No automatic dispatch, polling, recurring automation, delegation, external contact, spending, managed operation or credential access. Network actions require an explicit bounded assignment, such as the one lookup below. Consumed managed approvals cannot be reused.
- Reuse accepted evidence within its original scope. Harness or local API results do not establish that the phone app works.

## Statuses and reusable entry

| Status | Meaning |
| --- | --- |
| Ready for assignment | Evidence and question prepared; reviewer not assigned. |
| Assigned | Named reviewer has an explicit bounded assignment. |
| Awaiting evidence | Assigned work awaits its specified receipt or dependency. |
| Awaiting specific approval | Prepared managed action requires its own user decision; routine local assignments do not. |
| QA review | Independent verifier is assessing the submitted evidence. |
| TL accepted | TL has accepted the bounded handover disposition; wider ticket gates remain separate. |

Use this compact format for each issue:

```text
EH-NNN: title | Status | Updated date
Ticket and impact:
Implementation owner / QA verifier / TL authority / proposed or assigned reviewer:
Confirmed facts and pinned code/evidence:
Unknowns and exact specialist question:
Smallest next step, scope, limits and assignment required:
Required closure evidence and remaining gates:
Work blocked / work eligible under existing dependencies:
Last decision or receipt:
```

## EH-001: CORE-05 staging database hostname resolution failure

**Status:** Awaiting specific approval for the prepared managed check. **Evidence dates:** 28 and 29 October 2026. **Updated:** 29 October 2026. Original failure cause remains unknown.

**Ownership:** CORE is implementation owner; QA is independent verifier; TL is acceptance and integration authority. TL assigned this handover chat the single lookup below, now complete. Further human or specialist review is not yet assigned. This queue performs no dispatch.

### Confirmed facts

- Run `fe2b156e-4ce0-4d75-bf5b-401107739016` failed with `ENOTFOUND` at `ACQUIRE_OR_SOCKET_VERIFY`: one owner connection attempt, zero SQL, no runtime provisioning, application child or athlete login.
- Failure occurred during name resolution, before TCP/TLS, socket verification and password authentication. It does not establish whether either password is correct.
- The pinned host is `db.rmypuzdijophgopiyixy.supabase.co`, database port 5432. CORE traced `checkedOwner -> pg Pool/Client -> net.Socket.connect(5432, hostname) -> OS-backed dns.lookup`, with `family: 0`, `hints: dns.ADDRCONFIG`, `all: true`.
- The one-use approval is consumed and the command retired. QA independently recorded `FAILED_CONSUMED_CLEANUP_RECONCILED`; managed application acceptance remains open.
- Hook restored disabled; baseline unchanged except timestamp; zero scoped sessions, connections and locks; restricted roles disabled and expired. Credential denial and password clearing were not exercised because provisioning never began. They are not passing security checks. No recovery was required.
- The separate launcher pre-input defect is fixed and independently accepted: reset the environment with `/usr/bin/env -i PATH=/usr/bin:/bin` after changing directory. This correction does not explain the resolver failure.
- Earlier accepted provider, direct and local application evidence remains valid within its original scope. The 27 October IPv6/TLS receipt proves only that historical connection; matching resolver options were not recorded and it does not override this actual driver failure.

### Evidence and accepted pins

- [Actual run and limits](CORE05_APPLICATION_MANAGED_RESULT_20261028.md), [CORE resolver trace](evidence/core05-application-staging/run-20261028-fe2b156e/core-resolver-review.json), [independent QA verdict](evidence/core05-application-staging/run-20261028-fe2b156e/qa-review.json), [launcher correction](CORE05_LAUNCHER_FINDING_20261028.md).
- [Connection caller](../../../imulab-backend/test/core/sessions/application-managed/execute.mjs) and [checkedOwner implementation](../../../imulab-backend/test/core/sessions/application-install/application-binding.mjs): read at accepted execution commit `310f6ad03a93a7db2f419edb17220591d7d546dd`, not an assumed later working copy.
- [Recorded run source pins](evidence/core05-application-staging/run-20261028-fe2b156e/application-approval.json) are historical evidence, not reusable permission. [Local preflight](evidence/core05-application-staging/run-20261028-fe2b156e/local-preflight.json) records all reviewed pins matching; QA independently reconciled them.

| Pin | Accepted value |
| --- | --- |
| Node | `v24.13.0` |
| Node SHA-256 | `aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287` |
| Source files SHA-256 | `487d7ae9309632e9ea3e3205fba377f7e4e4f8b13e006e8b94576dfe8b76f483` |
| Dependencies SHA-256 | `210f7528bbe05100a572f0816a3b4a2cd6be7c625daf79cd6dd8a1913b443ac5` |
| Canonical result SHA-256, reconciled by QA | `b435a45049f40a5e023ff3c183e3aa747c7e2a8cc8f7c6b88417c2fdf4feff47` |

Remaining package/configuration/contract pins are in the linked run source record. Earlier [direct database result](CORE05_DIRECT_CONNECTION_RESULT.md), [local application result](CORE05_APPLICATION_API_RESULT.md) and [network history](CORE05_NETWORK_FINDING_20261021.md) retain their existing acceptance limits.

### Unknowns and exact reviewer question

The original root cause remains unknown. The 29 October lookup resolves the hostname in the recorded Codex context only. Its equivalence to the user's Terminal context, IPv6/router reachability and credential validity remain unestablished. No DNS, VPN, firewall, provider or pooler cause is confirmed.

**Question:** Why did the accepted Node/pg path fail to resolve the pinned hostname under the corrected launcher environment, and what smallest evidenced correction or prerequisite would make that same resolver path usable without changing the accepted endpoint or weakening TLS/security controls?

### Assigned lookup and factual result

TL's 29 October assignment authorised exactly one standalone credential-free OS-backed `dns.lookup`, following CORE's proposal. Read-only checks first confirmed `/usr/local/bin/node` version/hash and the clean reserved checkout HEAD against the pins above. The process ran from that checkout with `/usr/bin/env -i PATH=/usr/bin:/bin` immediately before Node, supervised with a five-second process timeout.

[Safe lookup receipt](evidence/engineering-handover/EH-001-lookup-20261029.json): at `2026-10-29T10:32:45.298411+00:00`, the exact pinned hostname/options returned family `6`, address `2a05:d014:128e:9500:b655:56f8:1c26:86c0`, in `207.476 ms` including process startup. Error code is null; no timeout. One lookup invocation, no retry, TCP/TLS connection, SQL, provider HTTPS, passwords, managed launcher or approval ledger claim.

Execution used Codex `exec_command` with unsandboxed permission requested and granted, rather than the network-restricted sandbox. It was not the user's Terminal session. Observed environment key names after reset were `PATH` and `__CF_USER_TEXT_ENCODING`; no values beyond the deliberately reset PATH were inspected. Host OS/network policy and process context may still affect the observation. This does not prove context equivalence or explain the prior failure.

### Smallest proposed next step and boundaries

TL has completed the separately bounded certificate-verified connection observation: [TLS receipt](evidence/engineering-handover/EH-001-tls-boundary-20261029.json), one connection, authorized TLSv1.3, zero authentication/startup/SQL, both sockets destroyed. Its initial probe precondition stop is preserved separately; only the diagnostic's omitted-family default check was corrected. No application/security guard changed. The actual accepted package manifest still matches with the reviewed shell limits and environment reset.

QA `603901a` accepted the saved observations and unchanged operation/cleanup proposal only; see [QA report](../../release/CORE05_NETWORK_READINESS_REVIEW_20261029.md). QA ran no tests or network calls. Both local context mistakes and the original failed managed run remain disclosed. Current reachability does not establish the original cause, Terminal equivalence, future connectivity or authentication success.

Next owner is TL: present [the concrete one-run proposal](CORE05_APPLICATION_PROPOSAL_20261029.md) for specific user approval, then fresh readiness and existing operator safeguards. No executable window, password request, managed call or recovery is authorised yet. The primary and conditional recovery records are held and rejected by their validators. The engineer queue remains open; network observations do not accept CORE-05 or the phone journey.

### Required closure evidence and impact

- For specialist review: retain the exact command/options, Node/environment pins, UTC observation time, bounded outcome/error and whether addresses resolved; include no credentials. Separate observed facts from any causal hypothesis.
- For EH-001 closure: provide an evidenced resolver disposition or scoped correction, with validation of the same pinned lookup path and explicit remaining uncertainty. QA independently reviews that evidence and TL records acceptance. One successful lookup alone does not explain the original failure or close CORE-05.
- CORE-05 managed application composition remains blocked. Its existing application-session proof and cleanup requirements still apply under fresh permission; this queue neither replaces nor defers them.
- CORE-06 authorization, CORE-07 transport, profile prerequisites and physical-phone evidence retain their recorded gates. **FE-02 remains held until CORE-07.** No phone/profile journey is accepted by this handover.
- Other app work may proceed only under its existing assignment where its recorded dependencies already pass. Permitted fixture work remains fixture work, not integration acceptance. Pilot security gates and no-go consequences remain unchanged.

**Last decision:** DNS and TLS observations and proposal evidence reviewed; managed execution stays held for specific approval/readiness. The original failure, consumed approval and accepted cleanup remain unchanged. No managed attempt was started.

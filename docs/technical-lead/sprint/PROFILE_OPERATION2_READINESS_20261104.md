# Operation 2 readiness, 4 November 2026

Checked by TL against the six conditions in `PROFILE_OPERATION2_PROPOSAL_20261031.md`. **Operation 2 remains HELD. Nothing touched staging. This note grants no permission.**

## Execution source

The server source on `claude/core06-lab` has moved on since the accepted commit (27 files: LAB-04 to LAB-07, orders, routes), so the accepted pins no longer describe this checkout. Rather than re-pin and re-review, Operation 2 runs from a clean checkout of the accepted commit itself:

- Worktree `/Users/christymarshall/Desktop/IMULAB_app/output/claude-handover-20261030/op2-source`, branch `claude/op2-source`, at `0e2ac69`, Git tree clean.
- `node_modules` copied from the working checkout; the package and lock files are byte-identical between `0e2ac69` and `claude/core06-lab`, and the dependencies digest below confirms the tree.

## Condition 2: manifest compared

`env -i PATH=/usr/bin:/bin /usr/local/bin/node test/core/sessions/profile-operation2/operator.mjs --manifest`, core dumps off, from the worktree above, 4 November:

| Value | Manifest | Proposal table |
| --- | --- | --- |
| commit | `0e2ac699954ab40bbe2cba239e36769cd699fe6b` | `0e2ac69` |
| packageSha256 | `f4110a4a…6aee19` | match |
| pinsSha256 | `adfa1391…3d61dc24` | match |
| filesSha256 | `5c086208…76ebd7ca` | match |
| dependenciesSha256 | `210f7528…3b443ac5` | match |
| nodeSha256 | `aed3321c…04928287` | match |
| nodeVersion | `v24.13.0` | match |
| configurationSha256 | `202683b0…3b46873` | match |

All eight values identical in full to the proposal's table. Note for the day: the launcher refuses unless `PATH` is exactly `/usr/bin:/bin`, so Node is called by its absolute path `/usr/local/bin/node`.

## Condition 4: tool root and jose

**10 November:** the tool root is absent again after a reboot. Restore it (PostgreSQL 17.6 embedded binaries and `pg@8.23.0`, as the HANDOFF describes) on the day, before issuing the bundle. The `jose` directory is unaffected.

`/private/tmp/imulab-boundary-tools-20261010` is present; `imulab-backend/node_modules/jose` is a real directory in both checkouts. Re-check on the day, since `/private/tmp` does not survive a reboot.

## Condition 1: network, still blocking

Read-only check from the Mac, 4 November: Wi-Fi has no IPv6 address or router; Node's lookup of `db.rmypuzdijophgopiyixy.supabase.co` returns `ENOTFOUND`. Same position as 31 October. The user is to try the iPhone Personal Hotspot and run the two read-only checks below. Until one of them passes, no approval can be issued.

```
networksetup -getinfo Wi-Fi
node -e 'require("dns").lookup("db.rmypuzdijophgopiyixy.supabase.co",{family:6},(e,a)=>console.log(e?e.code:a))'
```

Pass means an IPv6 address on the interface and an address printed by the lookup. Neither command uses a credential or connects to the database.

### Hotspot result, 4 November, later

With the Mac on the iPhone Personal Hotspot (interface address in the 172.20.10.0/28 range): IPv6 address none, IPv6 router none; Node lookup with `family: 6` and with `family: 0, all` both `ENOTFOUND`. The carrier hotspot provides no IPv6, so it does not clear condition 1. The cause recorded in `EH-001_NETWORK_CAUSE_20261031.md` stands.

Remaining routes, for the user's decision:

| Route | What it is | Cost and review |
| --- | --- | --- |
| A network with IPv6 | Any Wi-Fi whose router hands out an IPv6 address (many home broadband services do; this office Wi-Fi and this carrier do not). | No cost, no review. Check with `networksetup -getinfo Wi-Fi` before each attempt. |
| Supabase IPv4 add-on | A paid monthly add-on that gives the direct database host an IPv4 address. | Spending decision for the user. No package change; the accepted pins still hold because the host name is unchanged. |
| Supabase IPv4 connection pooler | Connect through Supabase's pooler host, which has IPv4. | The accepted packages forbid a pooler fallback; this is a new CORE change with independent QA and a re-pin of Operation 2. |

TL recommendation: try one IPv6-capable Wi-Fi first (zero cost); if none is available soon, the IPv4 add-on is the quicker path to the phone milestone because it needs no re-review, and it can be cancelled after the staging phase.

### Decision, 4 November: IPv4 add-on

The user chose the Supabase IPv4 add-on ("ok add it on", in chat) after the price was given: about $4 a month per database, hourly prorated, Pro plan or above required (Supabase documentation, read 4 November). The user enables it in the dashboard; TL has no dashboard or billing access. After it is enabled, the direct host gains an A record and the read-only lookup check (`family: 0, all`) should return an IPv4 address from this Mac; that result is recorded here before any approval is issued. The add-on can be removed after the staging phase.

### Condition 1 cleared, 4 November, later

The user enabled the IPv4 add-on in the dashboard (confirmed in chat). Read-only checks from the Mac on the hotspot: Node lookup (`family: 0, all`) returns one IPv4 address `63.186.224.118`; Cloudflare DNS agrees; a credential-free TCP connection to port 5432 over IPv4 completes in about 60 ms (no TLS, no login, no SQL). That is inside the operator's 100 ms round-trip refusal, though the operator measures its own median on the day. Condition 1 is met. The add-on is a running cost of about $4 a month until removed.

## Conditions 3, 5 and 6: on the day

- Fresh `inventory.sql` in the dashboard within minutes of the run, showing A and B at fence 3, no sessions, no provider sessions, no profile rows, both roles disabled.
- Hook enabled in the dashboard and confirmed.
- The user's specific yes to the proposal's listed changes, after which `issue-approval.mjs` writes the bundle outside the repository and the user runs the operator from their own Terminal with the three passwords in hidden prompts.

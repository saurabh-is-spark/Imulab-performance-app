# EH-001: likely cause of the staging `ENOTFOUND`, observed from the user's Terminal

31 October 2026. Read-only observations run by the user in their own Terminal (no password, no connection to staging beyond DNS questions). This is an evidenced explanation, not yet a proven one.

## Observations

| Check | Result |
| --- | --- |
| Node `dns.lookup` of `db.rmypuzdijophgopiyixy.supabase.co`, reviewed options (`family 0`, `ADDRCONFIG`, `all`) | `ENOTFOUND`, no addresses |
| Node `dns.lookup`, `family: 6`, no hints | `ENOTFOUND`, no addresses |
| `networksetup -getinfo Wi-Fi` | IPv6 `Automatic`, IPv6 address `none`, IPv6 router `none`; IPv4 router on a private range |
| `nslookup -type=AAAA` of the host via Google DNS (8.8.8.8) | AAAA `2a05:d014:128e:9500:b655:56f8:1c26:86c0` |
| `nslookup -type=AAAA` of the host via Cloudflare DNS (1.1.1.1) | the same AAAA address |
| `nslookup -type=A rmypuzdijophgopiyixy.supabase.co` (project API host) | two IPv4 addresses |

## Reading

- The host's only address is IPv6, and it is the same address recorded on 29 October (`EH-001-lookup-20261029.json`), so the project and its database host appear unchanged and active.
- `nslookup` queries the DNS servers directly. Node's `dns.lookup` uses the operating system resolver. On this Wi-Fi, which has no IPv6 address or router, the operating system resolver returns nothing for an IPv6-only name, even when IPv6 is requested explicitly. That matches the 28 October failure (`ENOTFOUND` before any connection, one attempt, zero SQL), the 21 October note that "the Mac's normal lookup fails", and the 29 October success from a different context.
- Even if the name resolved, a network with no IPv6 route cannot reach an IPv6-only host (the 21 October `EHOSTUNREACH`).

## Consequences

- Anything that connects from this Mac to the staging database directly (the Operation 2 operator, the phone-window API) needs a network with working IPv6, or an IPv4 path to the database.
- Operation 1 is unaffected: it is submitted in the browser to the Supabase SQL editor.

## To prove it

Connect the Mac to a network that provides IPv6 (for example the iPhone Personal Hotspot, if the carrier provides IPv6), check `networksetup -getinfo Wi-Fi` shows an IPv6 address, and rerun the reviewed lookup and the certificate probe. Success there with the same commands would confirm the cause. Alternatives that avoid needing IPv6 are a paid Supabase IPv4 add-on (a spending decision) or the Supabase IPv4 connection pooler (a new reviewed change; the current packages forbid a pooler fallback).

## Not established

That the macOS resolver behaviour is the mechanism (strongly suggested, not isolated); that the staging project is active (the DNS record is consistent with it; the dashboard must show it).

## Step 3 result (application state), 31 October

The user pasted the application-state observation from the staging dashboard. It matches the records on every point: postgres / postgres / 170006; ledger versions 1 to 3 with the pinned checksums; no `athlete_profiles` table; both application roles present, not able to log in and with no other attribute; no connections as them; athlete A with one user, one principal, one fence, no capabilities and no sessions; athlete B with nothing; one user, one principal and no sessions or capabilities in total. The owner role `postgres` is not a superuser, has `bypassrls` and has `createrole`; the local rehearsals used a superuser owner, so the install must work with these rights (it uses only owner DDL, grants and inserts). Steps 4 to 6 (provider, privileges, metadata digest) are still to run.

## Step 4 and 5 results (provider and privileges), 31 October

Step 4 (provider): athletes A and B each have exactly one account, subject matching the records, confirmed, not banned, zero sessions.

Step 5 (privileges), pasted by the user from the staging dashboard, matches what the Operation 1 checks require:

- Owner `postgres`: not superuser; has createdb, createrole, replication and bypassrls (standard Supabase).
- Application schema ACL: `{postgres=UC/postgres, imulab_session_runtime=U/postgres, imulab_identity_operator=U/postgres}`; nothing for public, anon, authenticated or service_role.
- Default ACLs: none for `postgres` globally or in the application schema (all entries are in other Supabase schemas), so `OP1_DEFAULT_ACL` will not trigger.
- Table grantees in the application schema: only `postgres`, `imulab_session_runtime`, `imulab_identity_operator`.
- Publications: only `supabase_realtime`, not all-tables, no schemas, no application tables, so `OP1_PUBLICATION` will not trigger. Rules on application relations: none, so `OP1_RULES` will not trigger.
- Event triggers: the six standard Supabase ones (`issue_graphql_placeholder`, `issue_pg_cron_access`, `issue_pg_graphql_access`, `issue_pg_net_access`, `pgrst_ddl_watch`, `pgrst_drop_watch`), all enabled; none custom. They fired during the earlier install without adding grants.
- Memberships of the application roles: only `postgres` as member of each (the creator link the pinned digest excludes).
- Roles that are superuser or bypass row-level security: `postgres`, `service_role`, `supabase_admin`, `supabase_etl_admin`, `supabase_read_only_user`. None holds a direct grant on the application tables. Supabase platform roles can in principle read all data; acceptable for synthetic staging, to be addressed in any real-data design.

Still to observe: step 6 (the metadata digest must equal the pinned value) and the network position for Operation 2 and the phone window.

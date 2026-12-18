# One synthetic staging application-session operation

12 October 2026. **Preparation candidate only, NOT APPROVED for execution.** This replaces no
consumed approval. Direct run5ab11197 is accepted solely at its completed database/
bootstrap scope. Run13 anchor provenance and provider login/logout facts are reused;
do not repeat their schedules. This proposal adds the missing actual application
HTTP path for one already bound synthetic identity, not a profile/phone release.

## Exact application/configuration boundary

Accepted runtime is e9fc54c within integrated baseline ed1ef4b; corrected handler
pins are in APPLICATION-HTTP-DEADLINE-FIX.md, with the unchanged DTO contract in
APPLICATION-HTTP-CONTRACT.md. Keep src/ and package files byte-identical and leave
application-router.patch unapplied. The new application-managed/ package and its
HANDOFF.md implement the separately scoped preparation grant abd926e/44e04fa.
QA/TL review, final clean integration manifest and a fresh one-use approval remain
required. No executable approval window or launcher is released here. Never use
the consumed direct-helper approval, command, ledger scope or a local test fixture.

| Configuration | Fixed proposal |
| --- | --- |
| Project / environment | rmypuzdijophgopiyixy / staging |
| SQL host / port / database | db.rmypuzdijophgopiyixy.supabase.co / 5432 / postgres; direct only |
| Runtime SQL role and wire user | imulab_session_runtime (plain) |
| Owner wire user | postgres; provisioning/cleanup parent only, never application pool |
| Operator role | imulab_identity_operator stays NOLOGIN, no credential or bootstrap work |
| TLS | Explicit approved PEM, rejectUnauthorized:true, default hostname check, minimum TLSv1.2; verify actual socket |
| CA PEM SHA-256 | 700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7 |
| Issuer | https://rmypuzdijophgopiyixy.supabase.co/auth/v1 |
| JWKS | Same issuer + /.well-known/jwks.json |
| Existing publishable key SHA-256 | 7eb2294269581dd0909ecd35999ead6d953f2ac1d2621bfa9e403be65cefe3d9 |
| Hook body SHA-256 | 52295ab0119ce9459fe70b8843ec7a83cfdf1ed441f3a8e13c78ccfdd0e03046 |
| Session budgets | requestMs15000, poolMs5000, sqlMs3000, authMs5000 |
| Provider budgets | requestMs4000, responseBytes65536, headerBytes16384, jwksCacheMs60000, jwksCooldownMs1000, jwksMaxKeys16 |
| Pool | max1, connectionTimeoutMillis5000, idleTimeoutMillis5000, query_timeout3000; explicit fields, no PG environment/URL |
| HTTP | Private local Unix socket mode0700 directory; no TCP listener, reverse proxy, phone, browser or deployment; allowedOrigins[] |
| Runtime factory | createApplicationServer with exact managed source and no injected dependencies/policies |
| Process | Existing Node v24.13.0, pg8.23.0, jose6.2.12; no installs; hard/soft core dumps0, sanitized environment |

The existing CA and publishable-key bytes come from the accepted direct receipt,
not another download or key entry. Package.json SHA256
07e9cfb5ec9487e356968eb03a94a427b6443b93795e6921c125af578768fae2;
package-lock.json SHA256
6b526449a5b2e9af7af106176f792ec018f63fa33a51d81ff4db9b934977cb06.
Current accepted unchanged runtime/lifecycle/provider implementation remains the
integration dependency, not a rewritten proof adapter.

## One identity and permitted deltas

Existing A only: e1-athlete-a-20261010-v2@imulab.invalid, external subject
d9cba130-64e3-4a90-87c1-70a362e0b3d6. Preserve internal subject/client
e1-app-client-a-v1, role client, null partner, original user revision/history,
bootstrap b872dc81-b0a9-4bfb-8dda-25a6db144882, original approver/time, principal,
mapping and fence. Require the accepted empty capabilities/assignments and no
active A application/provider sessions before changes; mismatch stops rather
than reconciling by deleting/rebinding. No B account, signup, email lookup, invite,
mail test, profile, user update, new principal, capability or assignment is needed.

Proposed settings/role delta: temporarily enable only the already installed exact
imulab_staging_session_claims.custom_access_token_hook; verify unchanged body/ACL
and configured destination, then disable it in cleanup. Existing signup/Data API
and email-denial safeguards remain unchanged. Temporarily set one generated SCRAM
credential, LOGIN and validity <=15min for imulab_session_runtime only. Preserve
NOINHERIT/NOSUPERUSER/NOCREATEDB/NOCREATEROLE/NOREPLICATION/NOBYPASSRLS, memberships
and grants. No DDL, migration, privilege, provider-key or password reset.

Private custody after separate approval: owner password and A's existing password
enter once via reviewed hidden input, never chat/argv/env/files/logs. Owner stays
only in parent; child gets the runtime credential and A password over bounded
private descriptors, then performs the single login itself. No refresh token persists. No raw HTTP/provider/
SQL error logging; allowlisted outcomes and digests only. JavaScript string erasure
or absence of provider-side credential/verifier logging cannot be guaranteed.

## Concrete normal schedule

Automatic stage: at most90s work, then at most30s containment, with a120s absolute
ceiling. Private input and authenticated dashboard stages are outside this window.
The child reserves15s of its remaining work window for conditional provider cleanup.
Claim one fresh run/approval before changes; new UUIDs exclude all old commands.
No outer retries, reconnect loop, fallback, token refresh, other-device login or
global logout. Accepted serializable conflict handling remains bounded internally.

1. After separate approval, manually verify baseline/safeguards and enable the
   exact installed hook through the authenticated dashboard. Record the operator
   stage before private input. Automatic preflight independently verifies exact
   hook ACL/source, installed catalogue digest, retained binding/bootstrap audit,
   zero A provider/application sessions and disabled roles before runtime LOGIN.
2. One POST issuer/token?grant_type=password for A. Require the fixed subject,
   verified signed original-session claim, a single new session ID and <=900s token.
   Do not repeat accepted source-anchor comparison; preserve its trusted source pin.
3. Instantiate the real managed-configured application, listen on its private
   socket. POST /auth/session, Authorization Bearer of that one access token, `{}`.
   Require200 `{user:{id:"e1-app-client-a-v1",role:"client",displayName:"",capabilities:[]},expiresAt}`.
   Expiry must match the accepted minimum, not an asserted wall-clock estimate.
4. GET /auth/session, same header, empty body:200 same safe identity. Close the
   application and its pool, reconstruct with identical source/config, then one
   more GET:200 with persisted original anchor and the same application session.
5. POST /auth/logout, same header, `{}`:200 revoked:true with succeeded cleanup.
   Then one GET /auth/session with the former token:401, no identity projection.
   No repeat logout or credential attempt beyond the explicit checks below.

This is five application requests. The measured local equivalent uses23 provider
dispatches:1 login,3 JWKS (standalone signature verifier plus two compositions),
18 current-user checks and1 local logout. This supersedes the22/24 estimates.
The native HTTPS guard caps dispatch at26, with per-endpoint maxima1/4/20/1;
unused slots permit bounded existing authority/conditional cleanup, never another
login or logout. SQL query dispatch caps are520 child plus40 per owner phase;
physical connection attempts are capped8 child plus2 owner and1 denial. Independent
dashboard/control/inventory actions are separate; see HANDOFF.md for their declared
envelope and the unresolved emergency-provider-cleanup release hold.
Any timeout, unexpected count/body/identity, missing authority, unknown commit or
cleanup failure stops proof; it cannot be converted to success by retry.

Expected durable footprint: one identity_sessions row ending in a retained logout
tombstone; one session_activated and one session_revoked audit; one cleanup receipt;
three safe own-session operations and their three repository audits; accepted
activity updates and logout fence increment. Preserve original user/bootstrap/
principal/mapping/history. Request/session IDs are observed, not caller-selected.

## Containment and independent acceptance

If the normal application logout has not been dispatched, cleanup may attempt it
once for a known activated session. If activation is known absent, a single direct
provider local signout may instead clean the newly obtained token. Never dispatch
both after an unknown result or repeat a possibly executed provider logout. Unknown
activation/logout/cleanup requires scoped independent reconciliation, not a retry.
Retain application tombstones/audits; no TRUNCATE/DELETE or invented global logout.

The automatic stage attempts to stop HTTP, close application pools and restore runtime
NOLOGIN/PASSWORD NULL/VALID UNTIL '-infinity', and require one fresh explicit direct
authentication denial for its former generated credential. Operator stays untouched.
Record/verify exact backend identity before any authorized termination; no broad
pg_stat_activity termination. Confirm zero run-owned SQL backends/locks and remove
the private HTTP socket. The operator must separately disable the hook and record
the observed setting; the program never claims it did this. A missed cleanup is a
failed run requiring operator action, not permission to replay the command.

Independent read-only inventory, under the separately approved receipt scope,
must reconcile original binding/history, one terminal application session and its
audit/cleanup/operation counts, zero remaining provider sessions for A, hook disabled,
both roles NOLOGIN/expired and no restricted backends/guard locks. Do not expose
password/verifier values, raw tokens or provider payloads. Hash raw safe receipts,
source/config pins, one-use ledger and completion/cleanup timestamps. Retire the
command after its one claim, including on failure. QA reviews independent evidence;
TL accepts only this bounded application-session outcome. Managed B isolation,
profile, phone, broader CORE-06, CORE-07/08 and FE-02/03 gates are not waived.

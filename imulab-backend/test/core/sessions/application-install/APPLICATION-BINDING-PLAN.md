# Smallest staging application-binding proof

11 October 2026. **Procedure proposal only; no execution or credential grant.**
TL result `4a385ca` records the successful single installation and separate verifier,
with digest `7248fa89942d082c04df64c57ee59d05e5ef47784077ccb292658791dc76a06b`.
Both roles remain NOLOGIN. Await QA's saved-receipt reconciliation; do not rerun the
installer/verifier to reproduce that evidence. Accepted application source remains
`24075d0`, with installer package `03d7a7f`.

## Next milestone, deliberately smaller than sign-in

Prove real restricted-role TLS connections, the accepted same-transaction SQL clock,
and one approved synthetic mapping through `createOperatorBootstrap().bind()`.
Construct the actual `createSessionRuntime()` with **empty policies** and show that
an unsupported operation is denied without dispatching its callback. This is wiring
and default-deny evidence, **not authenticated application execution**. No login,
refresh, JWKS/user request, hook activation, session activation or logout is needed
for this first proof. No A/B Auth passwords are needed. Do not replay E1.

## Fixed proposed staging configuration

All paths below are relative to `imulab-backend/`. These are proposed bounded
verification values, not production defaults or already measured service budgets.

| Input | Proposed value |
| --- | --- |
| Environment / project | `staging` / `rmypuzdijophgopiyixy` |
| Issuer | `https://rmypuzdijophgopiyixy.supabase.co/auth/v1` |
| Source mode / database / port | `managed` / `postgres` / `5432` |
| Host and pooling | `aws-1-eu-central-1.pooler.supabase.com`, **session** pooling only |
| Runtime SQL role / wire user | `imulab_session_runtime` / `imulab_session_runtime.rmypuzdijophgopiyixy` |
| Operator SQL role / wire user | `imulab_identity_operator` / `imulab_identity_operator.rmypuzdijophgopiyixy` |
| Provisioning owner wire user | `postgres.rmypuzdijophgopiyixy`; never used as either application pool |
| Hook source pin | `52295ab0119ce9459fe70b8843ec7a83cfdf1ed441f3a8e13c78ccfdd0e03046` |
| Runtime/operator budgets | `requestMs:15000`, `poolMs:5000`, `sqlMs:3000`, `authMs:5000` |
| Each restricted `pg` pool | `max:1`, `connectionTimeoutMillis:5000`, `idleTimeoutMillis:5000`, `query_timeout:3000` |
| Provider configuration | Same project/issuer; `jwksUrl: issuer + '/.well-known/jwks.json'`; actual existing `sb_publishable_…` key, never a service-role key |
| Provider budgets | `requestMs:4000`, `responseBytes:65536`, `headerBytes:16384`, `jwksCacheMs:60000`, `jwksCooldownMs:1000`, `jwksMaxKeys:16` |
| Overall envelope | 120 seconds after private input; reserve final 30 seconds for cleanup; no outer automatic retry |

The restricted pooler usernames are the proposed routing configuration, **not yet
successful connections**. Fail closed if either is unsupported; do not fall back
to postgres, transaction pooling, a different project or an unverified direct host.
Use pinned `pg` 8.23.0 already available with the local tools, not a new installation.

Remaining non-secret configuration is the **actual CA PEM and its reviewed SHA-256**,
and the project's existing publishable key. TL can obtain these in the later approved
configuration step; no user choice of TLS or budget values is needed. The recorded CA
location is `https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt`;
it has not been fetched or validated by this task. Pin the reviewed bytes in the
approval manifest before private input. Do not substitute a guessed hash.

Construct pools with explicit fields, not a credential-bearing connection URL or
inherited PG environment. Set `ssl: { ca: approvedPem, rejectUnauthorized:true,
minVersion:'TLSv1.2' }`, retaining Node's default hostname verification. Do not inject
a custom stream or disable `checkServerIdentity`. `pg` supplies the DNS servername.
Bind the same PEM to `source.ca`. Record verified TLS status/protocol and CA hash;
also inspect the actual authorized encrypted socket, not just configuration flags.
TLS to the shared pooler does not alone prove project identity: require the exact
wire-user routing, `current_user`, database and installed-catalog/source receipts.
The dashboard's SSL-enforcement OFF setting is not a verification exception.

## Minimal synthetic approval receipt

Use **existing fixture A only**, from `test/core/platform-e1/launcher.mjs`:
external subject `d9cba130-64e3-4a90-87c1-70a362e0b3d6`. No new Auth account, email
lookup or signup-derived role. Reuse the accepted fixed subject binding; it does
not establish current provider authority, which this phase does not claim.

Propose internal `subject_id = client_id = 'e1-app-client-a-v1'`, `partner_id = NULL`,
`role = 'client'`, and user data exactly `{"id":"e1-app-client-a-v1"}`. A later
owner-approved transaction creates just that synthetic `users` row and its
`identity_bootstraps` row. It supplies a fresh approval UUID, the fixed environment/
issuer/subject, a real approval-record reference in `approved_by`, and database
`clock_timestamp()` for `approved_at`. Set transaction-local environment/principal/
request GUCs for the existing forced RLS. Require both target rows absent; a
collision stops instead of rewriting or silently accepting existing data.

The non-secret signed-off manifest binds those exact fields, approval UUID, one
bootstrap request UUID, authorizing operator/reference, source/configuration hashes
and the allowed synthetic row footprint. The approval UUID and request UUID are
identifiers, not passwords. Do not add patients, partner/admin principals,
capabilities, assignments, provider-session rows or business-operation policies.
Existing user-history triggers may append the corresponding history row.

The owner must create the approval: the restricted operator deliberately cannot.
Then call the accepted operator once with **only** `{approvalId, requestId}`.
Expected durable result is the exact subject mapping, matching enabled client
principal/bootstrap ID, `identity:<subject_id>` fence, and one `bootstrap_approved`
audit attributed to `imulab_identity_operator` and the request UUID. The owner
performs one narrowly scoped readback; it does not impersonate runtime to obtain
a passing application result. Retain synthetic rows/audit history, not DROP/TRUNCATE.

## Least-privilege provisioning and secret custody — separate approval required

No usable restricted-role credentials currently exist. The concrete proposal is
**one bounded owner-authenticated provisioning/proof/cleanup session**, not repeated
owner-password prompts and not passwords pasted into dashboard SQL.

- Obtain the existing owner password once through hidden terminal input after a
  source-pinned approval has been claimed. Do not request it in chat, inspect old
  private receipts, reset it, place it in argv/environment/files or retain it.
- Generate two distinct temporary high-entropy role passwords only in the approved
  process's memory. Provision SCRAM-SHA-256 password verifiers over verified TLS;
  plaintext passwords must not appear in SQL text. Verifiers are sensitive too:
  no editor/history, SQL tracing, error echo or receipt may contain them. The small
  provisioning implementation and its logging behavior require QA before use.
- Alter **only the two existing roles**: provision their passwords, temporarily
  enable LOGIN, and set password validity to 15 minutes after database time.
  Preserve NOINHERIT/NOSUPERUSER/NOCREATEDB/NOCREATEROLE/NOREPLICATION/NOBYPASSRLS,
  all grants and memberships. No new role, owner membership or schema permission.
- Keep owner credentials in the provisioning parent. Pass only the two restricted
  secrets to the proof child over the existing protected-descriptor mechanism.
  Neither application pool nor its child receives the owner credential. Keep each
  generated role password in memory for the whole bounded run; no second entry.
- Always close restricted pools, disable LOGIN and clear both passwords with the
  retained owner connection. Verify those non-secret results. Password expiry and
  NOLOGIN do **not** terminate existing sessions: confirm the run's recorded backend
  connections closed; if not, separately authorized cleanup targets only these
  verified run-owned sessions. Never terminate arbitrary database activity.

On any mismatch, timeout or unknown COMMIT, stop further proof writes, contain
connections and reconcile the exact approval/request from durable state. Do not
retry the installer or bootstrap automatically. The accepted bootstrap may make
its own maximum three confirmed-conflict attempts; no added retry layer. Failed
credential cleanup is a required operator action, not a successful result.
No process can promise to erase immutable JavaScript strings; short lifetime,
disabled core dumps, private descriptors and zero persisted secrets limit exposure.

## Exact managed checks for that future approval

1. Owner verifies the two installed role identities/attributes and absence of the
   proposed synthetic rows, then provisions only the approved delta. Capture an
   explicit pre/post role delta: LOGIN/validity changes intentionally differ from
   the original NOLOGIN proof. Do not weaken or rerun `verify.sql` as a LOGIN proof.
2. Open each restricted pool once through `bindSessionPool`; independently verify
   the actual TLS socket and expected `current_user`. In one SERIALIZABLE transaction
   per role, set the approved local SQL/lock/idle/transaction timeouts, read the
   accepted `createSessionClock` twice and require the same backend/transaction and
   nondecreasing database time, then ROLLBACK. This is same-transaction connection/
   clock evidence, not long-term clock health or a host-clock skew tolerance.
3. Create the approved user/approval pair through the owner transaction; execute
   `createOperatorBootstrap(...).bind({approvalId,requestId})` through the restricted
   operator. Capture the scoped durable readback above. No runtime `bindSubject`.
4. Construct `createSessionRuntime` with the real managed source, runtime pool,
   provider configuration and `policies:{}`. Require one unsupported operation to
   return ACCESS_DENIED without SQL/provider dispatch or callback execution.
   Do not call `activate`, `logout`, or substitute the fixture's allow policy.
5. Close pools and revoke temporary credential usability, recording only allowlisted
   codes, booleans, counts, configuration/source hashes and approval/request binding.
   No raw query errors, user rows, SQL text, tokens, passwords or verifiers in output.

The proof must enforce zero provider calls and zero business callbacks. The existing
store fixture is **not** a managed launcher: it resets tables, generates test keys
and injects transport. Never point it or the disposable-DB harness at staging.

## Concrete implementation gap — request this smallest extension first

There is no ready application-binding command to run. `sessionRuntime.mjs` and
`operatorBootstrap.mjs` provide the accepted primitives; they do not provision
credentials, obtain CA bytes, load an approval or produce this managed receipt.

Proposed next code grant, **not implemented here**:

- Add only `test/core/sessions/application-install/application-binding.mjs`: fixed
  parent/child procedure above, reviewed SCRAM provisioning, narrow owner seeding/
  readback/cleanup, accepted factory calls and allowlisted receipts. Reuse existing
  `pg`/Node crypto, not a new service, dependency, deployment or authentication stack.
- Minimally extend `test/core/platform-e1/terminal-input.mjs` with an explicit fixed
  owner-only input variant, retaining unchanged E1 three-field behavior. Reuse
  `launcher.mjs`'s host/bundle checks, `approval-ledger.mjs`'s one-shot claim/outcome
  and `private-input.mjs`'s bounded descriptor reader. Keep E1 modes, protocol,
  approvals and report schemas unchanged; use a separate application-proof manifest
  and receipt validator, not a relabeled historical E1 approval.
- Existing `launcher.mjs::deliverOperator` hardcodes the E1 executable and output
  schema; it is **not** a generic application dispatcher. The new narrow entry point
  must own its fixed worker target, deadline, output limit and secret-output checks.
  Do not pretend the current launcher already supports database credentials.

No accepted runtime/schema/policy change is identified for this DB/bootstrap stage.
The secret-bearing helper needs focused local review/tests under the next grant;
no tests or new launcher were written or run under this procedure-only grant.
No usable `psql` was found on PATH or in the retained embedded tools; this plan does
not introduce a CLI installation or rely on an unavailable `psql \\password` command.

## Reuse versus still missing

| Evidence | Reuse; do not repeat | Distinct remaining proof |
| --- | --- | --- |
| Run7 / QA `b8b3db9` | Login/current-user/refresh/local-logout and other-session/account controls | Application durable activation, logout-before-provider-effect and fences |
| Run8 / QA `a776790` | Global-logout provider behavior and other-account control | Application isolation and current resource/AAL policy |
| Run13 / QA `79bfbbe`, TL `8469d0f` | Three original database anchors/four signed samples, refresh stability, reviewed hook source | Actual managed application clock/session binding; historical 45-second collection procedure remains failed |
| Local accepted store/lifecycle/provider tests | Bootstrap constraints, permissions, retries, failure containment and exact expiry logic | The limited real TLS/role/clock/bootstrap proof above |
| Installed catalog / TL `4a385ca` | Successful atomic install and separate matching metadata verifier, subject to QA reconciliation | Actual usable restricted connections, not another install |

After this limited proof, a **separate** application-session experiment still needs
explicit reviewed hook enablement (last retained cleanup disabled it), fresh scoped
Auth credentials/token issuance, actual runtime activation/persisted anchor and
logout/tombstone/cleanup receipts. No stale run13 token is reusable authority.
Business profile save/restart/isolation additionally needs CORE-06 operation policies
and the separately released routes/startup/client work. Empty policies cannot prove
those outcomes. Do not repeat global logout or the failed historical capture window
merely to prepare these distinct application checks.

**Unavoidable user action, later:** approve the bounded credential/row/proof scope,
then enter the existing database owner password **once in the reviewed hidden local
prompt**. No A/B password, repeated login or architectural choice is requested now.
If that existing password is unavailable, stop for an explicit credential-access
decision; do not silently reset it or ask for secrets in chat. QA/TL first need the
small helper grant and review above. This plan itself authorizes no managed action.

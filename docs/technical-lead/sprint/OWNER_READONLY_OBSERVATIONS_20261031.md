# Read-only observations for you to run

31 October 2026. These four checks change nothing and use no password, token or key. They exist because the plan rests on repository records of staging, not on what staging holds today. None is a managed operation, but steps 2 to 4 do reach your staging project, so they are your call. Run them when you are ready; there is no deadline. Paste the results back (they contain only counts, booleans and fixed names).

Open a Terminal in this folder first:

```bash
cd "/Users/christymarshall/Desktop/IMULAB_app/output/claude-handover-20261030/IMULAB-performance-app-claude"
```

## Step 1: name lookup from your Terminal (no connection)

Resolves the staging database host name only, with the same options as the reviewed 29 October lookup. The October failure was a name-resolution error whose cause is unknown, so this is the most informative check.

```bash
/usr/bin/env -i PATH=/usr/bin:/bin /usr/local/bin/node -e 'const dns=require("dns");dns.lookup("db.rmypuzdijophgopiyixy.supabase.co",{family:0,hints:dns.ADDRCONFIG,all:true},(e,a)=>console.log(JSON.stringify({error:e?e.code:null,addresses:a||[]})))'
```

Expected: `"error":null` and at least one address. An `ENOTFOUND` or similar means your Terminal cannot resolve it, which would explain the earlier failure and must be fixed before any managed run.

## Step 2: one TLS handshake (no login)

Opens one connection to the staging database port, sends the 8-byte TLS request, verifies the certificate against the pinned CA, then closes. No PostgreSQL startup or authentication packet is sent and no SQL runs. It is a copy of the 29 October probe that reads its pinned CA from this repository.

```bash
/usr/bin/env -i PATH=/usr/bin:/bin /usr/local/bin/node docs/technical-lead/sprint/checks/profile-network-observation.mjs
```

Expected: `"status": "PASSED"`, `"authorized": true`, `"authenticationAttempts": 0`, `"sqlQueries": 0`. A `NODE_PIN_MISMATCH` means `/usr/local/bin/node` is not the pinned Node 24.13.0; tell me and do not work around it.

## Step 3: application state (Supabase dashboard)

In the staging project's SQL editor (check the project is `imulab-staging`, reference `rmypuzdijophgopiyixy`; the editor's label may say `main PRODUCTION`, as noted in the earlier install), paste the whole contents of `docs/technical-lead/sprint/checks/profile-observe-app-state.sql` and run it. It is a read-only transaction. Copy the single JSON cell it returns.

Expected, from the records: database `postgres`, user `postgres`, version `170006`; ledger of three entries; `athlete_profiles_exists` false; both application roles present, not able to log in, with every other attribute false; zero connections for them; athlete A with one user, one enabled principal, one fence, zero capabilities and zero sessions; athlete B with zeros everywhere. I also want the owner role's `bypassrls` value, which the design review relied on.

## Step 4: identity provider state (same SQL editor)

Paste `docs/technical-lead/sprint/checks/profile-observe-provider.sql` and run it. Copy the single JSON cell.

Expected: for both A and B exactly one account, subject matching the records, confirmed, not banned and zero sessions.

## Step 5: privileges and role facts (same SQL editor)

The independent review of Operation 1 asked for these facts before any live run. Paste `docs/technical-lead/sprint/checks/profile-observe-privileges.sql` and run it, and copy the single JSON cell. It reports the owner role's attributes (including whether it bypasses row-level security), any default privileges, the schema ACL, every role that holds a privilege on the application tables, roles that are superuser or bypass row-level security, role memberships, and event triggers.

Expected: no default privileges for the owner in the application schema or globally; only the owner, the two application roles and nothing like `anon`, `authenticated` or `service_role` as grantees on the application tables; no publication that covers all tables or the application schema or any application table (the Supabase realtime publication should list no application tables); no rules on the application tables. Event triggers will include Supabase's own; I compare them with what the install already coped with (they cannot read data, and any privilege they granted would fail the exact-ACL check).

## Step 6: metadata digest (same SQL editor)

Paste `docs/technical-lead/sprint/checks/profile-observe-metadata-digest.sql` and run it. It returns one JSON cell with `observed` and `expected`. They must be identical: that is the same check Operation 1's script makes before changing anything, so a difference here means it would refuse to run.

## What I do with the results

I compare them to the expectations above and to the preflight in the Operation 1 script. Anything different means the records are stale; I stop and re-plan rather than adjusting checks to fit. If everything matches, the independent review of Operation 1 can proceed to the point where you are asked to approve or refuse it.

Do not paste a password, token, key or connection string anywhere in chat. None of these steps needs one.

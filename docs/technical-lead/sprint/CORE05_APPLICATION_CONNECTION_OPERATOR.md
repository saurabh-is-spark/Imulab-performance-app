# Bounded staging application connection and identity-link check

11 October 2026. Status: EXECUTED, FAILED; the single-use approval is consumed.
See CORE05_APPLICATION_CONNECTION_RESULT.md. Both roles are disabled and the later
read-only observation shows no remaining role backends. No retry is authorized.
The preparation/approval record below is retained as execution history.
The private application installation is independently accepted (QA a0101a2).
The bounded local helper 337b86b is accepted by QA 7fb9b76 and integrated at
79d0fc3/68faeb2. TL found an integration-only conflict in hidden input validation
before private entry. CORE a50a829 corrects it; QA 002c91d accepted that correction,
integrated ae5f732/09316e8. The final reader and its validator dependencies match
QA hashes. The original candidate acceptance and failed integrated condition remain
recorded. Reused 20 initial local checks and six focused correction checks, with
no QA/TL test rerun and no managed action.

## Recorded user approval

The user replied to the exact bounded request: “yes you have approval, but before
that can you give me a quick update on where we are and how thingshave progressed”.
After that update the user instructed “ok continue”. This approves the single
scoped connection/bootstrap check below, including its temporary role credentials,
synthetic records, defined cleanup and logging boundary. It does not grant broader
managed actions or retries. Approval reference for the immutable synthetic record:
`user:2026-10-11:core05-application-connection`.

Only availability of the existing database owner password remains to be confirmed.
No Auth password, publishable key, password reset or further scope approval is
requested. The 15-minute executable window begins only after private-input readiness.

## Smallest managed action requiring approval

Use only the existing Supabase staging project rmypuzdijophgopiyixy, database
postgres, session pooler aws-1-eu-central-1.pooler.supabase.com:5432. No new resource,
paid service, deployment or spending commitment is involved.

For one bounded connection/bootstrap check:

1. Use the existing database owner password once through a hidden local terminal
   prompt. This is not either athlete's Supabase Auth password. Do not put the
   password in chat, commands, files, environment variables or logs. The parent
   helper retains it for owner-only provisioning and cleanup; the application
   child receives only independently generated temporary restricted credentials.
2. Temporarily allow LOGIN on the existing imulab_session_runtime and
   imulab_identity_operator roles, each with a generated password and a 15-minute
   validity ceiling. Preserve all existing least-privilege grants, NOINHERIT and
   absence of bypass/superuser/role-creation privileges. No new role, privilege
   grant, provider-schema access or ability for runtime to assume operator follows.
3. Insert exactly one synthetic application user and its approved identity-link
   record, then use the reviewed operator binding to create its principal, mapping,
   fence and immutable approval audit. Retain this synthetic history after the check.
4. Prove actual TLS and role routing, both restricted transaction clocks, the
   durable mapping, and denial of a runtime operation with empty policies. No
   provider authentication, hook activation, session creation or business request
   is part of this check.
5. Automatically return both roles to NOLOGIN/PASSWORD NULL/expired validity.
   Close only this run's recorded database connections, matched by PID, exact
   start time, database, role and run-specific application name. Attempt one fresh
   connection with each former temporary credential; only explicit authentication
   denial counts as passing cleanup.

This is a new temporary managed credential/security and synthetic-data action.
The previous installation approval deliberately created unusable NOLOGIN roles
and excluded credentials or data. It does not cover this action. No repeat of
baseline infrastructure approval is requested.

## Fixed synthetic record and execution limits

- Run ID: da5ba51b-315b-48d6-8832-681c31b60c2a
- Approval record ID: b872dc81-b0a9-4bfb-8dda-25a6db144882
- Request ID: d2dc20d2-f385-4058-bcfa-6892df742f94
- Application subject/client: e1-app-client-a-v1
- Existing synthetic provider subject: d9cba130-64e3-4a90-87c1-70a362e0b3d6
- Issuer: https://rmypuzdijophgopiyixy.supabase.co/auth/v1
- Role: client; partner: null; user data: only its internal ID.

The executable approval must use these identifiers, the exact reviewed source and
configuration pins, and the actual user approval reference. Create its 15-minute
window only after approval and private-input readiness. It is single use. There
is no automatic managed retry. Work has a 90-second deadline and cleanup a
separate 30-second budget. No timed browser inventory is required.

The publishable key is already available to TL and is not requested again. The
public database CA is pinned to SHA-256
700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7. The independent
credential-free TLS handshake at 1a10008 verified this host and certificate path;
it did not establish restricted database authentication or successful bootstrap.

## Security implications and failure handling

Temporary LOGIN permits these two least-privilege roles to connect to the existing
staging database. No ordinary application deployment receives the credentials.
SCRAM verifiers, not plaintext generated passwords, reach SQL. Provider-side
statement/error logging has not been independently verified, so those sensitive
verifiers might enter provider logs. This boundary must be acknowledged explicitly;
no logging setting is changed. Credentials are expired and cleared after use.
The existing owner credential remains confined to the parent process. Perfect
erasure of JavaScript strings is not claimed.

An unknown commit, routing mismatch, timeout, uncertain cleanup or accepted old
credential is failure, not permission to retry, widen grants or delete history.
Retain the redacted report and exact approval/request/backend identities. Resolve
only the recorded state through TL review. The scoped cleanup is part of this
request; any broader recovery action requires a new specific decision. Do not
reset the owner password, change Auth settings or reinstall the application schema.

The maximum result is PASSED_DB_BOOTSTRAP_ONLY, with core05Accepted false.
QA must reconcile the saved managed evidence independently. This does not close
application session activation, CORE-06 resource authorization, CORE-07 transport,
CORE-08 profile persistence, FE-02/03 integration or the physical-phone milestone.
Accepted provider login/refresh/logout evidence will not be repeated for this check.

## Reviewed execution pins

The local-only manifest was successfully generated from the clean isolated
worktree `/Users/christymarshall/.codex/worktrees/core05-staging-proof/IMULAB_app`.
Only the existing reviewed jose dependency was copied locally; no package download
or install occurred. All 13 helper/correction files match the reviewed Git
versions in both integration and execution worktrees. No tests were rerun.

- Execution commit: `09316e83cedb5fc4992e343a7b4dad366c3cc19f`
- Files SHA-256: `189f029291cc79a1a51eaf1b0e13e292856e575e07c735c47f128810d379d29a`
- Dependencies SHA-256: `210f7528bbe05100a572f0816a3b4a2cd6be7c625daf79cd6dd8a1913b443ac5`
- Node: `/usr/local/bin/node`, `v24.13.0`
- Node SHA-256: `aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287`
- Configuration SHA-256: `0951845473ca1636591a36473b2ce18a3dc6f85057c0a0059a2247e799744615`
- Final reader SHA-256:
  `37ef15b278b47f8172dd49ce8097a458a718919bd658ada0e053f752d7ebd1aa`
- Observed manifest: `evidence/core05-application-staging/connection-manifest-20261011.json`
- Manifest SHA-256: `f4e3f12cee9830705b357f24780105df49630e40f30cafaa6b1225e949554b77`

The configuration digest uses the helper's ordered JSON serialization, pinned
certificate and existing publishable key. An approval may change only issuance/
expiry times and the real approval reference, keeping all recorded target,
source, configuration and synthetic mapping fields fixed. The user has granted this managed scope. Create the executable
approval only once private-input readiness is confirmed. Retain the final JSON and hash.
The execution checkout remains unchanged while an approval is active. The root
checkout's unrelated untracked commercial documents are untouched.

No runnable managed approval or private-entry command has been issued.

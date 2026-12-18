# Application store installed in managed staging

11 October 2026, approximately12:52–12:54UTC. **Installation and separate read-only
catalog verification passed. Independent QA evidence disposition is pending.**
This is not whole CORE-05, a usable application connection or phone acceptance.

## Authorization and exact execution

The user replied **“continue”** directly after the specific bounded installation
approval request and its final explanation. TL treated this as authorization for
the exact scope in CORE05_APPLICATION_INSTALL_OPERATOR.md, including the two
NOLOGIN roles, one atomic installation and separate read-only verification.
No wider privilege, credential, provider activation, deployment or spending grant
is inferred.

The first desktop TextEdit-open attempt timed out before any installation. No SQL
was submitted in that failed call. On resumption native Chrome access succeeded.
The target URL and visible project were verified as **imulab-staging**,
`rmypuzdijophgopiyixy`, in the existing IMULAB Staging organization.

The locally hashed approved SQL files were rendered into temporary read-only HTML
text fields, copied through Chrome's UI and pasted into the SQL editor. They make
no network requests themselves. Hashes matched the accepted manifest immediately
before use:

- install: `6bb4f38786c9b988ff76f22126170807651c029fed4aaa7865002b9cb2bf5a1f`
- verify: `f284c746688f9535fb4bbf6c152764f558458435af4497e227a4b72f35ce8d37`

The complete installer was submitted **once**. Supabase showed its generic
destructive-operation/RLS warning. TL selected execution without *additional*
dashboard-generated RLS changes, preserving the reviewed SQL's own forced-RLS
and grants. No provider RLS setting was disabled. The request completed normally,
Run became available, and the expected pre-COMMIT receipt was returned without an
error. The receipt by itself was not treated as commit proof.

While preparing verification, replacing the old editor contents left an unwanted
combined draft. It was detected before execution. TL used a new empty SQL query,
pasted only the approved verifier, and executed it once. It returned the expected
read-only receipt. The unused combined draft was closed with Discard changes;
it was never executed. No installer retry, role alteration or repair occurred.

## Preserved managed receipts

Downloaded directly through each result grid's CSV export. Original CSV bytes
and parsed JSON are under `evidence/core05-application-staging/`:

| Artifact | CSV SHA-256 | Observed state |
| --- | --- | --- |
| `install-20261011.csv` | `e4cb58aa1d7ce95a28e9757283d7c03949ba3482353c5e1b3afe4fa683179307` | `metadata_verified_before_commit` |
| `verify-20261011.csv` | `94c7715eb3ad4e7bd19df8e59905dde95af856da9c9b57f7f57fea1046093bde` | `metadata_verified_read_only` |

Both report postgres owner/database, server170006, migrations[1,2,3],
`roles_have_login:false`, and exact application metadata digest
`7248fa89942d082c04df64c57ee59d05e5ef47784077ccb292658791dc76a06b`.

Install editor: `https://supabase.com/dashboard/project/rmypuzdijophgopiyixy/sql/f2ee66db-eec4-49ae-ab60-ba963d215b62`.
Separate verifier: `https://supabase.com/dashboard/project/rmypuzdijophgopiyixy/sql/e9ddd431-17c1-4713-a102-1fa7c5d69388`.
These identify observation tabs, not guaranteed durable saved queries.

The verifier's separate successful database request establishes that the committed
catalog matches the reviewed role, schema, RLS, table/column/function permissions,
ledger and policy baseline. Actual managed event triggers did not prevent this
installation or its checks; this is bounded installation compatibility, not proof
of every provider object or future DDL operation.

## Boundaries and next action

The application schema now exists. Both restricted roles remain NOLOGIN with no
usable password. No identity, approval, patient, profile or session rows were
seeded; only the reviewed migration ledger was populated. No test passwords,
provider login/refresh/logout calls, hook activation, Data API/signup/email change,
real data, paid resource, main merge or application deployment occurred.

The installer was not rerun. Earlier accepted authentication evidence is reused.
The existing physical backup was not restored or independently recovery-tested.

QA owns independent reconciliation of these saved receipts against the approved
package. TL/CORE then own the bounded TLS/application-connection and synthetic
bootstrap procedure, with private credential provisioning separately reviewed.
CORE-06/07/08 and FE-02/03 retain their recorded prerequisites. The phone milestone
is still sign-in, saved server profile, restart persistence, logout and isolation.

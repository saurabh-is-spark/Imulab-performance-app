# CORE-05 actual managed preflight findings

29 September 2026. Project `rmypuzdijophgopiyixy` / imulab-staging is Healthy,
Micro in eu-central-1, inside approved Pro organization jmqomwigqnlmtjjvqwot.
Actual project URL: https://rmypuzdijophgopiyixy.supabase.co. Public signup is
disabled and reload-verified; anonymous sign-in/manual linking remain disabled.
No synthetic identity, application deployment or managed bridge exists yet.

Two read-only catalog transactions ran through the authenticated SQL Editor,
with rollback and a five-second statement timeout. Evidence is
evidence/build-progress/core05-managed-preflight-2026-09-29.json. No provider
rows, password values or secrets were read; no role/grant/migration was changed.

## Observed facts and consequences for dfc9108

- Actual PostgreSQL is **17.6**, not the local PostgreSQL18.4 test server.
- `postgres` is NOSUPERUSER, CREATEROLE, CREATEDB, BYPASSRLS, LOGIN/INHERIT.
  Its bootstrap role is `supabase_admin`; postgres cannot SET that role.
  This corroborates the local installer concern but does not prove what a
  CREATE ROLE/revoke sequence would do on the provider: no such action ran.
- Operator can grant SELECT on the three required Auth columns and can inspect
  password absence. Only privilege booleans were queried, never password values.
- `auth.sessions` belongs to supabase_auth_admin, with RLS enabled, FORCE off
  and zero policies. id/user_id are non-null UUID; created_at is nullable
  timestamptz. Candidate code already denies a null timestamp; add a representative
  local compatibility case without altering provider schema.
- Bridge role and private application schema are absent.
- PUBLIC has public-schema USAGE and database CONNECT/TEMPORARY. These conflict
  with the candidate's existing strict role inventory even without extra explicit
  grants. Do not silently revoke provider-wide privileges or loosen the guard.
- **93** non-system routines grant PUBLIC EXECUTE; all are SECURITY INVOKER.
  Groups: Auth4, postgres-owned extensions48, provider-admin extensions6,
  GraphQL1, Realtime15, Storage19. Zero explicit PUBLIC default-ACL entries does
  not remove implicit routine defaults. SECURITY INVOKER alone is not a proof of
  harmlessness; nested calls and effective data/role authority still matter.

The initial managed compatibility gate is BLOCKED. This is an actual metadata
finding, not a failed installation, successful Auth lifecycle or CORE-05 acceptance.

## Bounded CORE continuation

Use the existing specialist branch/workflow and dfc9108 as the reviewed base.
Reproduce these concrete managed-default/version conditions locally using
synthetic fixtures. Resolve technical feasibility and return the smallest
reviewable local correction/operator proposal that preserves the approved
three-column bridge and runtime's complete separation from bypass/owner authority.
Prefer no provider-wide hardening. Any proposed invoker-routine compatibility or
trusted installer membership treatment must explain the security boundary and
provide adversarial evidence; do not silently turn off inventory checks or admit
an unrestricted function allowlist. TL must review such a proposal centrally.

No managed access is delegated to CORE. Do not create/alter managed roles, grant
rights, install hooks/functions, read data, change identity architecture, alter
routers/shared contracts/providers, start CORE-06/07 or FE-02, or rewrite accepted
migrations. No repeat broad audit. Preserve the fixed MAINTAIN/metadata checks and
the exact existing local privilege restrictions unless a concrete proposed change
is explicitly reviewed by TL. If the selected design cannot meet them, provide
the exact blocking condition and minimal alternatives; do not keep preparing an
unworkable installation script.

TL will independently review the bounded result and present any exact managed
operation for the still-required approval. The user need not choose a database
security implementation without an evidenced technical recommendation.

## Focused feasibility evidence and next boundary

CORE actually started the bounded follow-up, then hit the account usage limit
after 241.619 seconds. It wrote a four-test fixture without changing runtime.
TL independently reviewed and ran it against disposable PostgreSQL 17.6 with the
QA-derived transport guard. One harness error (CREATE DATABASE in a multi-statement
call) was corrected by splitting that setup into two calls. The initial error
is preserved, not counted as a product failure. Final result **4/4 PASS**; source
commit **975adda5c2dd8293b8fec1666cd33142544902fc**, one CORE-owned test file only.
All 75 candidate blobs remain unchanged; no disposable clusters remain.
See evidence/core05-managed-feasibility/summary.json and its execution transcripts.

The null-created_at case already fails safely. The other tests establish that
role-only REVOKE does not subtract PUBLIC rights; an invoker label alone cannot
rule out nested privileged execution; and the non-bootstrap operator's automatic
ADMIN edge survives its ordinary revoke and permits re-granting SET. Only the
simulated bootstrap cleanup removes it. Runtime escalation attempts deny.
These are local reproductions of catalog-observed constraints, not actual managed
role creation or an assertion of what Supabase support will permit.

**The current installer is incompatible with the untouched observed managed
configuration.** No single narrow CREATE ROLE approval alone will unblock it.
Do not ask the user to approve an unusable installation or silently broaden that
approval into provider-wide ACL changes. The next technical input is a supported
provider procedure for bootstrap cleanup and its position on required provider
ACL treatment. The user approved the exact redacted inquiry in CORE05_PROVIDER_QUERY.md;
it is now submitted, with human/AI diagnostic access disabled and no attachments.
Supabase confirmed the ticket was logged; technical response remains pending at
hello@imulab.co. Verbatim submission evidence is in evidence/core05-provider-support/. Vendor confirmation would inform a bounded local proposal,
followed by independent review and a separate exact managed-action approval.
Retained ADMIN, broad PUBLIC revocation and unrestricted invoker allowlists remain
unapproved; no architecture substitution or new contract freeze is made here.

Data API and public signup are disabled. Access-token expiry is saved/reload-
verified at 900 seconds with ECC(P-256) signing. Mail denial remains unverified;
no synthetic Auth operation is released. Current configuration evidence is
in evidence/build-progress/staging-config-2026-09-29.json.

# CORE-05 provider compatibility inquiry — SENT, response pending

29 September 2026. Purpose: obtain a supported managed-PostgreSQL procedure before
requesting any role/grant installation approval. This is an information request,
not permission for Supabase to modify the project. No credentials, Auth rows,
athlete data, billing details, application source or routine bodies are included.
The project reference is nonsecret routing metadata. The user explicitly approved
sending this prepared inquiry on 29 September. TL sent it through the authenticated
Supabase support form and observed “Support request sent”. Support/AI diagnostic
project access was explicitly disabled; no attachments or secrets were supplied.
Replies are directed to hello@imulab.co. No ticket number or technical reply was
displayed. The exact submitted text and verbatim acknowledgment are preserved in
evidence/core05-provider-support/. CORE-05 remains unaccepted.

## Exact submitted message

Subject: Supported least-privilege session-check role on isolated staging

We are assessing isolated staging project rmypuzdijophgopiyixy (Micro, Frankfurt,
PostgreSQL 17.6). No application or session bridge has been installed and we are
not requesting any changes to this project through this support inquiry.

Our Node API needs a private read-only function that checks the verified session
ID and user ID in auth.sessions inside an application transaction. The proposed
function owner is a dedicated NOLOGIN/NOSUPERUSER/NOCREATEROLE/NOCREATEDB/
NOINHERIT/NOREPLICATION role with BYPASSRLS, no password, ownership only of that
function and column SELECT only on auth.sessions.id, user_id and created_at.
The application runtime must have neither bypass nor Auth-table access nor the
ability to assume/administer that owner. Provider tables and RLS policies must
remain unchanged.

Catalog-only preflight shows postgres is not a superuser/bootstrap role; the
bootstrap role is supabase_admin and postgres cannot SET it. In disposable
upstream PostgreSQL 17.6, a matching customer CREATEROLE/BYPASSRLS operator creates
a role with an automatic ADMIN-only membership granted by the bootstrap role.
Its ordinary REVOKE cannot remove that original edge; the edge allows it to
re-grant SET. Our current guard rejects retained memberships after transfer.

1. Does Supabase support creating this exact dedicated owner and completing
   ownership transfer with every temporary membership removed? Please identify
   the supported customer procedure, or whether a Supabase-operated bootstrap
   action is necessary and available. We have not tried managed CREATE/GRANT.

2. PUBLIC currently has public-schema USAGE, database TEMPORARY and EXECUTE on
   93 non-system routines (Auth 4, extensions 54, GraphQL 1, Realtime 15,
   Storage 19), all marked SECURITY INVOKER. PostgreSQL role-only REVOKE does not
   remove PUBLIC permissions. Our strict installer currently rejects these
   effective permissions. Is altering these provider-default ACLs supported and
   durable across provider upgrades, and what functions/features depend on them?
   Please identify any documented supported isolation procedure that avoids
   changing provider-wide ACLs. We will not revoke provider defaults or treat
   SECURITY INVOKER alone as proof of safety without a reviewed solution.

If either restriction is incompatible with a supported managed configuration,
please say so explicitly. A reply will inform a local security/design review;
it does not authorize managed role creation, grants, ACL changes, installation,
data access or deployment. Please do not make project changes.

## How the answer is used

TL/CORE assess the supported procedure against the approved privilege split and
produce the smallest bounded local proposal with adversarial tests. Preserve
runtime isolation, same-transaction session authority and frozen contracts.
Neither a retained ADMIN exception nor broad provider hardening is approved by
sending or receiving this inquiry. Any proposed exception needs explicit review;
managed changes still need an exact separately approved operation. Do not send
repeated queries or provision another project as a workaround.

The provisioned Pro organization continues at the observed current/projected
$25 per billing cycle. No change, cancellation or additional spending is made
while this technical compatibility question is unresolved.

## Approval and response boundary

The user's approval covers this inquiry and minimum nonsecret technical context
only. It excludes project changes, additional privileges, Auth/security settings,
Data API/public signup, extension/function/hook installation, secrets, production,
real-user data, upgrades and additional services. No such action was performed.

A technical response has not yet been received. The submission confirmation is
not a compatibility answer or installation approval. Preserve the complete reply
verbatim as a separate provider evidence file, including its timestamp and ticket/
message identifier when available. Keep TL analysis and proposed implementation
separate from that original. Any proposed project/configuration change must pass
TL review and its specific approval gate before execution. Provider advice alone
cannot accept CORE-05; independent managed compatibility evidence remains required.

30 September follow-up: the authenticated support surface for IMULAB Staging /
imulab-staging showed only a submission form and email response routing. No new
inquiry was submitted and no project settings were changed. The user explicitly
confirmed that no Supabase email had arrived. No technical response or compatibility
evidence is available; do not imply the mailbox was accessed by TL. See
evidence/core05-provider-support/followup-2026-09-30.json.

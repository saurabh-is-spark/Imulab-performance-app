# CORE-05 isolated managed preflight release

29 September 2026. TL selects immutable CORE candidate
`dfc91087b7850244b5203e2448fd77091b2f2e6d` for the next isolated managed
compatibility assessment. Local review passed 92 candidate regression results
and eight independent probe groups; exact evidence is in
CORE05_LOCAL_BRIDGE_REVIEW.md and evidence/core05-bridge-recheck/.

This satisfies the narrow TL candidate-selection gate for provisioning the
already-approved single Supabase staging resource and inspecting its actual
operator/schema capabilities. It is not whole CORE-05 acceptance or a release
for managed installation or application deployment. Candidate code remains on
CORE's branch. No new spending authority is created.

Permitted next actions under STAGING_APPROVAL.md: use the existing IMULABUK
account, organization IMULAB Staging, Pro plan, one imulab-staging Micro project
in eu-central-1; verify the quoted $25 Supabase base and included compute credit,
preserve the spend cap and avoid all add-ons. The overall approved staging base
remains $32/month with the separately gated $7 Render service and Free Expo.
No Render service or initial deployment is released here.

Use provider-native setup and the approved secure operator credential mechanism;
no credentials in chat, repository or evidence. If setup needs user-entered
payment/credential information or an action-time agreement, prepare the exact
form and hand off only that necessary step. Do not invent company billing data.
Keep public signup and application email disabled, with no synthetic account
creation until the mail-denial boundary is verified. No real data is permitted.

After provisioning, collect only nonsecret project/server/schema/operator and
effective-privilege metadata. Do not read provider session rows or password
hashes. Verify the actual non-superuser ownership-transfer/cleanup capability,
PUBLIC/default/routine rights, version compatibility and availability of a
safe password-absence check. Read-only preflight must not invoke migrations or
repair grants. Record actual resource IDs; do not derive guessed endpoints.

Managed CREATE/ALTER ROLE, BYPASSRLS assignment, grants, owner transfers,
PUBLIC/default privilege changes and installation of the private bridge remain
on the explicit approval hold. Present a concrete, feasible, smallest managed
operation after actual capabilities are known. No retained ADMIN exception or
broader runtime authority is approved. No production, main merge, dependent
runtime release, vendor action or Symphony activation follows from this record.

If preflight fails, retain the failure and stop before DDL; do not deploy a demo
fallback. Do not automatically delete the paid resource. Bring any continuing
cost/cleanup choice back with the observed failure and exact consequence.

## Execution state — verified 29 September

Provisioning is complete. The user completed billing and the private database
password handoff. **jmqomwigqnlmtjjvqwot / IMULAB Staging** is Pro with Spend Cap
on; current/projected cost is $25 for September 29–October 29, no settled invoice
verified. **rmypuzdijophgopiyixy / imulab-staging** is Healthy, Micro (t3a.micro),
in eu-central-1 Frankfurt. Actual URL: https://rmypuzdijophgopiyixy.supabase.co.
No other project was created; a separate organization visible in the selector
was not modified. No GitHub repository is connected.

Public signup is disabled and reload-verified. Anonymous sign-in and manual
linking remain disabled. Data API is disabled; automatic table exposure was off
at creation. The selected direct PostgreSQL/Node API architecture does not need
PostgREST exposure. Access-token expiry is saved and reload-verified at 900 seconds;
the current signing algorithm is ECC(P-256). Refresh reuse detection is on with
a 10-second interval. Provider timebox/idle remain 0; application 12-hour/30-minute
checks remain necessary. See evidence/build-progress/staging-config-2026-09-29.json.

No mail-denial hook is installed/verified, synthetic identity created, Auth
lifecycle exercised, runtime credential configuration verified or app deployed.
Public-signup denial alone is not a no-email boundary. No passwords/keys or
provider data were read. No managed role/grant, bridge or provider-owned object
was changed. The dashboard's default project branch label main/PRODUCTION does
not describe IMULAB production or a Git main merge.

Micro is quoted $0.01344/hour (~$10/month), covered by the Pro organization's
included $10 compute credit for this single project. No add-ons or extra resource.
[Compute billing](https://supabase.com/docs/guides/platform/manage-your-usage/compute).

Both checks/core05-managed-inventory.sql and checks/core05-managed-capabilities.sql
ran as actual BEGIN READ ONLY / ROLLBACK catalog queries with five-second limits.
They inspected PostgreSQL 17.6/operator/schema/grant metadata only. Exact results
and SQL hashes are in evidence/build-progress/core05-managed-preflight-2026-09-29.json.
The earlier disposable inventory safety check remains local evidence, separately
recorded in evidence/core05-bridge-recheck/preinstall-inventory-local.json.

**Initial managed preflight is BLOCKED.** The customer operator is not the
bootstrap administrator and cannot SET that role; PUBLIC defaults conflict with
dfc9108's strict inventory. CORE's focused local follow-up reproduces the blockers
on PostgreSQL 17.6 (4/4 tests pass after a test-only setup correction). This is
not managed installation or provider lifecycle acceptance. Preserve the failed
gate; no blind CREATE/GRANT, broad provider-wide revoke or relaxed guard follows.
See CORE05_MANAGED_FINDINGS.md for the bounded resolution and provider inquiry.

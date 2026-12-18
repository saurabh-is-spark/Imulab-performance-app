# Staging application-store installation decision

11 October update: user approval received by the direct “continue” reply to the
specific request. The exact installation and separate read-only verifier passed;
see CORE05_APPLICATION_INSTALL_RESULT.md. No wider permission or activation is
released. The10 October proposal and execution constraints below are retained.

## Exact reviewed package

- CORE `03d7a7f5a4c5072f07cfa093f7862a2842f15590`, integrated `ba6da92`.
- Independent QA `647f57284375805bd5e3f1caaa81f58a3033bf2a`, integrated `0f80e78`.
- Package: `imulab-backend/test/core/sessions/application-install/`.
- `install.sql` SHA-256:
  `6bb4f38786c9b988ff76f22126170807651c029fed4aaa7865002b9cb2bf5a1f`.
- `verify.sql` SHA-256:
  `f284c746688f9535fb4bbf6c152764f558458435af4497e227a4b72f35ce8d37`.
- Expected catalog digest:
  `7248fa89942d082c04df64c57ee59d05e5ef47784077ccb292658791dc76a06b`.

One focused disposable PostgreSQL17.6 packaging test passed. QA independently
reviewed source, exact artifact hashes, permissions and failure containment, with
no blocking finding. TL verified integrated artifacts and all five accepted source
hashes. Existing runtime and provider tests are reused; QA/TL ran no tests again.

## Smallest managed action requiring approval

In the **existing** project `imulab-staging` / `rmypuzdijophgopiyixy`, submit the
exact `install.sql` once through the existing postgres dashboard SQL session,
then run the exact read-only `verify.sql`. The new private `imulab_private` schema
contains the already accepted application migrations0001,0002,0003. Only migration
ledger rows are inserted. No athlete profile, account, approval or session is seeded.

Create `imulab_session_runtime` and `imulab_identity_operator` as **NOLOGIN**, with
no password, bypass, superuser, role-creation, database-creation, replication or
inherit privilege. Apply only the reviewed private application permissions. Runtime
cannot bind identities, change authority or delete immutable history. Operator
cannot approve itself or read sessions. The existing postgres owner retains its
administrative role authority. No other recipient gains access.

This is necessary to place the accepted application store in actual staging.
The schema and role creation are new managed security changes, which the user's
recorded hold reserves for a specific approval. NOLOGIN keeps the roles unusable
for application connections until separately reviewed credential provisioning.

No hook activation, provider-schema change, Data API/signup/email change, password
entry/reset, application deployment, paid resource or production action is included.
The SQL editor's project label may say `main PRODUCTION`; the verified project is
the isolated **imulab-staging** project, not an IMULAB production environment.

## Execution, failure and recovery

TL executes in a single bounded window with no concurrent application deployment.
Verify the exact project URL and artifact hashes immediately beforehand. Use one
unchanged batch on one connection; do not execute selected fragments. Limits:
120-second transaction, 30-second statement, 5-second lock wait, 120-second idle
transaction. All new DDL/roles/grants and proof checks precede one final COMMIT.

The existing application store is empty. TL accepts transactional rollback as the
primary containment for this inert, additive installation. The visible04:12UTC
physical backup is fallback availability evidence only, not a tested/current
restore point or satisfaction of production recovery targets. Do not automatically
restore the whole project and overwrite newer Auth state if installation fails.

On a pre-COMMIT failure, same-connection ROLLBACK is included where available;
otherwise the bounded transaction expires or disconnects. Capture the fixed error
without modifying provider triggers or widening permissions. If commit outcome is
uncertain, perform only read-only reconciliation. Never blindly rerun, drop schema,
drop roles, alter the proof or reset the project. A committed matching store stays
inactive; any later repair needs TL review.

After acknowledged completion, run the separate verifier. Its successful receipt
and final batch outcome are required before calling installation complete. Vendor
DDL-trigger compatibility will be observed here for the first time; local sentinels
did not establish it. An unexpected result is a stop condition, not a waiver.

Whole CORE-05, TLS-backed application connections, controlled synthetic bootstrap,
CORE-06/07/08 and FE-02/03, and physical-phone acceptance remain separate work.
The accepted login/refresh/logout/source evidence does not need repeating for
this installation. No user passwords or keys are needed for this step.

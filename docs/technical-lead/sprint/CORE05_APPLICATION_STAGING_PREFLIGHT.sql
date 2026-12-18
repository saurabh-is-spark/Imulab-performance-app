-- Read-only application-store inventory for the existing IMULAB staging project.
-- Target must be verified as rmypuzdijophgopiyixy before execution.
-- No patient/user rows, credentials, provider-owned schema changes or mutations.
-- This is not an installation script or permission to install the candidate.
BEGIN TRANSACTION READ ONLY;

SELECT current_database() AS database_name,
       current_setting('server_version_num')::integer AS server_version_num,
       current_user AS inspection_role;

SELECT n.nspname AS schema_name, pg_get_userbyid(n.nspowner) AS owner,
       n.nspacl::text AS schema_acl
FROM pg_namespace n
WHERE n.nspname IN ('imulab_private', 'imulab_staging_session_claims')
ORDER BY n.nspname;

SELECT c.relname AS table_name, pg_get_userbyid(c.relowner) AS owner,
       c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced,
       c.relacl::text AS table_acl
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'imulab_private' AND c.relkind IN ('r', 'p')
ORDER BY c.relname;

SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolinherit,
       rolreplication, rolbypassrls, rolcanlogin,
       EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member = r.oid) AS has_membership
FROM pg_roles r
WHERE rolname IN ('imulab_session_runtime', 'imulab_identity_operator')
ORDER BY rolname;

SELECT to_regclass('imulab_private.schema_migrations') IS NOT NULL AS ledger_exists;
-- If present, TL separately reads version/name/checksum from this exact ledger.
-- Stop before any managed change on an unexpected schema, role or server feature.
COMMIT;

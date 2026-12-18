-- Catalog metadata only; no Auth rows, passwords, settings mutations or DDL.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SELECT jsonb_build_object(
  'operator', current_user,
  'server_version', current_setting('server_version_num'),
  'new_schema_absent', to_regnamespace('imulab_staging_controls') IS NULL,
  'roles', (SELECT jsonb_agg(to_jsonb(r)) FROM (
    SELECT rolname, rolsuper, rolcreaterole, rolcreatedb, rolcanlogin, rolbypassrls
    FROM pg_catalog.pg_roles
    WHERE rolname IN (current_user, 'supabase_auth_admin', 'anon', 'authenticated')
    ORDER BY rolname) r),
  'operator_defaults', (SELECT COALESCE(jsonb_agg(to_jsonb(d)), '[]'::jsonb) FROM (
    SELECT a.defaclobjtype AS object_type, COALESCE(n.nspname, '(global)') AS namespace,
      CASE WHEN x.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(x.grantee) END AS grantee,
      x.privilege_type, x.is_grantable
    FROM pg_catalog.pg_default_acl a
    LEFT JOIN pg_catalog.pg_namespace n ON n.oid = a.defaclnamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(a.defaclacl) x
    WHERE a.defaclrole = current_user::regrole AND a.defaclobjtype IN ('f', 'n')
    ORDER BY object_type, namespace, grantee, privilege_type) d),
  'role_edges', (SELECT COALESCE(jsonb_agg(to_jsonb(e)), '[]'::jsonb) FROM (
    SELECT g.rolname AS granted_role, r.rolname AS member_role,
      m.admin_option, m.inherit_option, m.set_option
    FROM pg_catalog.pg_auth_members m
    JOIN pg_catalog.pg_roles g ON g.oid = m.roleid
    JOIN pg_catalog.pg_roles r ON r.oid = m.member
    WHERE g.rolname IN (current_user, 'supabase_auth_admin')
       OR r.rolname IN (current_user, 'supabase_auth_admin')
    ORDER BY granted_role, member_role) e)
) AS preflight;
ROLLBACK;

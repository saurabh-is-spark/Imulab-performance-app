-- Read-only catalog inspection. No Auth rows, credentials, grants or DDL.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SET LOCAL search_path = pg_catalog;
SELECT jsonb_build_object(
  'observed_at', clock_timestamp(),
  'operator', current_user, 'session_user', session_user,
  'server_version', current_setting('server_version_num'),
  'candidate_schema_absent', to_regnamespace('imulab_staging_session_claims') IS NULL,
  'roles', (SELECT jsonb_agg(to_jsonb(r)) FROM (
    SELECT rolname, rolsuper, rolcreaterole, rolcreatedb, rolbypassrls, rolcanlogin, rolinherit
    FROM pg_roles WHERE rolname IN ('postgres','supabase_admin','supabase_auth_admin',
      'anon','authenticated','service_role','authenticator') ORDER BY rolname) r),
  'role_edges', (SELECT coalesce(jsonb_agg(to_jsonb(e)), '[]'::jsonb) FROM (
    SELECT g.rolname AS granted_role, r.rolname AS member_role,
      m.admin_option, m.inherit_option, m.set_option
    FROM pg_auth_members m JOIN pg_roles g ON g.oid=m.roleid
    JOIN pg_roles r ON r.oid=m.member
    WHERE g.rolname IN ('postgres','supabase_auth_admin')
      OR r.rolname IN ('postgres','supabase_auth_admin')
    ORDER BY granted_role, member_role) e),
  'source', (SELECT jsonb_build_object('schema_owner',pg_get_userbyid(n.nspowner),
    'table_owner',pg_get_userbyid(c.relowner),'kind',c.relkind,'persistence',c.relpersistence,
    'rls',c.relrowsecurity,'force_rls',c.relforcerowsecurity,
    'policies',(SELECT count(*) FROM pg_policy WHERE polrelid=c.oid))
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='auth' AND c.relname='sessions'),
  'columns', (SELECT jsonb_agg(to_jsonb(a)) FROM (
    SELECT attname,format_type(atttypid,atttypmod) AS type,attnotnull,attgenerated,attidentity
    FROM pg_attribute WHERE attrelid=to_regclass('auth.sessions')
      AND NOT attisdropped AND attname IN ('id','user_id','created_at') ORDER BY attname) a),
  'indexes', (SELECT jsonb_agg(to_jsonb(i)) FROM (
    SELECT indisunique,indisvalid,indisready,indnkeyatts,indkey::text,
      indpred IS NULL AS no_predicate,indexprs IS NULL AS no_expression
    FROM pg_index WHERE indrelid=to_regclass('auth.sessions')) i),
  'auth_existing_reads', jsonb_build_object(
    'schema_usage',has_schema_privilege('supabase_auth_admin','auth','USAGE'),
    'id',has_column_privilege('supabase_auth_admin','auth.sessions','id','SELECT'),
    'user_id',has_column_privilege('supabase_auth_admin','auth.sessions','user_id','SELECT'),
    'created_at',has_column_privilege('supabase_auth_admin','auth.sessions','created_at','SELECT')),
  'operator_defaults', (SELECT coalesce(jsonb_agg(to_jsonb(d)), '[]'::jsonb) FROM (
    SELECT a.defaclobjtype AS type,coalesce(n.nspname,'(global)') AS namespace,
      pg_get_userbyid(x.grantor) AS grantor,
      CASE WHEN x.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(x.grantee) END AS grantee,
      x.privilege_type,x.is_grantable
    FROM pg_default_acl a LEFT JOIN pg_namespace n ON n.oid=a.defaclnamespace
    CROSS JOIN LATERAL aclexplode(a.defaclacl) x
    WHERE a.defaclrole='postgres'::regrole AND a.defaclobjtype IN ('f','n')
    ORDER BY type,namespace,grantee,x.privilege_type) d)
) AS catalog;
ROLLBACK;

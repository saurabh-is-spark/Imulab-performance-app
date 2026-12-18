-- Read-only post-install metadata and constant-result check; no Auth rows.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SELECT jsonb_build_object(
  'operator', current_user,
  'schema_owner', pg_catalog.pg_get_userbyid(n.nspowner),
  'function_owner', pg_catalog.pg_get_userbyid(p.proowner),
  'security_definer', p.prosecdef,
  'volatility', p.provolatile,
  'settings', p.proconfig,
  'function_source', p.prosrc,
  'schema_acl', n.nspacl::text,
  'function_acl', p.proacl::text,
  'effective_roles', (SELECT jsonb_agg(jsonb_build_object(
    'role', r.rolname,
    'schema_usage', pg_catalog.has_schema_privilege(r.oid, n.oid, 'USAGE'),
    'schema_create', pg_catalog.has_schema_privilege(r.oid, n.oid, 'CREATE'),
    'execute', pg_catalog.has_function_privilege(r.oid, p.oid, 'EXECUTE'),
    'execute_grant_option', pg_catalog.has_function_privilege(r.oid, p.oid, 'EXECUTE WITH GRANT OPTION')
  ) ORDER BY r.rolname) FROM pg_catalog.pg_roles r
  WHERE pg_catalog.has_schema_privilege(r.oid, n.oid, 'USAGE')
     OR pg_catalog.has_function_privilege(r.oid, p.oid, 'EXECUTE')),
  'constant_null_result', imulab_staging_controls.deny_auth_email(NULL),
  'constant_synthetic_result', imulab_staging_controls.deny_auth_email('{"synthetic":true}'::jsonb)
) AS verification
FROM pg_catalog.pg_proc p
JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'imulab_staging_controls' AND p.proname = 'deny_auth_email'
  AND pg_catalog.pg_get_function_identity_arguments(p.oid) = 'event jsonb';
ROLLBACK;

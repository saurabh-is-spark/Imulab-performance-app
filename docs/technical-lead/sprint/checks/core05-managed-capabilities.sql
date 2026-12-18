BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SELECT jsonb_build_object(
  'postgresIsBootstrapRole', (SELECT oid = 10 FROM pg_catalog.pg_roles WHERE rolname = current_user),
  'bootstrapRoleName', (SELECT rolname FROM pg_catalog.pg_roles WHERE oid = 10),
  'operatorCanSetProviderAdmin', pg_catalog.pg_has_role(current_user, 'supabase_admin', 'SET'),
  'operatorCanGrantSessionColumns', (SELECT jsonb_object_agg(name, pg_catalog.has_column_privilege(current_user, 'auth.sessions', name, 'SELECT WITH GRANT OPTION')) FROM unnest(ARRAY['id','user_id','created_at']) AS name),
  'publicRoutineGroups', (SELECT jsonb_agg(to_jsonb(grouped)) FROM (
    SELECT namespace.nspname AS schema, owner.rolname AS owner, routine.prosecdef AS security_definer,
      count(*) AS routines, jsonb_agg(routine.proname ORDER BY routine.proname) AS names
    FROM pg_catalog.pg_proc routine
    JOIN pg_catalog.pg_namespace namespace ON namespace.oid = routine.pronamespace
    JOIN pg_catalog.pg_roles owner ON owner.oid = routine.proowner
    WHERE namespace.nspname NOT IN ('pg_catalog','information_schema') AND namespace.nspname NOT LIKE 'pg_toast%'
      AND EXISTS (SELECT 1 FROM pg_catalog.aclexplode(coalesce(routine.proacl, pg_catalog.acldefault('f', routine.proowner))) permission
        WHERE permission.grantee = 0 AND permission.privilege_type = 'EXECUTE')
    GROUP BY namespace.nspname, owner.rolname, routine.prosecdef
    ORDER BY namespace.nspname, owner.rolname, routine.prosecdef
  ) grouped)
) AS core05_operator_capabilities;
ROLLBACK;

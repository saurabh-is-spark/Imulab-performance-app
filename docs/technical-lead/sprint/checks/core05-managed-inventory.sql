-- CORE-05 pre-installation metadata only. Run against the approved staging
-- project as its existing operator. Never run migrations or grant repairs here.
-- No Auth rows, password values, function bodies, keys or connection strings.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SELECT pg_catalog.jsonb_build_object(
  'transactionReadOnly', pg_catalog.current_setting('transaction_read_only'),
  'serverVersion', pg_catalog.current_setting('server_version'),
  'serverVersionNumber', pg_catalog.current_setting('server_version_num'),
  'sessionUser', session_user,
  'currentUser', current_user,
  'operator', (SELECT pg_catalog.jsonb_build_object(
    'superuser', rolsuper, 'createRole', rolcreaterole, 'createDatabase', rolcreatedb,
    'bypassRls', rolbypassrls, 'inherit', rolinherit, 'login', rolcanlogin)
    FROM pg_catalog.pg_roles WHERE rolname = current_user),
  'canInspectPasswordAbsence', pg_catalog.has_column_privilege(
    current_user, 'pg_catalog.pg_authid', 'rolpassword', 'SELECT'),
  'authSessions', (SELECT pg_catalog.jsonb_build_object(
    'kind', relation.relkind, 'owner', owner.rolname,
    'rowSecurity', relation.relrowsecurity, 'forceRowSecurity', relation.relforcerowsecurity,
    'requiredColumns', (SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'name', attribute.attname, 'type', pg_catalog.format_type(attribute.atttypid, attribute.atttypmod),
      'notNull', attribute.attnotnull) ORDER BY attribute.attname)
      FROM pg_catalog.pg_attribute AS attribute
      WHERE attribute.attrelid = relation.oid AND attribute.attnum > 0
        AND NOT attribute.attisdropped AND attribute.attname IN ('id', 'user_id', 'created_at')),
    'policyCount', (SELECT count(*) FROM pg_catalog.pg_policy WHERE polrelid = relation.oid))
    FROM pg_catalog.pg_class AS relation JOIN pg_catalog.pg_roles AS owner ON owner.oid = relation.relowner
    WHERE relation.oid = pg_catalog.to_regclass('auth.sessions')),
  'bridgeRole', (SELECT pg_catalog.jsonb_build_object(
    'superuser', rolsuper, 'createRole', rolcreaterole, 'createDatabase', rolcreatedb,
    'bypassRls', rolbypassrls, 'inherit', rolinherit, 'login', rolcanlogin)
    FROM pg_catalog.pg_roles WHERE rolname = 'imulab_session_bridge'),
  'operatorOrBridgeMemberships', (SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'role', parent.rolname, 'member', member.rolname, 'grantor', grantor.rolname,
    'admin', edge.admin_option, 'inherit', edge.inherit_option, 'set', edge.set_option)
    ORDER BY parent.rolname, member.rolname, grantor.rolname), '[]'::jsonb)
    FROM pg_catalog.pg_auth_members AS edge
    JOIN pg_catalog.pg_roles AS parent ON parent.oid = edge.roleid
    JOIN pg_catalog.pg_roles AS member ON member.oid = edge.member
    JOIN pg_catalog.pg_roles AS grantor ON grantor.oid = edge.grantor
    WHERE parent.rolname IN (current_user, 'imulab_session_bridge')
       OR member.rolname IN (current_user, 'imulab_session_bridge')),
  'publicSchemaPrivileges', (SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'schema', namespace.nspname, 'privilege', permission.privilege_type,
    'grantable', permission.is_grantable) ORDER BY namespace.nspname, permission.privilege_type), '[]'::jsonb)
    FROM pg_catalog.pg_namespace AS namespace,
      LATERAL pg_catalog.aclexplode(coalesce(namespace.nspacl, pg_catalog.acldefault('n', namespace.nspowner))) AS permission
    WHERE permission.grantee = 0 AND namespace.nspname NOT IN ('pg_catalog', 'information_schema')
      AND namespace.nspname NOT LIKE 'pg_toast%' AND namespace.nspname NOT LIKE 'pg_temp%'),
  'publicDatabasePrivileges', (SELECT coalesce(pg_catalog.jsonb_agg(permission.privilege_type ORDER BY permission.privilege_type), '[]'::jsonb)
    FROM pg_catalog.pg_database AS database,
      LATERAL pg_catalog.aclexplode(coalesce(database.datacl, pg_catalog.acldefault('d', database.datdba))) AS permission
    WHERE database.datname = pg_catalog.current_database() AND permission.grantee = 0),
  'publicExecutableNonSystemRoutineCount', (SELECT count(DISTINCT routine.oid)
    FROM pg_catalog.pg_proc AS routine JOIN pg_catalog.pg_namespace AS namespace ON namespace.oid = routine.pronamespace,
      LATERAL pg_catalog.aclexplode(coalesce(routine.proacl, pg_catalog.acldefault('f', routine.proowner))) AS permission
    WHERE permission.grantee = 0 AND permission.privilege_type = 'EXECUTE'
      AND namespace.nspname NOT IN ('pg_catalog', 'information_schema') AND namespace.nspname NOT LIKE 'pg_toast%'),
  'explicitPublicDefaultPrivilegeCount', (SELECT count(*)
    FROM pg_catalog.pg_default_acl AS defaults, LATERAL pg_catalog.aclexplode(defaults.defaclacl) AS permission
    WHERE permission.grantee = 0),
  'privateSchemaPresent', pg_catalog.to_regnamespace('imulab_private') IS NOT NULL,
  'extensions', (SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'name', extname, 'version', extversion) ORDER BY extname), '[]'::jsonb) FROM pg_catalog.pg_extension)
) AS core05_preinstall_inventory;
ROLLBACK;

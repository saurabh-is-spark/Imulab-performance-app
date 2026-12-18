BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SET LOCAL search_path = pg_catalog;
DO $preflight$
DECLARE
  operator_oid oid := 'postgres'::regrole::oid;
  auth_oid oid := 'supabase_auth_admin'::regrole::oid;
  source_oid oid := to_regclass('auth.sessions');
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres'
    OR current_setting('server_version_num') <> '170006' THEN
    RAISE EXCEPTION 'Reviewed postgres operator and PostgreSQL 17.6 required' USING ERRCODE = '55000';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE oid=operator_oid
    AND NOT rolsuper AND rolcreaterole AND rolcreatedb AND rolbypassrls AND rolcanlogin AND rolinherit)
    OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE oid=auth_oid
      AND NOT rolsuper AND rolcreaterole AND NOT rolcreatedb AND NOT rolbypassrls AND rolcanlogin AND NOT rolinherit)
    OR EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname IN ('anon','authenticated','service_role','authenticator')
      AND (rolsuper OR rolcreaterole OR rolcreatedb OR rolbypassrls<>(rolname='service_role')
        OR rolcanlogin<>(rolname='authenticator') OR rolinherit<>(rolname<>'authenticator')))
    OR (SELECT count(*) FROM pg_catalog.pg_roles WHERE rolname IN ('anon','authenticated','service_role','authenticator')) <> 4 THEN
    RAISE EXCEPTION 'Unexpected reviewed role attributes' USING ERRCODE = '55000';
  END IF;
  IF (SELECT count(*) FROM pg_catalog.pg_roles
    WHERE rolname IN ('supabase_etl_admin','supabase_read_only_user')) <> 2
    OR EXISTS (SELECT 1 FROM pg_catalog.pg_roles AS provider
      WHERE provider.rolname IN ('supabase_etl_admin','supabase_read_only_user')
        AND (provider.rolsuper OR provider.rolcreaterole OR NOT provider.rolcanlogin
          OR NOT provider.rolbypassrls OR NOT provider.rolinherit
          OR NOT pg_catalog.pg_has_role(provider.oid,'pg_read_all_data','MEMBER')
          OR pg_catalog.pg_has_role(provider.oid,'pg_write_all_data','MEMBER'))) THEN
    RAISE EXCEPTION 'Observed provider administrative role shape changed' USING ERRCODE = '55000';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles AS candidate
    WHERE NOT candidate.rolsuper AND candidate.oid NOT IN (operator_oid,auth_oid)
      AND (pg_catalog.pg_has_role(candidate.oid,operator_oid,'MEMBER')
        OR pg_catalog.pg_has_role(candidate.oid,auth_oid,'MEMBER')
        OR (candidate.rolname NOT IN ('pg_read_all_data','pg_write_all_data','supabase_etl_admin','supabase_read_only_user')
          AND (pg_catalog.pg_has_role(candidate.oid,'pg_read_all_data','MEMBER')
            OR pg_catalog.pg_has_role(candidate.oid,'pg_write_all_data','MEMBER')))
        OR (candidate.rolname<>'supabase_etl_admin' AND pg_catalog.pg_has_role(candidate.oid,'supabase_etl_admin','MEMBER'))
        OR (candidate.rolname<>'supabase_read_only_user' AND pg_catalog.pg_has_role(candidate.oid,'supabase_read_only_user','MEMBER'))
        OR EXISTS (SELECT 1 FROM pg_catalog.pg_roles AS root WHERE root.rolsuper
          AND pg_catalog.pg_has_role(candidate.oid,root.oid,'MEMBER'))))
    OR pg_catalog.pg_has_role(auth_oid,operator_oid,'MEMBER') THEN
    RAISE EXCEPTION 'Unexpected membership into hook owner or Auth role' USING ERRCODE = '55000';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_namespace AS namespace
    JOIN pg_catalog.pg_roles AS owner ON owner.oid=namespace.nspowner
    WHERE namespace.nspname='auth' AND owner.rolname='supabase_admin' AND owner.rolsuper)
    OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class WHERE oid=source_oid
      AND relkind='r' AND relpersistence='p' AND relowner=auth_oid AND relrowsecurity AND NOT relforcerowsecurity)
    OR EXISTS (SELECT 1 FROM pg_catalog.pg_policy WHERE polrelid=source_oid) THEN
    RAISE EXCEPTION 'Unexpected Auth source schema, owner or RLS shape' USING ERRCODE = '55000';
  END IF;
  IF (SELECT count(*) FROM pg_catalog.pg_attribute WHERE attrelid=source_oid AND NOT attisdropped
    AND ((attname='id' AND atttypid='uuid'::regtype AND attnotnull)
      OR (attname='user_id' AND atttypid='uuid'::regtype AND attnotnull)
      OR (attname='created_at' AND atttypid='timestamptz'::regtype AND NOT attnotnull))
    AND attgenerated='' AND attidentity='' AND atttypmod=-1) <> 3
    OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_index AS index
      WHERE index.indrelid=source_oid AND index.indisunique AND index.indisvalid AND index.indisready
        AND index.indnkeyatts=1 AND index.indpred IS NULL AND index.indexprs IS NULL
        AND index.indkey[0]=(SELECT attnum FROM pg_catalog.pg_attribute WHERE attrelid=source_oid AND attname='id'))
    OR NOT pg_catalog.has_schema_privilege(auth_oid,'auth','USAGE')
    OR NOT pg_catalog.has_column_privilege(auth_oid,source_oid,'id','SELECT')
    OR NOT pg_catalog.has_column_privilege(auth_oid,source_oid,'user_id','SELECT')
    OR NOT pg_catalog.has_column_privilege(auth_oid,source_oid,'created_at','SELECT') THEN
    RAISE EXCEPTION 'Unexpected Auth source columns or existing read authority' USING ERRCODE = '55000';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_default_acl AS defaults
    CROSS JOIN LATERAL pg_catalog.aclexplode(defaults.defaclacl) AS access
    WHERE defaults.defaclrole=operator_oid AND defaults.defaclobjtype IN ('f','n')
      AND (defaults.defaclnamespace=0 OR defaults.defaclnamespace=coalesce(to_regnamespace('imulab_staging_session_claims')::oid,0::oid))
      AND (access.grantor<>operator_oid
        OR (access.grantee<>operator_oid AND NOT (defaults.defaclobjtype='f'
          AND access.grantee=0 AND access.privilege_type='EXECUTE' AND NOT access.is_grantable)))) THEN
    RAISE EXCEPTION 'Unexpected operator defaults; do not repair global defaults' USING ERRCODE = '55000';
  END IF;
END
$preflight$;
DO $verify$
DECLARE
  namespace_oid oid := to_regnamespace('imulab_staging_session_claims');
  function_oid oid := to_regprocedure('imulab_staging_session_claims.custom_access_token_hook(jsonb)');
  operator_oid oid := 'postgres'::regrole::oid;
  auth_oid oid := 'supabase_auth_admin'::regrole::oid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_namespace WHERE oid=namespace_oid AND nspowner=operator_oid)
    OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc
      WHERE oid=function_oid AND proowner=operator_oid AND pronamespace=namespace_oid
        AND proname='custom_access_token_hook' AND prolang=(SELECT oid FROM pg_catalog.pg_language WHERE lanname='plpgsql')
        AND prokind='f' AND NOT prosecdef AND NOT proleakproof AND NOT proisstrict AND NOT proretset
        AND provolatile='v' AND proparallel='u' AND pronargs=1 AND pronargdefaults=0
        AND proargtypes='3802'::oidvector AND prorettype='jsonb'::regtype
        AND proargnames=ARRAY['event']::text[] AND proallargtypes IS NULL AND proargmodes IS NULL
        AND proconfig=ARRAY['search_path=pg_catalog']::text[] AND prosupport=0
        AND pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(prosrc,'UTF8')),'hex')='52295ab0119ce9459fe70b8843ec7a83cfdf1ed441f3a8e13c78ccfdd0e03046') THEN
    RAISE EXCEPTION 'Hook source, signature, configuration or owner differs from reviewed package' USING ERRCODE = '55000';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_depend
    WHERE refclassid='pg_namespace'::regclass AND refobjid=namespace_oid
      AND NOT (classid='pg_proc'::regclass AND objid=function_oid AND objsubid=0))
    OR EXISTS (SELECT 1 FROM pg_catalog.pg_depend
      WHERE refclassid='pg_proc'::regclass AND refobjid=function_oid)
    OR EXISTS (SELECT 1 FROM pg_catalog.pg_depend
      WHERE classid='pg_proc'::regclass AND objid=function_oid AND deptype='e') THEN
    RAISE EXCEPTION 'Unexpected schema objects or hook dependencies; no CASCADE permitted' USING ERRCODE = '55000';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_namespace AS namespace,
    LATERAL pg_catalog.aclexplode(namespace.nspacl) AS access
    WHERE namespace.oid=namespace_oid AND (access.grantor<>operator_oid
      OR access.grantee NOT IN (operator_oid,auth_oid)
      OR (access.grantee=auth_oid AND (access.privilege_type<>'USAGE' OR access.is_grantable))))
    OR EXISTS (SELECT 1 FROM pg_catalog.pg_proc AS routine,
      LATERAL pg_catalog.aclexplode(routine.proacl) AS access
      WHERE routine.oid=function_oid AND (access.grantor<>operator_oid
        OR access.grantee NOT IN (operator_oid,auth_oid)
        OR (access.grantee=auth_oid AND (access.privilege_type<>'EXECUTE' OR access.is_grantable))))
    OR NOT pg_catalog.has_schema_privilege(auth_oid,namespace_oid,'USAGE')
    OR pg_catalog.has_schema_privilege(auth_oid,namespace_oid,'CREATE')
    OR NOT pg_catalog.has_function_privilege(auth_oid,function_oid,'EXECUTE')
    OR EXISTS (SELECT 1 FROM pg_catalog.pg_roles AS candidate
      WHERE NOT candidate.rolsuper AND candidate.oid NOT IN (operator_oid,auth_oid)
        AND ((candidate.rolname NOT IN ('pg_read_all_data','pg_write_all_data','supabase_etl_admin','supabase_read_only_user')
            AND pg_catalog.has_schema_privilege(candidate.oid,namespace_oid,'USAGE'))
          OR pg_catalog.has_schema_privilege(candidate.oid,namespace_oid,'CREATE')
          OR pg_catalog.has_function_privilege(candidate.oid,function_oid,'EXECUTE'))) THEN
    RAISE EXCEPTION 'Unexpected direct or effective hook privileges' USING ERRCODE = '55000';
  END IF;
END
$verify$;
SELECT 'CANDIDATE_OBJECTS_MATCH_NOT_MANAGED_PROOF' AS package_status,
  pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(prosrc,'UTF8')),'hex') AS hook_body_sha256
  FROM pg_catalog.pg_proc WHERE oid='imulab_staging_session_claims.custom_access_token_hook(jsonb)'::regprocedure;
ROLLBACK;

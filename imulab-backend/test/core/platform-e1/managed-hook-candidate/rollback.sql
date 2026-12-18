BEGIN;
SET LOCAL statement_timeout = '5s';
SET LOCAL lock_timeout = '2s';
SET LOCAL search_path = pg_catalog;
DO $rollback_gate$
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres'
    OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname='postgres' AND NOT rolsuper AND rolcanlogin)
    OR current_setting('imulab.session_claims_disabled_ack',true) IS DISTINCT FROM 'rmypuzdijophgopiyixy:disabled-reviewed' THEN
    RAISE EXCEPTION 'Reviewed postgres operator must first verify dashboard token hook disabled' USING ERRCODE = '55000';
  END IF;
END
$rollback_gate$;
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
DROP FUNCTION imulab_staging_session_claims.custom_access_token_hook(jsonb) RESTRICT;
DROP SCHEMA imulab_staging_session_claims RESTRICT;
COMMIT;

-- REVIEW CANDIDATE ONLY: not a runtime migration or managed installation record.
-- Single approved synthetic project: rmypuzdijophgopiyixy.
-- Creates only an IMULAB-owned schema and a constant, non-definer hook.
-- Deliberately not CREATE OR REPLACE / IF NOT EXISTS: unexpected state must fail.
BEGIN;
SET LOCAL statement_timeout = '5s';
SET LOCAL lock_timeout = '2s';

CREATE SCHEMA imulab_staging_controls;
REVOKE ALL ON SCHEMA imulab_staging_controls FROM PUBLIC, anon, authenticated;

CREATE FUNCTION imulab_staging_controls.deny_auth_email(event jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $hook$
  SELECT '{"error":{"http_code":403,"message":"Email delivery is disabled in synthetic staging."}}'::jsonb;
$hook$;

REVOKE ALL ON FUNCTION imulab_staging_controls.deny_auth_email(jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA imulab_staging_controls TO supabase_auth_admin;
GRANT EXECUTE ON FUNCTION imulab_staging_controls.deny_auth_email(jsonb)
  TO supabase_auth_admin;

-- Fail the entire installation if operator default privileges exposed either
-- new object to another role. Do not repair any global/provider defaults.
DO $verify$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_namespace n,
      LATERAL pg_catalog.aclexplode(n.nspacl) a
    WHERE n.nspname = 'imulab_staging_controls'
      AND (a.grantee NOT IN (n.nspowner, 'supabase_auth_admin'::regrole::oid)
        OR (a.grantee = 'supabase_auth_admin'::regrole::oid
          AND (a.privilege_type <> 'USAGE' OR a.is_grantable)))
  ) OR EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
      JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace,
      LATERAL pg_catalog.aclexplode(p.proacl) a
    WHERE n.nspname = 'imulab_staging_controls'
      AND (a.grantee NOT IN (p.proowner, 'supabase_auth_admin'::regrole::oid)
        OR (a.grantee = 'supabase_auth_admin'::regrole::oid
          AND (a.privilege_type <> 'EXECUTE' OR a.is_grantable)))
  ) THEN
    RAISE EXCEPTION 'Unexpected staging hook object privileges';
  END IF;
END;
$verify$;
COMMIT;

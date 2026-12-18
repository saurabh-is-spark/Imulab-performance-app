-- Profile milestone Operation 2 read-only inventory. Run before and after the run. Changes nothing.
BEGIN READ ONLY;
SET LOCAL statement_timeout='5000ms';
SET LOCAL transaction_timeout='15000ms';
SET LOCAL search_path=pg_catalog;
SELECT set_config('imulab.environment','staging',true),set_config('imulab.principal_id','application-inventory',true);

DO $context$
BEGIN
  IF current_user<>'postgres' OR current_database()<>'postgres' OR current_setting('server_version_num')<>'170006' THEN
    RAISE EXCEPTION 'OP2_INVENTORY_TARGET_MISMATCH';
  END IF;
END $context$;

WITH athletes(label,subject_id,external_subject) AS (VALUES
  ('A','e1-app-client-a-v1','d9cba130-64e3-4a90-87c1-70a362e0b3d6'::uuid),
  ('B','e1-app-client-b-v1','df80f9df-efc7-4500-99af-b558ce200f65'::uuid))
SELECT jsonb_build_object(
  'schemaVersion','profile-operation2-inventory-v1',
  'observed_at',clock_timestamp(),
  'ledger_versions',(SELECT jsonb_agg(version ORDER BY version) FROM imulab_private.schema_migrations),
  'hook_body_sha256',(SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc
    WHERE oid='imulab_staging_session_claims.custom_access_token_hook(jsonb)'::regprocedure),
  'hook_enabled','DASHBOARD_RECEIPT_REQUIRED',
  'restricted_connections',(SELECT count(*) FROM pg_stat_activity WHERE usename IN ('imulab_session_runtime','imulab_identity_operator')),
  'restricted_locks',(SELECT count(*) FROM pg_locks JOIN pg_stat_activity ON pg_locks.pid=pg_stat_activity.pid
    WHERE usename IN ('imulab_session_runtime','imulab_identity_operator')),
  'guard_locks',(SELECT count(*) FROM pg_locks WHERE locktype='advisory' AND classid=19482026 AND objid=5 AND objsubid=2),
  'roles',(SELECT jsonb_agg(jsonb_build_object('name',rolname,'login',rolcanlogin,'expired',rolvaliduntil='-infinity'::timestamptz,
    'super',rolsuper,'createdb',rolcreatedb,'createrole',rolcreaterole,'inherit',rolinherit,'replication',rolreplication,'bypassrls',rolbypassrls)
    ORDER BY rolname) FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator')),
  'athletes',(SELECT jsonb_object_agg(label,jsonb_build_object(
    'provider_user_ok',(SELECT count(*) FROM auth.users u WHERE u.id=external_subject AND u.email_confirmed_at IS NOT NULL
      AND (u.banned_until IS NULL OR u.banned_until<now()) AND u.deleted_at IS NULL),
    'provider_sessions',(SELECT count(*) FROM auth.sessions s WHERE s.user_id=external_subject),
    'fence',(SELECT revision FROM imulab_private.fences f WHERE f.environment='staging' AND f.id='identity:'||subject_id AND f.enabled),
    'capabilities',(SELECT coalesce(jsonb_agg(capability ORDER BY capability),'[]') FROM imulab_private.identity_capabilities c WHERE c.environment='staging' AND c.subject_id=athletes.subject_id),
    'assignments',(SELECT count(*) FROM imulab_private.identity_assignments x WHERE x.environment='staging' AND x.subject_id=athletes.subject_id),
    'sessions',(SELECT count(*) FROM imulab_private.identity_sessions i WHERE i.environment='staging' AND i.subject_id=athletes.subject_id),
    'active_sessions',(SELECT count(*) FROM imulab_private.identity_sessions i WHERE i.environment='staging' AND i.subject_id=athletes.subject_id AND i.revoked_at IS NULL),
    'profile_revision',(SELECT coalesce(max(p.revision),0) FROM imulab_private.athlete_profiles p WHERE p.environment='staging' AND p.id=athletes.subject_id),
    'profile_history',(SELECT count(*) FROM imulab_private.record_history h WHERE h.environment='staging' AND h.collection='athlete_profiles' AND h.id=athletes.subject_id),
    'session_states',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',i.session_id,'revoked',i.revoked_at,'reason',i.revocation_reason) ORDER BY i.session_id),'[]')
      FROM imulab_private.identity_sessions i WHERE i.environment='staging' AND i.subject_id=athletes.subject_id),
    'identity_audits',(SELECT coalesce(jsonb_object_agg(action,total),'{}') FROM (SELECT a.action,count(*) AS total FROM imulab_private.identity_audit a
      WHERE a.environment='staging' AND a.subject_id=athletes.subject_id GROUP BY a.action) counts),
    'cleanup',(SELECT coalesce(jsonb_object_agg(state,total),'{}') FROM (SELECT c.state,count(*) AS total FROM imulab_private.identity_cleanup c
      JOIN imulab_private.identity_audit a ON a.environment=c.environment AND a.id=c.logout_id WHERE a.environment='staging' AND a.subject_id=athletes.subject_id GROUP BY c.state) counts),
    'repository_audits',(SELECT count(*) FROM imulab_private.audit r WHERE r.environment='staging' AND r.principal_id=athletes.subject_id),
    'operations',(SELECT coalesce(jsonb_object_agg(operation,total),'{}') FROM (SELECT o.operation,count(*) AS total FROM imulab_private.operations o
      WHERE o.environment='staging' AND o.principal_id=athletes.subject_id GROUP BY o.operation) counts)
  )) FROM athletes)
) AS receipt;
ROLLBACK;

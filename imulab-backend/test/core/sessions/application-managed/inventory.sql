BEGIN READ ONLY;
SET LOCAL statement_timeout='3000ms';
SET LOCAL transaction_timeout='15000ms';
SET LOCAL search_path=pg_catalog;
SELECT set_config('imulab.environment','staging',true),set_config('imulab.principal_id','application-inventory',true);

DO $context$
BEGIN
  IF current_user<>'postgres' OR current_database()<>'postgres' OR current_setting('server_version_num')<>'170006' THEN
    RAISE EXCEPTION 'APPLICATION_INVENTORY_TARGET_MISMATCH';
  END IF;
END $context$;

SELECT jsonb_build_object(
  'schemaVersion','core-application-managed-inventory-v1',
  'observed_at',clock_timestamp(),
  'database',current_database(),
  'provider_sessions',(SELECT count(*) FROM auth.sessions WHERE user_id='d9cba130-64e3-4a90-87c1-70a362e0b3d6'::uuid),
  'hook_body_sha256',(SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc
    WHERE oid='imulab_staging_session_claims.custom_access_token_hook(jsonb)'::regprocedure),
  'hook_disabled','DASHBOARD_RECEIPT_REQUIRED',
  'password_cleared','ACKNOWLEDGED_ALTER_AND_FRESH_DENIAL_RECEIPTS_REQUIRED',
  'restricted_connections',(SELECT count(*) FROM pg_stat_activity WHERE usename IN ('imulab_session_runtime','imulab_identity_operator')),
  'restricted_locks',(SELECT count(*) FROM pg_locks JOIN pg_stat_activity ON pg_locks.pid=pg_stat_activity.pid
    WHERE usename IN ('imulab_session_runtime','imulab_identity_operator')),
  'guard_locks',(SELECT count(*) FROM pg_locks WHERE locktype='advisory' AND classid=19482026 AND objid=5 AND objsubid=2),
  'roles',(SELECT jsonb_agg(jsonb_build_object('name',rolname,'login',rolcanlogin,'expires',rolvaliduntil::text,
    'super',rolsuper,'createdb',rolcreatedb,'createrole',rolcreaterole,'inherit',rolinherit,'replication',rolreplication,'bypassrls',rolbypassrls)
    ORDER BY rolname) FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator')),
  'user_rows',(SELECT count(*) FROM imulab_private.users WHERE environment='staging' AND id='e1-app-client-a-v1'),
  'exact_user',(SELECT count(*) FROM imulab_private.users WHERE environment='staging' AND id='e1-app-client-a-v1'
    AND revision=1 AND data='{"id":"e1-app-client-a-v1"}'::jsonb),
  'history_rows',(SELECT count(*) FROM imulab_private.record_history WHERE environment='staging' AND collection='users' AND id='e1-app-client-a-v1'),
  'exact_history',(SELECT count(*) FROM imulab_private.record_history WHERE environment='staging' AND collection='users' AND id='e1-app-client-a-v1'
    AND revision=1 AND data='{"id":"e1-app-client-a-v1"}'::jsonb),
  'bootstrap_rows',(SELECT count(*) FROM imulab_private.identity_bootstraps WHERE environment='staging'
    AND (subject_id='e1-app-client-a-v1' OR external_subject='d9cba130-64e3-4a90-87c1-70a362e0b3d6'::uuid)),
  'exact_bootstrap',(SELECT count(*) FROM imulab_private.identity_bootstraps WHERE environment='staging'
    AND id='b872dc81-b0a9-4bfb-8dda-25a6db144882'::uuid AND subject_id='e1-app-client-a-v1'
    AND issuer='https://rmypuzdijophgopiyixy.supabase.co/auth/v1' AND external_subject='d9cba130-64e3-4a90-87c1-70a362e0b3d6'::uuid
    AND client_id='e1-app-client-a-v1' AND partner_id IS NULL AND role='client'
    AND approved_by='user:2026-10-11:core05-application-connection' AND approved_at='2026-10-11T13:40:28.361907+00:00'::timestamptz),
  'principal_rows',(SELECT count(*) FROM imulab_private.identity_principals WHERE environment='staging'
    AND (subject_id='e1-app-client-a-v1' OR external_subject='d9cba130-64e3-4a90-87c1-70a362e0b3d6'::uuid)),
  'exact_principal',(SELECT count(*) FROM imulab_private.identity_principals WHERE environment='staging'
    AND subject_id='e1-app-client-a-v1' AND issuer='https://rmypuzdijophgopiyixy.supabase.co/auth/v1'
    AND external_subject='d9cba130-64e3-4a90-87c1-70a362e0b3d6'::uuid AND client_id='e1-app-client-a-v1'
    AND partner_id IS NULL AND role='client' AND enabled AND bootstrap_id='b872dc81-b0a9-4bfb-8dda-25a6db144882'::uuid),
  'mapping_rows',(SELECT count(*) FROM imulab_private.subject_mappings WHERE environment='staging'
    AND (subject_id='e1-app-client-a-v1' OR external_subject='d9cba130-64e3-4a90-87c1-70a362e0b3d6')),
  'exact_mapping',(SELECT count(*) FROM imulab_private.subject_mappings WHERE environment='staging'
    AND subject_id='e1-app-client-a-v1' AND issuer='https://rmypuzdijophgopiyixy.supabase.co/auth/v1'
    AND external_subject='d9cba130-64e3-4a90-87c1-70a362e0b3d6'),
  'capabilities',(SELECT count(*) FROM imulab_private.identity_capabilities WHERE environment='staging' AND subject_id='e1-app-client-a-v1'),
  'assignments',(SELECT count(*) FROM imulab_private.identity_assignments WHERE environment='staging' AND subject_id='e1-app-client-a-v1'),
  'fence',(SELECT jsonb_agg(jsonb_build_object('revision',revision,'enabled',enabled)) FROM imulab_private.fences
    WHERE environment='staging' AND id='identity:e1-app-client-a-v1'),
  'sessions',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',session_id,'started',provider_created_at,'activity',last_activity_at,
    'revoked',revoked_at,'reason',revocation_reason) ORDER BY session_id),'[]') FROM imulab_private.identity_sessions
    WHERE environment='staging' AND subject_id='e1-app-client-a-v1'),
  'identity_audits',(SELECT coalesce(jsonb_object_agg(action,total),'{}') FROM
    (SELECT action,count(*) AS total FROM imulab_private.identity_audit WHERE environment='staging' AND subject_id='e1-app-client-a-v1' GROUP BY action) counts),
  'cleanup',(SELECT coalesce(jsonb_object_agg(state,total),'{}') FROM
    (SELECT cleanup.state,count(*) AS total FROM imulab_private.identity_cleanup cleanup JOIN imulab_private.identity_audit audit
      ON audit.environment=cleanup.environment AND audit.id=cleanup.logout_id
      WHERE audit.environment='staging' AND audit.subject_id='e1-app-client-a-v1' GROUP BY cleanup.state) counts),
  'operations',(SELECT coalesce(jsonb_object_agg(operation,total),'{}') FROM
    (SELECT operation,count(*) AS total FROM imulab_private.operations WHERE environment='staging' AND principal_id='e1-app-client-a-v1' GROUP BY operation) counts),
  'repository_audits',(SELECT count(*) FROM imulab_private.audit WHERE environment='staging' AND principal_id='e1-app-client-a-v1')
) AS receipt;
ROLLBACK;

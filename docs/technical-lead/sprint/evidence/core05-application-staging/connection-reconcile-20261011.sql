BEGIN READ ONLY;
SET LOCAL statement_timeout = '10000ms';
SELECT set_config('imulab.environment','staging',true);
SELECT jsonb_build_object(
 'observed_at',clock_timestamp(),
 'database',current_database(),
 'observer',current_user,
 'roles',(SELECT jsonb_agg(jsonb_build_object('name',rolname,'can_login',rolcanlogin,'valid_until',rolvaliduntil,'bypass_rls',rolbypassrls,'superuser',rolsuper,'create_role',rolcreaterole,'inherit',rolinherit) ORDER BY rolname) FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator')),
 'synthetic_counts',jsonb_build_object(
  'users',(SELECT count(*) FROM imulab_private.users WHERE environment='staging' AND id='e1-app-client-a-v1'),
  'approvals',(SELECT count(*) FROM imulab_private.identity_bootstraps WHERE environment='staging' AND id='b872dc81-b0a9-4bfb-8dda-25a6db144882'),
  'principals',(SELECT count(*) FROM imulab_private.identity_principals WHERE environment='staging' AND subject_id='e1-app-client-a-v1'),
  'mappings',(SELECT count(*) FROM imulab_private.subject_mappings WHERE environment='staging' AND subject_id='e1-app-client-a-v1'),
  'audit',(SELECT count(*) FROM imulab_private.identity_audit WHERE environment='staging' AND subject_id='e1-app-client-a-v1'),
  'sessions',(SELECT count(*) FROM imulab_private.identity_sessions WHERE environment='staging' AND subject_id='e1-app-client-a-v1')),
 'related_backends',(SELECT coalesce(jsonb_agg(jsonb_build_object('pid',pid,'role',usename,'database',datname,'application',application_name,'backend_start',backend_start,'state',state,'wait_type',wait_event_type,'wait_event',wait_event)), '[]'::jsonb) FROM pg_stat_activity WHERE datname=current_database() AND (usename IN ('imulab_session_runtime','imulab_identity_operator') OR application_name='imulab-bind-da5ba51b-315b-48d6-8832-681c31b60c2a')),
 'guard_locks',(SELECT coalesce(jsonb_agg(jsonb_build_object('pid',l.pid,'granted',l.granted,'role',a.usename,'database',a.datname,'application',a.application_name,'backend_start',a.backend_start,'state',a.state)), '[]'::jsonb) FROM pg_locks l LEFT JOIN pg_stat_activity a ON a.pid=l.pid WHERE l.locktype='advisory' AND l.classid=19482026 AND l.objid=5 AND l.objsubid=2)
) AS recovery_observation;
ROLLBACK;

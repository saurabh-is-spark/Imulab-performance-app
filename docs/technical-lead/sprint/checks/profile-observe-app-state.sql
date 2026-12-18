-- Read-only observation of the staging application store for the profile milestone.
-- Run in the staging project's dashboard SQL editor as the postgres owner. No writes, no passwords.
-- It reports facts (counts, booleans, names); it asserts nothing. Paste the single JSON result back.
BEGIN READ ONLY;
SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='3s'; SET LOCAL idle_in_transaction_session_timeout='60s';
SELECT jsonb_build_object(
  'connection', jsonb_build_object('database', current_database(), 'user', current_user, 'server_version_num', current_setting('server_version_num')),
  'owner_role', (SELECT jsonb_build_object('super', rolsuper, 'bypassrls', rolbypassrls, 'createrole', rolcreaterole) FROM pg_roles WHERE rolname = current_user),
  'ledger', (SELECT coalesce(jsonb_agg(jsonb_build_object('version', version, 'name', name, 'checksum', checksum) ORDER BY version), '[]'::jsonb) FROM imulab_private.schema_migrations),
  'athlete_profiles_exists', to_regclass('imulab_private.athlete_profiles') IS NOT NULL,
  'application_roles', (SELECT coalesce(jsonb_agg(jsonb_build_object('name', rolname, 'login', rolcanlogin, 'super', rolsuper, 'createdb', rolcreatedb,
      'createrole', rolcreaterole, 'inherit', rolinherit, 'replication', rolreplication, 'bypassrls', rolbypassrls, 'has_config', rolconfig IS NOT NULL) ORDER BY rolname), '[]'::jsonb)
      FROM pg_roles WHERE rolname IN ('imulab_session_runtime', 'imulab_identity_operator')),
  'role_connections', (SELECT count(*) FROM pg_stat_activity WHERE usename IN ('imulab_session_runtime', 'imulab_identity_operator')),
  'athlete_a', jsonb_build_object(
    'users', (SELECT count(*) FROM imulab_private.users WHERE environment='staging' AND id='e1-app-client-a-v1'),
    'principals', (SELECT count(*) FROM imulab_private.identity_principals WHERE environment='staging' AND subject_id='e1-app-client-a-v1' AND external_subject='d9cba130-64e3-4a90-87c1-70a362e0b3d6'::uuid AND enabled),
    'fences', (SELECT count(*) FROM imulab_private.fences WHERE environment='staging' AND id='identity:e1-app-client-a-v1' AND enabled),
    'capabilities', (SELECT count(*) FROM imulab_private.identity_capabilities WHERE environment='staging' AND subject_id='e1-app-client-a-v1'),
    'sessions', (SELECT count(*) FROM imulab_private.identity_sessions WHERE environment='staging' AND subject_id='e1-app-client-a-v1')),
  'athlete_b', jsonb_build_object(
    'users', (SELECT count(*) FROM imulab_private.users WHERE environment='staging' AND id='e1-app-client-b-v1'),
    'bootstraps', (SELECT count(*) FROM imulab_private.identity_bootstraps WHERE environment='staging' AND (subject_id='e1-app-client-b-v1' OR external_subject='df80f9df-efc7-4500-99af-b558ce200f65'::uuid)),
    'mappings', (SELECT count(*) FROM imulab_private.subject_mappings WHERE environment='staging' AND (subject_id='e1-app-client-b-v1' OR external_subject='df80f9df-efc7-4500-99af-b558ce200f65')),
    'principals', (SELECT count(*) FROM imulab_private.identity_principals WHERE environment='staging' AND subject_id='e1-app-client-b-v1'),
    'capabilities', (SELECT count(*) FROM imulab_private.identity_capabilities WHERE environment='staging' AND subject_id='e1-app-client-b-v1'),
    'sessions', (SELECT count(*) FROM imulab_private.identity_sessions WHERE environment='staging' AND subject_id='e1-app-client-b-v1')),
  'totals', jsonb_build_object(
    'users', (SELECT count(*) FROM imulab_private.users),
    'principals', (SELECT count(*) FROM imulab_private.identity_principals),
    'sessions', (SELECT count(*) FROM imulab_private.identity_sessions),
    'capabilities', (SELECT count(*) FROM imulab_private.identity_capabilities))
) AS profile_app_state;
COMMIT;

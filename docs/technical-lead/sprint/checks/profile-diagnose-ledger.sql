-- Read-only: shows exactly how the install's ledger comparison sees the migration ledger, and that nothing has changed.
-- Run in the staging project's dashboard SQL editor as the postgres owner. No writes, no passwords. Paste the single JSON result back.
BEGIN READ ONLY;
SET LOCAL search_path=pg_catalog; SET LOCAL standard_conforming_strings=on;
SET LOCAL statement_timeout='30s'; SET LOCAL lock_timeout='5s'; SET LOCAL idle_in_transaction_session_timeout='120s';
SELECT jsonb_build_object(
  'install_check_would_pass', (SELECT array_agg(version||':'||name||':'||checksum ORDER BY version) FROM imulab_private.schema_migrations) IS NOT DISTINCT FROM ARRAY['1:0001_repository.sql:34b09e82bb2549e8c72e00e8c7dd3eb4e42f2678006abb6f36741456fa324926', '2:0002_legacy_records.sql:ba7e3de84d1f5f507ee4dc83c8f3046137a2f39b3022f7cd67ffd5fc86211b55', '3:0003_trusted_sessions.sql:7d18406f61131212749aabb422457c10b00fc1452409c6790fc5cd0e6ff7f121']::text[],
  'observed', (SELECT jsonb_agg(jsonb_build_object('version', version, 'version_type', pg_typeof(version)::text, 'name_length', length(name), 'checksum_length', length(checksum),
      'text', version||':'||name||':'||checksum, 'md5', md5(version||':'||name||':'||checksum)) ORDER BY version) FROM imulab_private.schema_migrations),
  'expected', jsonb_build_array(jsonb_build_object('text', '1:0001_repository.sql:34b09e82bb2549e8c72e00e8c7dd3eb4e42f2678006abb6f36741456fa324926', 'md5', md5('1:0001_repository.sql:34b09e82bb2549e8c72e00e8c7dd3eb4e42f2678006abb6f36741456fa324926')), jsonb_build_object('text', '2:0002_legacy_records.sql:ba7e3de84d1f5f507ee4dc83c8f3046137a2f39b3022f7cd67ffd5fc86211b55', 'md5', md5('2:0002_legacy_records.sql:ba7e3de84d1f5f507ee4dc83c8f3046137a2f39b3022f7cd67ffd5fc86211b55')), jsonb_build_object('text', '3:0003_trusted_sessions.sql:7d18406f61131212749aabb422457c10b00fc1452409c6790fc5cd0e6ff7f121', 'md5', md5('3:0003_trusted_sessions.sql:7d18406f61131212749aabb422457c10b00fc1452409c6790fc5cd0e6ff7f121'))),
  'session', jsonb_build_object('search_path', current_setting('search_path'), 'user', current_user, 'in_recovery', pg_is_in_recovery(), 'server_version_num', current_setting('server_version_num')),
  'unchanged', jsonb_build_object('athlete_profiles_exists', to_regclass('imulab_private.athlete_profiles') IS NOT NULL,
    'ledger_rows', (SELECT count(*) FROM imulab_private.schema_migrations), 'users', (SELECT count(*) FROM imulab_private.users),
    'principals', (SELECT count(*) FROM imulab_private.identity_principals), 'capabilities', (SELECT count(*) FROM imulab_private.identity_capabilities),
    'bootstraps', (SELECT count(*) FROM imulab_private.identity_bootstraps), 'fences', (SELECT count(*) FROM imulab_private.fences))
) AS profile_ledger_diagnosis;
COMMIT;

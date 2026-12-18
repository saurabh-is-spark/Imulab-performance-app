CREATE TABLE imulab_private.identity_audit (
  environment text NOT NULL, id uuid NOT NULL, subject_id text NOT NULL, session_id uuid NOT NULL,
  request_id uuid NOT NULL, action text NOT NULL CHECK (action IN ('session_activated','session_expired','session_revoked')),
  occurred_at timestamptz NOT NULL, PRIMARY KEY (environment,id)
);
CREATE TABLE imulab_private.identity_cleanup (
  environment text NOT NULL, id uuid NOT NULL, logout_id uuid NOT NULL, state text NOT NULL CHECK (state IN ('succeeded','failed')),
  recorded_at timestamptz NOT NULL, PRIMARY KEY (environment,id), UNIQUE (environment,logout_id),
  FOREIGN KEY (environment,logout_id) REFERENCES imulab_private.identity_audit(environment,id)
);
ALTER TABLE imulab_private.identity_sessions ADD CONSTRAINT fixture_revocation_reason
  CHECK (revocation_reason IN ('logout','expired','provider_revoked','principal_disabled'));
CREATE FUNCTION imulab_private.fixture_initial_activity() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.last_activity_at IS DISTINCT FROM NEW.provider_created_at THEN
    RAISE EXCEPTION 'original activity required' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER fixture_initial_activity BEFORE INSERT ON imulab_private.identity_sessions
FOR EACH ROW WHEN (current_user='core04_runtime') EXECUTE FUNCTION imulab_private.fixture_initial_activity();
REVOKE ALL ON FUNCTION imulab_private.fixture_initial_activity() FROM PUBLIC;
DO $$
DECLARE relation_name text;
BEGIN
  FOREACH relation_name IN ARRAY ARRAY['identity_audit','identity_cleanup'] LOOP
    EXECUTE format('REVOKE ALL ON imulab_private.%I FROM PUBLIC', relation_name);
    EXECUTE format('ALTER TABLE imulab_private.%I ENABLE ROW LEVEL SECURITY', relation_name);
    EXECUTE format('ALTER TABLE imulab_private.%I FORCE ROW LEVEL SECURITY', relation_name);
    EXECUTE format('CREATE POLICY fixture_environment ON imulab_private.%I USING
      (environment=nullif(current_setting(''imulab.environment'',true),'''')
      AND nullif(current_setting(''imulab.principal_id'',true),'''') IS NOT NULL)', relation_name);
    EXECUTE format('GRANT SELECT, INSERT ON imulab_private.%I TO core04_runtime', relation_name);
  END LOOP;
END $$;
GRANT INSERT, UPDATE(revoked_at,revocation_reason) ON imulab_private.identity_sessions TO core04_runtime;

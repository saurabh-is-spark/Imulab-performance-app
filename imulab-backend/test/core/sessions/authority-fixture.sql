CREATE TABLE imulab_private.identity_principals (
  environment text NOT NULL, subject_id text NOT NULL, issuer text NOT NULL,
  external_subject uuid NOT NULL, role text NOT NULL, client_id text, partner_id text,
  enabled boolean NOT NULL, PRIMARY KEY (environment, subject_id), UNIQUE (environment, issuer, external_subject)
);
CREATE TABLE imulab_private.identity_sessions (
  environment text NOT NULL, issuer text NOT NULL, session_id uuid NOT NULL,
  subject_id text NOT NULL, provider_created_at timestamptz NOT NULL, last_activity_at timestamptz NOT NULL,
  revoked_at timestamptz, revocation_reason text, PRIMARY KEY (environment, issuer, session_id),
  CHECK (last_activity_at >= provider_created_at AND last_activity_at < provider_created_at + interval '12 hours'),
  CHECK ((revoked_at IS NULL) = (revocation_reason IS NULL))
);
CREATE TABLE imulab_private.identity_capabilities (
  environment text NOT NULL, subject_id text NOT NULL, capability text NOT NULL,
  PRIMARY KEY (environment, subject_id, capability)
);
CREATE TABLE imulab_private.identity_assignments (
  environment text NOT NULL, subject_id text NOT NULL, capability text NOT NULL, resource_id text NOT NULL,
  PRIMARY KEY (environment, subject_id, capability, resource_id)
);
CREATE FUNCTION imulab_private.fixture_guard_session() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'retained tombstone' USING ERRCODE='23514'; END IF;
  IF ROW(NEW.environment,NEW.issuer,NEW.session_id,NEW.subject_id,NEW.provider_created_at)
    IS DISTINCT FROM ROW(OLD.environment,OLD.issuer,OLD.session_id,OLD.subject_id,OLD.provider_created_at)
    OR (OLD.revoked_at IS NOT NULL AND NEW IS DISTINCT FROM OLD)
    OR NEW.last_activity_at < OLD.last_activity_at
    OR NEW.last_activity_at >= OLD.last_activity_at + interval '30 minutes' THEN
    RAISE EXCEPTION 'immutable or expired session' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER fixture_session_guard BEFORE UPDATE OR DELETE ON imulab_private.identity_sessions
FOR EACH ROW EXECUTE FUNCTION imulab_private.fixture_guard_session();
REVOKE ALL ON FUNCTION imulab_private.fixture_guard_session() FROM PUBLIC;
DO $$
DECLARE relation_name text;
BEGIN
  FOREACH relation_name IN ARRAY ARRAY['identity_principals','identity_sessions','identity_capabilities','identity_assignments'] LOOP
    EXECUTE format('REVOKE ALL ON imulab_private.%I FROM PUBLIC', relation_name);
    EXECUTE format('ALTER TABLE imulab_private.%I ENABLE ROW LEVEL SECURITY', relation_name);
    EXECUTE format('ALTER TABLE imulab_private.%I FORCE ROW LEVEL SECURITY', relation_name);
    EXECUTE format('CREATE POLICY fixture_environment ON imulab_private.%I USING
      (environment=nullif(current_setting(''imulab.environment'',true),'''')
      AND nullif(current_setting(''imulab.principal_id'',true),'''') IS NOT NULL)', relation_name);
    EXECUTE format('GRANT SELECT ON imulab_private.%I TO core04_runtime', relation_name);
  END LOOP;
END $$;
GRANT UPDATE(last_activity_at) ON imulab_private.identity_sessions TO core04_runtime;

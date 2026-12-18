-- CORE-08: one server-saved profile per athlete, keyed by the authenticated subject.
-- Same record shape, row-level security, revision history and privilege model as the legacy record tables.
-- The profile is not a laboratory patient, so it does not use or constrain imulab_private.patients.
CREATE TABLE imulab_private.athlete_profiles (
  environment text NOT NULL,
  id text NOT NULL CHECK (length(id) > 0),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  data jsonb NOT NULL CHECK (
    imulab_private.valid_record(data, id, revision)
    AND coalesce(jsonb_typeof(data -> 'profile') = 'object', false)
    AND coalesce(data ->> 'clientId' = id, false)),
  PRIMARY KEY (environment, id),
  FOREIGN KEY (environment, id) REFERENCES imulab_private.users(environment, id));

ALTER TABLE imulab_private.athlete_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE imulab_private.athlete_profiles FORCE ROW LEVEL SECURITY;
-- Unlike the legacy tables, a profile is visible only to its own athlete: the row id is the principal id.
CREATE POLICY transaction_principal ON imulab_private.athlete_profiles USING
  (environment = nullif(current_setting('imulab.environment', true), '')
   AND id = nullif(current_setting('imulab.principal_id', true), ''))
  WITH CHECK (environment = nullif(current_setting('imulab.environment', true), '')
   AND id = nullif(current_setting('imulab.principal_id', true), ''));

CREATE TRIGGER retain_revision BEFORE INSERT OR UPDATE ON imulab_private.athlete_profiles
  FOR EACH ROW EXECUTE FUNCTION imulab_private.record_revision();
CREATE TRIGGER retain_record BEFORE DELETE ON imulab_private.athlete_profiles
  FOR EACH ROW EXECUTE FUNCTION imulab_private.prevent_history_change();

REVOKE ALL ON imulab_private.athlete_profiles FROM PUBLIC;

DO $$
DECLARE client_role text;
BEGIN
  FOR client_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')
  LOOP
    EXECUTE format('REVOKE ALL ON imulab_private.athlete_profiles FROM %I', client_role);
  END LOOP;
END;
$$;

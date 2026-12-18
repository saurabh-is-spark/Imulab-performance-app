-- LAB-04: laboratory deliveries that cannot be trusted to an order are held here, never attached to an athlete.
-- Same record shape, environment row-level security, revision history and privilege model as the legacy record tables.
-- No foreign key to users or orders: the point of a quarantined delivery is that its owner is unknown or ambiguous.
CREATE TABLE imulab_private.lab_quarantine (
  environment text NOT NULL,
  id text NOT NULL CHECK (length(id) > 0),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  data jsonb NOT NULL CHECK (
    imulab_private.valid_record(data, id, revision)
    AND jsonb_typeof(data -> 'labId') = 'string'
    AND jsonb_typeof(data -> 'externalSampleId') = 'string'
    AND jsonb_typeof(data -> 'reason') = 'string'
    AND data ->> 'status' IN ('open', 'resolved', 'rejected')),
  PRIMARY KEY (environment, id));

ALTER TABLE imulab_private.lab_quarantine
  ADD COLUMN lab_id text GENERATED ALWAYS AS (data ->> 'labId') STORED NOT NULL,
  ADD COLUMN accession_id text GENERATED ALWAYS AS (data ->> 'externalSampleId') STORED NOT NULL;
CREATE INDEX lab_quarantine_accession ON imulab_private.lab_quarantine (environment, lab_id, accession_id);

ALTER TABLE imulab_private.lab_quarantine ENABLE ROW LEVEL SECURITY;
ALTER TABLE imulab_private.lab_quarantine FORCE ROW LEVEL SECURITY;
CREATE POLICY transaction_environment ON imulab_private.lab_quarantine USING
  (environment = nullif(current_setting('imulab.environment', true), '')
   AND nullif(current_setting('imulab.principal_id', true), '') IS NOT NULL)
  WITH CHECK (environment = nullif(current_setting('imulab.environment', true), '')
   AND nullif(current_setting('imulab.principal_id', true), '') IS NOT NULL);

CREATE TRIGGER retain_revision BEFORE INSERT OR UPDATE ON imulab_private.lab_quarantine
  FOR EACH ROW EXECUTE FUNCTION imulab_private.record_revision();
CREATE TRIGGER retain_record BEFORE DELETE ON imulab_private.lab_quarantine
  FOR EACH ROW EXECUTE FUNCTION imulab_private.prevent_history_change();

REVOKE ALL ON imulab_private.lab_quarantine FROM PUBLIC;

DO $$
DECLARE client_role text;
BEGIN
  FOR client_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')
  LOOP
    EXECUTE format('REVOKE ALL ON imulab_private.lab_quarantine FROM %I', client_role);
  END LOOP;
END;
$$;

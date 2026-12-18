CREATE FUNCTION imulab_private.valid_record(data jsonb, record_id text, record_revision integer) RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT SET search_path = pg_catalog AS $$
  SELECT coalesce(jsonb_typeof(data) = 'object' AND jsonb_typeof(data -> 'id') = 'string'
    AND record_id ~ '[^[:space:]]' AND data ->> 'id' = record_id AND record_revision > 0
    AND CASE WHEN data ? 'revision' THEN
      CASE WHEN jsonb_typeof(data -> 'revision') = 'number'
        THEN (data ->> 'revision')::numeric = record_revision ELSE false END
      ELSE true END
    AND NOT jsonb_path_exists(data, 'strict $.** ? (@.type() == "object").keyvalue() ? (@.key like_regex "password|token|secret|authorization|cookie|credential|^(hash|salt|pwd|passphrase)$" flag "i")'), false);
$$;

DO $$
DECLARE relation_name text;
BEGIN
  FOREACH relation_name IN ARRAY ARRAY['users', 'patients', 'orders', 'samples', 'marker_results',
    'raw_payloads', 'lab_marker_map', 'consents']
  LOOP
    EXECUTE format('CREATE TABLE imulab_private.%I (
      environment text NOT NULL,
      id text NOT NULL CHECK (length(id) > 0),
      revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
      data jsonb NOT NULL CHECK (imulab_private.valid_record(data, id, revision)),
      PRIMARY KEY (environment, id))', relation_name);
    EXECUTE format('ALTER TABLE imulab_private.%I ENABLE ROW LEVEL SECURITY', relation_name);
    EXECUTE format('ALTER TABLE imulab_private.%I FORCE ROW LEVEL SECURITY', relation_name);
    EXECUTE format('CREATE POLICY transaction_environment ON imulab_private.%I USING
      (environment = nullif(current_setting(''imulab.environment'', true), '''')
       AND nullif(current_setting(''imulab.principal_id'', true), '''') IS NOT NULL)
      WITH CHECK (environment = nullif(current_setting(''imulab.environment'', true), '''')
       AND nullif(current_setting(''imulab.principal_id'', true), '''') IS NOT NULL)', relation_name);
  END LOOP;
END;
$$;

ALTER TABLE imulab_private.patients ADD COLUMN client_id text GENERATED ALWAYS AS (data ->> 'clientId') STORED NOT NULL,
  ADD UNIQUE (environment, client_id),
  ADD UNIQUE (environment, id, client_id),
  ADD FOREIGN KEY (environment, client_id) REFERENCES imulab_private.users(environment, id);
ALTER TABLE imulab_private.orders
  ADD COLUMN patient_id text GENERATED ALWAYS AS (data ->> 'patientId') STORED,
  ADD COLUMN client_id text GENERATED ALWAYS AS (data ->> 'clientId') STORED NOT NULL,
  ADD COLUMN lab_id text GENERATED ALWAYS AS (data ->> 'labId') STORED NOT NULL,
  ADD COLUMN accession_id text GENERATED ALWAYS AS (data ->> 'externalSampleId') STORED NOT NULL,
  ADD UNIQUE (environment, lab_id, accession_id),
  ADD UNIQUE (environment, id, client_id),
  ADD FOREIGN KEY (environment, patient_id, client_id) REFERENCES imulab_private.patients(environment, id, client_id),
  ADD FOREIGN KEY (environment, client_id) REFERENCES imulab_private.users(environment, id);
ALTER TABLE imulab_private.samples
  ADD COLUMN patient_id text GENERATED ALWAYS AS (data ->> 'patientId') STORED,
  ADD COLUMN client_id text GENERATED ALWAYS AS (data ->> 'clientId') STORED NOT NULL,
  ADD COLUMN order_id text GENERATED ALWAYS AS (data ->> 'orderId') STORED,
  ADD COLUMN lab_id text GENERATED ALWAYS AS (data ->> 'labId') STORED NOT NULL,
  ADD COLUMN accession_id text GENERATED ALWAYS AS (data ->> 'externalSampleId') STORED NOT NULL,
  ADD UNIQUE (environment, lab_id, accession_id),
  ADD FOREIGN KEY (environment, patient_id, client_id) REFERENCES imulab_private.patients(environment, id, client_id),
  ADD FOREIGN KEY (environment, order_id, client_id) REFERENCES imulab_private.orders(environment, id, client_id),
  ADD FOREIGN KEY (environment, client_id) REFERENCES imulab_private.users(environment, id);
ALTER TABLE imulab_private.marker_results
  ADD COLUMN sample_id text GENERATED ALWAYS AS (data ->> 'sampleId') STORED NOT NULL,
  ADD FOREIGN KEY (environment, sample_id) REFERENCES imulab_private.samples(environment, id);
ALTER TABLE imulab_private.lab_marker_map
  ADD COLUMN lab_id text GENERATED ALWAYS AS (data ->> 'labId') STORED NOT NULL,
  ADD COLUMN lab_code text GENERATED ALWAYS AS (data ->> 'labCode') STORED NOT NULL,
  ADD UNIQUE (environment, lab_id, lab_code);
ALTER TABLE imulab_private.consents
  ADD COLUMN client_id text GENERATED ALWAYS AS (data ->> 'clientId') STORED NOT NULL,
  ADD COLUMN partner_id text GENERATED ALWAYS AS (data ->> 'partnerId') STORED NOT NULL,
  ADD UNIQUE (environment, client_id, partner_id),
  ADD FOREIGN KEY (environment, client_id) REFERENCES imulab_private.users(environment, id),
  ADD FOREIGN KEY (environment, partner_id) REFERENCES imulab_private.users(environment, id);
ALTER TABLE imulab_private.subject_mappings ADD FOREIGN KEY (environment, subject_id)
  REFERENCES imulab_private.users(environment, id);

CREATE FUNCTION imulab_private.record_revision() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.environment <> OLD.environment OR NEW.id <> OLD.id OR NEW.revision <> OLD.revision + 1) THEN
    RAISE EXCEPTION 'invalid revision' USING ERRCODE = '23514';
  END IF;
  INSERT INTO imulab_private.record_history(environment, collection, id, revision, data)
    VALUES (NEW.environment, TG_TABLE_NAME, NEW.id, NEW.revision, NEW.data);
  RETURN NEW;
END;
$$;

DO $$
DECLARE relation_name text;
BEGIN
  FOREACH relation_name IN ARRAY ARRAY['users', 'patients', 'orders', 'samples', 'marker_results',
    'raw_payloads', 'lab_marker_map', 'consents']
  LOOP
    EXECUTE format('CREATE TRIGGER retain_revision BEFORE INSERT OR UPDATE ON imulab_private.%I
      FOR EACH ROW EXECUTE FUNCTION imulab_private.record_revision()', relation_name);
    EXECUTE format('CREATE TRIGGER retain_record BEFORE DELETE ON imulab_private.%I
      FOR EACH ROW EXECUTE FUNCTION imulab_private.prevent_history_change()', relation_name);
  END LOOP;
END;
$$;

REVOKE ALL ON ALL TABLES IN SCHEMA imulab_private FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA imulab_private FROM PUBLIC;

DO $$
DECLARE client_role text;
BEGIN
  FOR client_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')
  LOOP
    EXECUTE format('REVOKE ALL ON SCHEMA imulab_private FROM %I', client_role);
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA imulab_private FROM %I', client_role);
    EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA imulab_private FROM %I', client_role);
  END LOOP;
END;
$$;

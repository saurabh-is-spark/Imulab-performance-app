-- Generated from accepted 24075d0 migrations/grants; no hand-maintained grant implementation.
-- Target rmypuzdijophgopiyixy, postgres, PostgreSQL17.6; requires separate TL managed approval.
BEGIN ISOLATION LEVEL SERIALIZABLE;

SET LOCAL search_path=pg_catalog; SET LOCAL standard_conforming_strings=on;
SET LOCAL transaction_timeout='120s'; SET LOCAL statement_timeout='30s'; SET LOCAL lock_timeout='5s';
SET LOCAL idle_in_transaction_session_timeout='120s';

SELECT pg_advisory_xact_lock(19482026, 4);

DO $context$
BEGIN
  IF current_database()<>'postgres' OR current_user<>'postgres' OR current_setting('server_version_num')<>'170006'
    OR NOT (SELECT rolcreaterole OR rolsuper FROM pg_roles WHERE rolname=current_user) THEN
    RAISE EXCEPTION 'INSTALL_TARGET_PRECONDITION_FAILED';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname='imulab_staging_session_claims' AND nspowner='postgres'::regrole
    AND nspacl::text='{postgres=UC/postgres,supabase_auth_admin=U/postgres}') THEN RAISE EXCEPTION 'INSTALL_HOOK_METADATA_DRIFT'; END IF;
  IF EXISTS (SELECT 1 FROM pg_default_acl WHERE defaclrole='postgres'::regrole AND defaclnamespace=0) THEN
    RAISE EXCEPTION 'INSTALL_GLOBAL_DEFAULT_ACL_UNREVIEWED';
  END IF;
END $context$;

DO $empty$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname='imulab_private')
    OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator')) THEN
    RAISE EXCEPTION 'INSTALL_REQUIRES_EMPTY_APPLICATION_STORE';
  END IF;
END $empty$;

SELECT set_config('imulab.install_provider_snapshot',(SELECT jsonb_build_object(
  'hook_schema',(SELECT jsonb_build_object('owner',pg_get_userbyid(nspowner),'acl',nspacl::text)
    FROM pg_namespace WHERE nspname='imulab_staging_session_claims'),
  'defaults',(SELECT coalesce(jsonb_agg(jsonb_build_object('schema',coalesce(namespace.nspname,'GLOBAL'),
    'type',defaults.defaclobjtype,'acl',defaults.defaclacl::text) ORDER BY coalesce(namespace.nspname,'GLOBAL') COLLATE "C",defaults.defaclobjtype),'[]')
    FROM pg_default_acl defaults LEFT JOIN pg_namespace namespace ON namespace.oid=defaults.defaclnamespace WHERE defaclrole='postgres'::regrole),
  'events',(SELECT coalesce(jsonb_agg(jsonb_build_object('name',event.evtname,'event',event.evtevent,'enabled',event.evtenabled,
    'schema',namespace.nspname,'function',routine.proname,'arguments',pg_get_function_identity_arguments(routine.oid),
    'owner',pg_get_userbyid(event.evtowner)) ORDER BY event.evtname COLLATE "C"),'[]')
    FROM pg_event_trigger event JOIN pg_proc routine ON routine.oid=event.evtfoid JOIN pg_namespace namespace ON namespace.oid=routine.pronamespace)
) AS provider_metadata)::text,true);

CREATE ROLE imulab_session_runtime
      NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD NULL;

CREATE ROLE imulab_identity_operator
      NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD NULL;

SELECT pg_advisory_xact_lock(19482026, 4);

SAVEPOINT accepted_phase_1;

CREATE SCHEMA IF NOT EXISTS imulab_private;

REVOKE ALL ON SCHEMA imulab_private FROM PUBLIC;

CREATE TABLE IF NOT EXISTS imulab_private.schema_migrations (
      version integer PRIMARY KEY CHECK (version > 0), name text NOT NULL UNIQUE,
      checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT clock_timestamp());

REVOKE ALL ON imulab_private.schema_migrations FROM PUBLIC;

SELECT version, name, checksum FROM imulab_private.schema_migrations ORDER BY version;

CREATE TABLE imulab_private.fences (
  environment text NOT NULL,
  id text NOT NULL,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  enabled boolean NOT NULL DEFAULT true,
  PRIMARY KEY (environment, id)
);

CREATE TABLE imulab_private.operations (
  environment text NOT NULL,
  actor_kind text NOT NULL CHECK (actor_kind IN ('human', 'service')),
  principal_id text NOT NULL,
  operation text NOT NULL,
  key text NOT NULL,
  id text NOT NULL,
  fingerprint text NOT NULL CHECK (length(fingerprint) = 64),
  result jsonb NOT NULL,
  committed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (environment, actor_kind, principal_id, operation, key),
  UNIQUE (environment, id)
);

CREATE TABLE imulab_private.audit (
  environment text NOT NULL,
  id text NOT NULL,
  operation_id text NOT NULL,
  actor_kind text NOT NULL CHECK (actor_kind IN ('human', 'service')),
  principal_id text NOT NULL,
  action text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (environment, id)
);

CREATE TABLE imulab_private.record_history (
  environment text NOT NULL,
  collection text NOT NULL,
  id text NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  data jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object'),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (environment, collection, id, revision)
);

CREATE TABLE imulab_private.subject_mappings (
  environment text NOT NULL,
  issuer text NOT NULL,
  external_subject text NOT NULL,
  subject_id text NOT NULL,
  PRIMARY KEY (environment, issuer, external_subject),
  UNIQUE (environment, issuer, subject_id)
);

CREATE TABLE imulab_private.inbox (
  environment text NOT NULL,
  integration_id text NOT NULL CHECK (integration_id ~ '[^[:space:]]'),
  lab_id text NOT NULL CHECK (lab_id ~ '[^[:space:]]'),
  operation text NOT NULL CHECK (operation ~ '[^[:space:]]'),
  external_event_id text NOT NULL CHECK (external_event_id ~ '[^[:space:]]'),
  fingerprint text NOT NULL CHECK (length(fingerprint) = 64),
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (environment, integration_id, lab_id, operation, external_event_id)
);

CREATE TABLE imulab_private.outbox (
  environment text NOT NULL,
  id text NOT NULL,
  operation_id text NOT NULL,
  intent jsonb NOT NULL CHECK (jsonb_typeof(intent) = 'object'),
  state text NOT NULL DEFAULT 'pending'
    CHECK (state IN ('pending', 'claimed', 'dispatch_started', 'reconciliation_required', 'completed', 'cancelled')),
  fence integer NOT NULL DEFAULT 1 CHECK (fence > 0),
  worker_id text,
  lease_until timestamptz,
  PRIMARY KEY (environment, id),
  FOREIGN KEY (environment, operation_id) REFERENCES imulab_private.operations(environment, id)
    DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE imulab_private.inbox_collisions (
  environment text NOT NULL,
  integration_id text NOT NULL CHECK (integration_id ~ '[^[:space:]]'),
  lab_id text NOT NULL CHECK (lab_id ~ '[^[:space:]]'),
  operation text NOT NULL CHECK (operation ~ '[^[:space:]]'),
  external_event_id text NOT NULL CHECK (external_event_id ~ '[^[:space:]]'),
  original_fingerprint text NOT NULL CHECK (original_fingerprint ~ '^[a-f0-9]{64}$'),
  incoming_fingerprint text NOT NULL CHECK (incoming_fingerprint ~ '^[a-f0-9]{64}$'),
  operation_id text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (original_fingerprint <> incoming_fingerprint),
  PRIMARY KEY (environment, integration_id, lab_id, operation, external_event_id, original_fingerprint, incoming_fingerprint),
  FOREIGN KEY (environment, operation_id) REFERENCES imulab_private.operations(environment, id)
    DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE imulab_private.allocations (
  environment text NOT NULL,
  id text NOT NULL,
  issuance_key text NOT NULL,
  beneficiary_id text NOT NULL,
  benefit text NOT NULL,
  source_reference text NOT NULL CHECK (source_reference ~ '[^[:space:]]'),
  valid_from timestamptz NOT NULL,
  valid_until timestamptz NOT NULL CHECK (valid_until > valid_from),
  quantity integer NOT NULL CHECK (quantity > 0),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  PRIMARY KEY (environment, id),
  UNIQUE (environment, issuance_key),
  UNIQUE (environment, id, beneficiary_id, benefit, source_reference)
);

CREATE TABLE imulab_private.reservation_targets (
  environment text NOT NULL,
  id text NOT NULL CHECK (id ~ '[^[:space:]]'),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  PRIMARY KEY (environment, id)
);

CREATE TABLE imulab_private.reservation_groups (
  environment text NOT NULL,
  id text NOT NULL CHECK (id ~ '[^[:space:]]'),
  target_operation_id text NOT NULL,
  client_id text NOT NULL CHECK (client_id ~ '[^[:space:]]'),
  benefit_code text NOT NULL CHECK (benefit_code ~ '[^[:space:]]'),
  required_quantity integer NOT NULL CHECK (required_quantity > 0),
  status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'consumed', 'released')),
  resolution text NOT NULL DEFAULT 'clear' CHECK (resolution IN ('clear', 'reconciliation_required')),
  expires_at timestamptz NOT NULL,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  PRIMARY KEY (environment, id),
  UNIQUE (environment, target_operation_id),
  UNIQUE (environment, target_operation_id, benefit_code, client_id),
  UNIQUE (environment, id, client_id, benefit_code),
  CHECK (resolution <> 'reconciliation_required' OR status = 'reserved'),
  FOREIGN KEY (environment, target_operation_id) REFERENCES imulab_private.reservation_targets(environment, id)
);

CREATE TABLE imulab_private.reservation_legs (
  environment text NOT NULL,
  id text NOT NULL CHECK (id ~ '[^[:space:]]'),
  reservation_id text NOT NULL,
  entitlement_id text NOT NULL,
  client_id text NOT NULL,
  benefit_code text NOT NULL,
  source_reference text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (environment, id),
  UNIQUE (environment, reservation_id, entitlement_id),
  FOREIGN KEY (environment, reservation_id, client_id, benefit_code)
    REFERENCES imulab_private.reservation_groups(environment, id, client_id, benefit_code),
  FOREIGN KEY (environment, entitlement_id, client_id, benefit_code, source_reference)
    REFERENCES imulab_private.allocations(environment, id, beneficiary_id, benefit, source_reference)
);

CREATE FUNCTION imulab_private.check_reservation_total() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE group_id text;
DECLARE required_total integer;
DECLARE actual_total bigint;
BEGIN
  IF TG_TABLE_NAME = 'reservation_groups' THEN group_id := NEW.id;
  ELSE group_id := NEW.reservation_id;
  END IF;
  SELECT required_quantity INTO required_total FROM imulab_private.reservation_groups
    WHERE environment = NEW.environment AND id = group_id;
  SELECT coalesce(sum(quantity), 0) INTO actual_total FROM imulab_private.reservation_legs
    WHERE environment = NEW.environment AND reservation_id = group_id;
  IF required_total IS NULL OR actual_total <> required_total THEN
    RAISE EXCEPTION 'invalid reservation total' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;

CREATE FUNCTION imulab_private.check_reservation_capacity() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE available_total integer;
DECLARE held_total bigint;
DECLARE available_from timestamptz;
DECLARE available_until timestamptz;
DECLARE hold_until timestamptz;
BEGIN
  SELECT quantity, valid_from, valid_until INTO available_total, available_from, available_until FROM imulab_private.allocations
    WHERE environment = NEW.environment AND id = NEW.entitlement_id FOR UPDATE;
  SELECT expires_at INTO hold_until FROM imulab_private.reservation_groups
    WHERE environment = NEW.environment AND id = NEW.reservation_id;
  SELECT coalesce(sum(leg.quantity), 0) INTO held_total FROM imulab_private.reservation_legs AS leg
    JOIN imulab_private.reservation_groups AS reservation
      ON reservation.environment = leg.environment AND reservation.id = leg.reservation_id
    WHERE leg.environment = NEW.environment AND leg.entitlement_id = NEW.entitlement_id
      AND reservation.status IN ('reserved', 'consumed');
  IF available_total IS NULL OR held_total > available_total OR available_from > clock_timestamp()
      OR available_until <= clock_timestamp() OR hold_until <= clock_timestamp() THEN
    RAISE EXCEPTION 'insufficient allocation capacity' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER reservation_group_total AFTER INSERT OR UPDATE ON imulab_private.reservation_groups
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION imulab_private.check_reservation_total();
CREATE CONSTRAINT TRIGGER reservation_leg_total AFTER INSERT ON imulab_private.reservation_legs
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION imulab_private.check_reservation_total();
CREATE CONSTRAINT TRIGGER reservation_leg_capacity AFTER INSERT ON imulab_private.reservation_legs
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION imulab_private.check_reservation_capacity();

CREATE FUNCTION imulab_private.prevent_history_change() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'immutable record' USING ERRCODE = '23514';
END;
$$;

CREATE TRIGGER immutable_audit BEFORE UPDATE OR DELETE ON imulab_private.audit
FOR EACH ROW EXECUTE FUNCTION imulab_private.prevent_history_change();
CREATE TRIGGER immutable_history BEFORE UPDATE OR DELETE ON imulab_private.record_history
FOR EACH ROW EXECUTE FUNCTION imulab_private.prevent_history_change();
CREATE TRIGGER immutable_mapping BEFORE UPDATE OR DELETE ON imulab_private.subject_mappings
FOR EACH ROW EXECUTE FUNCTION imulab_private.prevent_history_change();
CREATE TRIGGER immutable_operation BEFORE UPDATE OR DELETE ON imulab_private.operations
FOR EACH ROW EXECUTE FUNCTION imulab_private.prevent_history_change();
CREATE TRIGGER immutable_inbox BEFORE UPDATE OR DELETE ON imulab_private.inbox
FOR EACH ROW EXECUTE FUNCTION imulab_private.prevent_history_change();
CREATE TRIGGER immutable_inbox_collision BEFORE UPDATE OR DELETE ON imulab_private.inbox_collisions
FOR EACH ROW EXECUTE FUNCTION imulab_private.prevent_history_change();
CREATE TRIGGER immutable_reservation_leg BEFORE UPDATE OR DELETE ON imulab_private.reservation_legs
FOR EACH ROW EXECUTE FUNCTION imulab_private.prevent_history_change();

DO $$
DECLARE relation_name text;
BEGIN
  FOREACH relation_name IN ARRAY ARRAY['fences', 'operations', 'audit', 'record_history', 'subject_mappings',
    'inbox', 'inbox_collisions', 'outbox', 'allocations', 'reservation_targets', 'reservation_groups', 'reservation_legs']
  LOOP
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

REVOKE ALL ON ALL TABLES IN SCHEMA imulab_private FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA imulab_private FROM PUBLIC;

INSERT INTO imulab_private.schema_migrations(version, name, checksum) VALUES (1, '0001_repository.sql', '34b09e82bb2549e8c72e00e8c7dd3eb4e42f2678006abb6f36741456fa324926');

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

INSERT INTO imulab_private.schema_migrations(version, name, checksum) VALUES (2, '0002_legacy_records.sql', 'ba7e3de84d1f5f507ee4dc83c8f3046137a2f39b3022f7cd67ffd5fc86211b55');

CREATE TABLE imulab_private.identity_bootstraps (
  environment text NOT NULL,
  id uuid NOT NULL,
  subject_id text NOT NULL,
  issuer text NOT NULL,
  external_subject uuid NOT NULL,
  client_id text,
  partner_id text,
  role text NOT NULL CHECK (role IN ('client', 'partner', 'admin')),
  approved_by text NOT NULL CHECK (approved_by ~ '[^[:space:]]'),
  approved_at timestamptz NOT NULL,
  PRIMARY KEY (environment, id),
  UNIQUE (environment, issuer, external_subject),
  FOREIGN KEY (environment, subject_id) REFERENCES imulab_private.users(environment, id)
);

CREATE TABLE imulab_private.identity_principals (
  environment text NOT NULL,
  subject_id text NOT NULL,
  issuer text NOT NULL,
  external_subject uuid NOT NULL,
  client_id text,
  partner_id text,
  role text NOT NULL CHECK (role IN ('client', 'partner', 'admin')),
  enabled boolean NOT NULL DEFAULT true,
  bootstrap_id uuid NOT NULL,
  PRIMARY KEY (environment, subject_id),
  UNIQUE (environment, issuer, external_subject),
  FOREIGN KEY (environment, bootstrap_id) REFERENCES imulab_private.identity_bootstraps(environment, id),
  FOREIGN KEY (environment, subject_id) REFERENCES imulab_private.users(environment, id)
);

CREATE TABLE imulab_private.identity_capabilities (
  environment text NOT NULL,
  subject_id text NOT NULL,
  capability text NOT NULL CHECK (capability ~ '^[a-z][a-z0-9_.:-]{0,63}$'),
  PRIMARY KEY (environment, subject_id, capability),
  FOREIGN KEY (environment, subject_id) REFERENCES imulab_private.identity_principals(environment, subject_id)
);

CREATE TABLE imulab_private.identity_assignments (
  environment text NOT NULL,
  subject_id text NOT NULL,
  capability text NOT NULL,
  resource_id text NOT NULL CHECK (resource_id ~ '[^[:space:]]'),
  PRIMARY KEY (environment, subject_id, capability, resource_id),
  FOREIGN KEY (environment, subject_id, capability) REFERENCES imulab_private.identity_capabilities(environment, subject_id, capability)
);

CREATE TABLE imulab_private.identity_sessions (
  environment text NOT NULL,
  issuer text NOT NULL,
  session_id uuid NOT NULL,
  subject_id text NOT NULL,
  provider_created_at timestamptz NOT NULL,
  last_activity_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revocation_reason text CHECK (revocation_reason IN ('logout', 'expired', 'provider_revoked', 'principal_disabled')),
  PRIMARY KEY (environment, issuer, session_id),
  FOREIGN KEY (environment, subject_id) REFERENCES imulab_private.identity_principals(environment, subject_id),
  CHECK (last_activity_at >= provider_created_at AND last_activity_at < provider_created_at + interval '12 hours'),
  CHECK ((revoked_at IS NULL) = (revocation_reason IS NULL))
);

CREATE TABLE imulab_private.identity_audit (
  environment text NOT NULL,
  id uuid NOT NULL,
  subject_id text,
  session_id uuid,
  request_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('bootstrap_approved', 'bootstrap_rejected', 'binding_rejected',
    'session_activated', 'session_expired', 'session_revoked', 'authority_changed')),
  occurred_at timestamptz NOT NULL,
  operator_role text,
  PRIMARY KEY (environment, id)
);

CREATE TABLE imulab_private.identity_cleanup (
  environment text NOT NULL,
  id uuid NOT NULL,
  logout_id uuid NOT NULL,
  state text NOT NULL CHECK (state IN ('succeeded', 'failed')),
  recorded_at timestamptz NOT NULL,
  PRIMARY KEY (environment, id),
  UNIQUE (environment, logout_id),
  FOREIGN KEY (environment, logout_id) REFERENCES imulab_private.identity_audit(environment, id)
);

CREATE FUNCTION imulab_private.guard_identity_principal() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, imulab_private AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'immutable binding' USING ERRCODE = '23514'; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF ROW(NEW.environment, NEW.subject_id, NEW.issuer, NEW.external_subject, NEW.client_id, NEW.partner_id, NEW.bootstrap_id)
      IS DISTINCT FROM ROW(OLD.environment, OLD.subject_id, OLD.issuer, OLD.external_subject, OLD.client_id, OLD.partner_id, OLD.bootstrap_id)
    THEN RAISE EXCEPTION 'immutable binding' USING ERRCODE = '23514'; END IF;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM imulab_private.identity_bootstraps AS approval
      JOIN imulab_private.subject_mappings AS mapping ON mapping.environment = approval.environment
        AND mapping.issuer = approval.issuer AND mapping.external_subject = approval.external_subject::text
        AND mapping.subject_id = approval.subject_id
      WHERE approval.environment = NEW.environment AND approval.id = NEW.bootstrap_id AND approval.subject_id = NEW.subject_id
        AND approval.issuer = NEW.issuer AND approval.external_subject = NEW.external_subject
        AND approval.client_id IS NOT DISTINCT FROM NEW.client_id AND approval.partner_id IS NOT DISTINCT FROM NEW.partner_id
        AND approval.role = NEW.role)
    THEN RAISE EXCEPTION 'explicit bootstrap required' USING ERRCODE = '42501'; END IF;
    INSERT INTO imulab_private.fences(environment, id) VALUES (NEW.environment, 'identity:' || NEW.subject_id);
    INSERT INTO imulab_private.identity_audit(environment, id, subject_id, request_id, action, occurred_at, operator_role)
      VALUES (NEW.environment, gen_random_uuid(), NEW.subject_id,
        nullif(current_setting('imulab.request_id', true), '')::uuid, 'bootstrap_approved', clock_timestamp(), current_user);
  END IF;
  RETURN NEW;
END $$;

CREATE FUNCTION imulab_private.identity_authority_changed() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, imulab_private AS $$
DECLARE changed_environment text; changed_subject text;
BEGIN
  IF TG_OP = 'UPDATE' AND ROW(NEW.environment, NEW.subject_id) IS DISTINCT FROM ROW(OLD.environment, OLD.subject_id)
    THEN RAISE EXCEPTION 'immutable authority subject' USING ERRCODE = '23514'; END IF;
  IF TG_OP = 'DELETE' THEN changed_environment := OLD.environment; changed_subject := OLD.subject_id;
  ELSE changed_environment := NEW.environment; changed_subject := NEW.subject_id; END IF;
  UPDATE imulab_private.fences SET revision = revision + 1 WHERE environment = changed_environment AND id = 'identity:' || changed_subject;
  IF NOT FOUND THEN RAISE EXCEPTION 'missing authority fence' USING ERRCODE = '23514'; END IF;
  INSERT INTO imulab_private.identity_audit(environment, id, subject_id, request_id, action, occurred_at)
    VALUES (changed_environment, gen_random_uuid(), changed_subject, gen_random_uuid(), 'authority_changed', clock_timestamp());
  RETURN NULL;
END $$;

CREATE FUNCTION imulab_private.guard_identity_session() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, imulab_private AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'session tombstones retained' USING ERRCODE = '23514'; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.last_activity_at <> NEW.provider_created_at THEN RAISE EXCEPTION 'initial activity anchor' USING ERRCODE = '23514'; END IF;
  ELSE
    IF ROW(NEW.environment, NEW.issuer, NEW.session_id, NEW.subject_id, NEW.provider_created_at)
      IS DISTINCT FROM ROW(OLD.environment, OLD.issuer, OLD.session_id, OLD.subject_id, OLD.provider_created_at)
      OR (OLD.revoked_at IS NOT NULL AND NEW IS DISTINCT FROM OLD)
      OR NEW.last_activity_at < OLD.last_activity_at
      OR NEW.last_activity_at >= OLD.last_activity_at + interval '30 minutes'
    THEN RAISE EXCEPTION 'immutable or expired session' USING ERRCODE = '23514'; END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER identity_principal_guard BEFORE INSERT OR UPDATE OR DELETE ON imulab_private.identity_principals
  FOR EACH ROW EXECUTE FUNCTION imulab_private.guard_identity_principal();
CREATE TRIGGER identity_principal_change AFTER UPDATE ON imulab_private.identity_principals
  FOR EACH ROW EXECUTE FUNCTION imulab_private.identity_authority_changed();
CREATE TRIGGER identity_capability_change AFTER INSERT OR UPDATE OR DELETE ON imulab_private.identity_capabilities
  FOR EACH ROW EXECUTE FUNCTION imulab_private.identity_authority_changed();
CREATE TRIGGER identity_assignment_change AFTER INSERT OR UPDATE OR DELETE ON imulab_private.identity_assignments
  FOR EACH ROW EXECUTE FUNCTION imulab_private.identity_authority_changed();
CREATE TRIGGER identity_session_guard BEFORE INSERT OR UPDATE OR DELETE ON imulab_private.identity_sessions
  FOR EACH ROW EXECUTE FUNCTION imulab_private.guard_identity_session();
CREATE TRIGGER identity_bootstrap_immutable BEFORE UPDATE OR DELETE ON imulab_private.identity_bootstraps
  FOR EACH ROW EXECUTE FUNCTION imulab_private.prevent_history_change();
CREATE TRIGGER identity_audit_immutable BEFORE UPDATE OR DELETE ON imulab_private.identity_audit
  FOR EACH ROW EXECUTE FUNCTION imulab_private.prevent_history_change();
CREATE TRIGGER identity_cleanup_immutable BEFORE UPDATE OR DELETE ON imulab_private.identity_cleanup
  FOR EACH ROW EXECUTE FUNCTION imulab_private.prevent_history_change();

DO $$
DECLARE relation_name text;
BEGIN
  FOREACH relation_name IN ARRAY ARRAY['identity_bootstraps', 'identity_principals', 'identity_capabilities',
    'identity_assignments', 'identity_sessions', 'identity_audit', 'identity_cleanup'] LOOP
    EXECUTE format('REVOKE ALL ON imulab_private.%I FROM PUBLIC', relation_name);
    EXECUTE format('ALTER TABLE imulab_private.%I ENABLE ROW LEVEL SECURITY', relation_name);
    EXECUTE format('ALTER TABLE imulab_private.%I FORCE ROW LEVEL SECURITY', relation_name);
    EXECUTE format('CREATE POLICY identity_environment ON imulab_private.%I USING
      (environment = nullif(current_setting(''imulab.environment'', true), '''')
       AND nullif(current_setting(''imulab.principal_id'', true), '''') IS NOT NULL)
      WITH CHECK (environment = nullif(current_setting(''imulab.environment'', true), '''')
       AND nullif(current_setting(''imulab.principal_id'', true), '''') IS NOT NULL)', relation_name);
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION imulab_private.guard_identity_principal(), imulab_private.identity_authority_changed(),
  imulab_private.guard_identity_session() FROM PUBLIC;

INSERT INTO imulab_private.schema_migrations(version, name, checksum) VALUES (3, '0003_trusted_sessions.sql', '7d18406f61131212749aabb422457c10b00fc1452409c6790fc5cd0e6ff7f121');

RELEASE SAVEPOINT accepted_phase_1;

SELECT true AS transaction_lock_released_at_commit;

SAVEPOINT accepted_phase_2;

SELECT rolsuper, rolbypassrls, rolcreaterole, rolcreatedb, rolreplication, rolinherit,
    pg_has_role(oid, (SELECT nspowner FROM pg_namespace WHERE nspname='imulab_private'), 'MEMBER') AS owns_schema,
    EXISTS (SELECT 1 FROM pg_auth_members WHERE member=pg_roles.oid) AS has_membership
    FROM pg_roles WHERE rolname='imulab_session_runtime';

REVOKE CREATE ON SCHEMA imulab_private FROM "imulab_session_runtime";

GRANT USAGE ON SCHEMA imulab_private TO "imulab_session_runtime";

GRANT EXECUTE ON FUNCTION imulab_private.valid_record(jsonb, text, integer) TO "imulab_session_runtime";

SELECT tablename FROM pg_tables WHERE schemaname = 'imulab_private';

REVOKE ALL ON imulab_private.allocations FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.allocations'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, issuance_key, beneficiary_id, benefit, source_reference, valid_from, valid_until, quantity, revision) ON imulab_private.allocations FROM "imulab_session_runtime";

GRANT SELECT, INSERT, UPDATE ON imulab_private.allocations TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.audit FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.audit'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, operation_id, actor_kind, principal_id, action, recorded_at) ON imulab_private.audit FROM "imulab_session_runtime";

GRANT SELECT, INSERT ON imulab_private.audit TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.consents FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.consents'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data, client_id, partner_id) ON imulab_private.consents FROM "imulab_session_runtime";

GRANT SELECT, INSERT, UPDATE ON imulab_private.consents TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.fences FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.fences'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, enabled) ON imulab_private.fences FROM "imulab_session_runtime";

GRANT SELECT, INSERT, UPDATE ON imulab_private.fences TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.identity_assignments FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.identity_assignments'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, subject_id, capability, resource_id) ON imulab_private.identity_assignments FROM "imulab_session_runtime";

GRANT SELECT ON imulab_private.identity_assignments TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.identity_audit FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.identity_audit'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, subject_id, session_id, request_id, action, occurred_at, operator_role) ON imulab_private.identity_audit FROM "imulab_session_runtime";

GRANT INSERT ON imulab_private.identity_audit TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.identity_bootstraps FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.identity_bootstraps'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, subject_id, issuer, external_subject, client_id, partner_id, role, approved_by, approved_at) ON imulab_private.identity_bootstraps FROM "imulab_session_runtime";

REVOKE ALL ON imulab_private.identity_capabilities FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.identity_capabilities'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, subject_id, capability) ON imulab_private.identity_capabilities FROM "imulab_session_runtime";

GRANT SELECT ON imulab_private.identity_capabilities TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.identity_cleanup FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.identity_cleanup'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, logout_id, state, recorded_at) ON imulab_private.identity_cleanup FROM "imulab_session_runtime";

GRANT INSERT ON imulab_private.identity_cleanup TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.identity_principals FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.identity_principals'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, subject_id, issuer, external_subject, client_id, partner_id, role, enabled, bootstrap_id) ON imulab_private.identity_principals FROM "imulab_session_runtime";

GRANT SELECT ON imulab_private.identity_principals TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.identity_sessions FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.identity_sessions'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, issuer, session_id, subject_id, provider_created_at, last_activity_at, revoked_at, revocation_reason) ON imulab_private.identity_sessions FROM "imulab_session_runtime";

GRANT SELECT, INSERT ON imulab_private.identity_sessions TO "imulab_session_runtime";

GRANT UPDATE (last_activity_at, revoked_at, revocation_reason) ON imulab_private.identity_sessions TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.inbox FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.inbox'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, integration_id, lab_id, operation, external_event_id, fingerprint, received_at) ON imulab_private.inbox FROM "imulab_session_runtime";

GRANT SELECT, INSERT ON imulab_private.inbox TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.inbox_collisions FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.inbox_collisions'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, integration_id, lab_id, operation, external_event_id, original_fingerprint, incoming_fingerprint, operation_id, received_at) ON imulab_private.inbox_collisions FROM "imulab_session_runtime";

GRANT SELECT, INSERT ON imulab_private.inbox_collisions TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.lab_marker_map FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.lab_marker_map'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data, lab_id, lab_code) ON imulab_private.lab_marker_map FROM "imulab_session_runtime";

GRANT SELECT, INSERT, UPDATE ON imulab_private.lab_marker_map TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.marker_results FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.marker_results'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data, sample_id) ON imulab_private.marker_results FROM "imulab_session_runtime";

GRANT SELECT, INSERT, UPDATE ON imulab_private.marker_results TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.operations FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.operations'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, actor_kind, principal_id, operation, key, id, fingerprint, result, committed_at) ON imulab_private.operations FROM "imulab_session_runtime";

GRANT SELECT, INSERT ON imulab_private.operations TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.orders FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.orders'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data, patient_id, client_id, lab_id, accession_id) ON imulab_private.orders FROM "imulab_session_runtime";

GRANT SELECT, INSERT, UPDATE ON imulab_private.orders TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.outbox FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.outbox'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, operation_id, intent, state, fence, worker_id, lease_until) ON imulab_private.outbox FROM "imulab_session_runtime";

GRANT SELECT, INSERT, UPDATE ON imulab_private.outbox TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.patients FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.patients'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data, client_id) ON imulab_private.patients FROM "imulab_session_runtime";

GRANT SELECT, INSERT, UPDATE ON imulab_private.patients TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.raw_payloads FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.raw_payloads'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data) ON imulab_private.raw_payloads FROM "imulab_session_runtime";

GRANT SELECT, INSERT, UPDATE ON imulab_private.raw_payloads TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.record_history FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.record_history'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, collection, id, revision, data, recorded_at) ON imulab_private.record_history FROM "imulab_session_runtime";

GRANT SELECT, INSERT ON imulab_private.record_history TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.reservation_groups FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.reservation_groups'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, target_operation_id, client_id, benefit_code, required_quantity, status, resolution, expires_at, revision) ON imulab_private.reservation_groups FROM "imulab_session_runtime";

GRANT SELECT, INSERT ON imulab_private.reservation_groups TO "imulab_session_runtime";

GRANT UPDATE (revision) ON imulab_private.reservation_groups TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.reservation_legs FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.reservation_legs'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, reservation_id, entitlement_id, client_id, benefit_code, source_reference, quantity) ON imulab_private.reservation_legs FROM "imulab_session_runtime";

GRANT SELECT, INSERT ON imulab_private.reservation_legs TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.reservation_targets FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.reservation_targets'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision) ON imulab_private.reservation_targets FROM "imulab_session_runtime";

GRANT SELECT, INSERT, UPDATE ON imulab_private.reservation_targets TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.samples FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.samples'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data, patient_id, client_id, order_id, lab_id, accession_id) ON imulab_private.samples FROM "imulab_session_runtime";

GRANT SELECT, INSERT, UPDATE ON imulab_private.samples TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.schema_migrations FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.schema_migrations'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (version, name, checksum, applied_at) ON imulab_private.schema_migrations FROM "imulab_session_runtime";

REVOKE ALL ON imulab_private.subject_mappings FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.subject_mappings'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, issuer, external_subject, subject_id) ON imulab_private.subject_mappings FROM "imulab_session_runtime";

GRANT SELECT ON imulab_private.subject_mappings TO "imulab_session_runtime";

REVOKE ALL ON imulab_private.users FROM "imulab_session_runtime";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.users'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data) ON imulab_private.users FROM "imulab_session_runtime";

GRANT SELECT, INSERT, UPDATE ON imulab_private.users TO "imulab_session_runtime";

RELEASE SAVEPOINT accepted_phase_2;

SAVEPOINT accepted_phase_3;

SELECT rolsuper, rolbypassrls, rolcreaterole, rolcreatedb, rolreplication, rolinherit,
    pg_has_role(oid, (SELECT nspowner FROM pg_namespace WHERE nspname='imulab_private'), 'MEMBER') AS owns_schema,
    EXISTS (SELECT 1 FROM pg_auth_members WHERE member=pg_roles.oid) AS has_membership
    FROM pg_roles WHERE rolname='imulab_identity_operator';

SELECT has_table_privilege('imulab_identity_operator','imulab_private.identity_sessions','INSERT') AS runtime;

REVOKE CREATE ON SCHEMA imulab_private FROM "imulab_identity_operator";

GRANT USAGE ON SCHEMA imulab_private TO "imulab_identity_operator";

SELECT tablename FROM pg_tables WHERE schemaname='imulab_private';

REVOKE ALL ON imulab_private.allocations FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.allocations'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, issuance_key, beneficiary_id, benefit, source_reference, valid_from, valid_until, quantity, revision) ON imulab_private.allocations FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.audit FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.audit'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, operation_id, actor_kind, principal_id, action, recorded_at) ON imulab_private.audit FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.consents FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.consents'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data, client_id, partner_id) ON imulab_private.consents FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.fences FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.fences'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, enabled) ON imulab_private.fences FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.identity_assignments FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.identity_assignments'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, subject_id, capability, resource_id) ON imulab_private.identity_assignments FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.identity_audit FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.identity_audit'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, subject_id, session_id, request_id, action, occurred_at, operator_role) ON imulab_private.identity_audit FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.identity_bootstraps FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.identity_bootstraps'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, subject_id, issuer, external_subject, client_id, partner_id, role, approved_by, approved_at) ON imulab_private.identity_bootstraps FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.identity_capabilities FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.identity_capabilities'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, subject_id, capability) ON imulab_private.identity_capabilities FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.identity_cleanup FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.identity_cleanup'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, logout_id, state, recorded_at) ON imulab_private.identity_cleanup FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.identity_principals FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.identity_principals'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, subject_id, issuer, external_subject, client_id, partner_id, role, enabled, bootstrap_id) ON imulab_private.identity_principals FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.identity_sessions FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.identity_sessions'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, issuer, session_id, subject_id, provider_created_at, last_activity_at, revoked_at, revocation_reason) ON imulab_private.identity_sessions FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.inbox FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.inbox'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, integration_id, lab_id, operation, external_event_id, fingerprint, received_at) ON imulab_private.inbox FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.inbox_collisions FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.inbox_collisions'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, integration_id, lab_id, operation, external_event_id, original_fingerprint, incoming_fingerprint, operation_id, received_at) ON imulab_private.inbox_collisions FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.lab_marker_map FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.lab_marker_map'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data, lab_id, lab_code) ON imulab_private.lab_marker_map FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.marker_results FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.marker_results'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data, sample_id) ON imulab_private.marker_results FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.operations FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.operations'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, actor_kind, principal_id, operation, key, id, fingerprint, result, committed_at) ON imulab_private.operations FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.orders FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.orders'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data, patient_id, client_id, lab_id, accession_id) ON imulab_private.orders FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.outbox FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.outbox'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, operation_id, intent, state, fence, worker_id, lease_until) ON imulab_private.outbox FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.patients FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.patients'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data, client_id) ON imulab_private.patients FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.raw_payloads FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.raw_payloads'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data) ON imulab_private.raw_payloads FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.record_history FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.record_history'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, collection, id, revision, data, recorded_at) ON imulab_private.record_history FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.reservation_groups FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.reservation_groups'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, target_operation_id, client_id, benefit_code, required_quantity, status, resolution, expires_at, revision) ON imulab_private.reservation_groups FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.reservation_legs FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.reservation_legs'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, reservation_id, entitlement_id, client_id, benefit_code, source_reference, quantity) ON imulab_private.reservation_legs FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.reservation_targets FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.reservation_targets'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision) ON imulab_private.reservation_targets FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.samples FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.samples'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data, patient_id, client_id, order_id, lab_id, accession_id) ON imulab_private.samples FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.schema_migrations FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.schema_migrations'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (version, name, checksum, applied_at) ON imulab_private.schema_migrations FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.subject_mappings FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.subject_mappings'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, issuer, external_subject, subject_id) ON imulab_private.subject_mappings FROM "imulab_identity_operator";

REVOKE ALL ON imulab_private.users FROM "imulab_identity_operator";

SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid='imulab_private.users'::regclass AND attnum>0 AND NOT attisdropped;

REVOKE ALL (environment, id, revision, data) ON imulab_private.users FROM "imulab_identity_operator";

GRANT SELECT ON imulab_private.identity_bootstraps TO "imulab_identity_operator";

DROP POLICY IF EXISTS "operator_71c40ec11b9c9fdf74fc161fba397d2b" ON imulab_private.identity_bootstraps;

CREATE POLICY "operator_71c40ec11b9c9fdf74fc161fba397d2b" ON imulab_private.identity_bootstraps AS RESTRICTIVE TO "imulab_identity_operator"
        USING (environment='staging' AND issuer='https://rmypuzdijophgopiyixy.supabase.co/auth/v1') WITH CHECK (environment='staging' AND issuer='https://rmypuzdijophgopiyixy.supabase.co/auth/v1');

GRANT SELECT, INSERT ON imulab_private.identity_principals TO "imulab_identity_operator";

DROP POLICY IF EXISTS "operator_71c40ec11b9c9fdf74fc161fba397d2b" ON imulab_private.identity_principals;

CREATE POLICY "operator_71c40ec11b9c9fdf74fc161fba397d2b" ON imulab_private.identity_principals AS RESTRICTIVE TO "imulab_identity_operator"
        USING (environment='staging' AND issuer='https://rmypuzdijophgopiyixy.supabase.co/auth/v1') WITH CHECK (environment='staging' AND issuer='https://rmypuzdijophgopiyixy.supabase.co/auth/v1');

GRANT SELECT, INSERT ON imulab_private.subject_mappings TO "imulab_identity_operator";

DROP POLICY IF EXISTS "operator_71c40ec11b9c9fdf74fc161fba397d2b" ON imulab_private.subject_mappings;

CREATE POLICY "operator_71c40ec11b9c9fdf74fc161fba397d2b" ON imulab_private.subject_mappings AS RESTRICTIVE TO "imulab_identity_operator"
        USING (environment='staging' AND issuer='https://rmypuzdijophgopiyixy.supabase.co/auth/v1') WITH CHECK (environment='staging' AND issuer='https://rmypuzdijophgopiyixy.supabase.co/auth/v1');

GRANT SELECT, INSERT ON imulab_private.fences TO "imulab_identity_operator";

DROP POLICY IF EXISTS "operator_71c40ec11b9c9fdf74fc161fba397d2b" ON imulab_private.fences;

CREATE POLICY "operator_71c40ec11b9c9fdf74fc161fba397d2b" ON imulab_private.fences AS RESTRICTIVE TO "imulab_identity_operator"
        USING (environment='staging') WITH CHECK (environment='staging');

GRANT SELECT, INSERT ON imulab_private.identity_audit TO "imulab_identity_operator";

DROP POLICY IF EXISTS "operator_71c40ec11b9c9fdf74fc161fba397d2b" ON imulab_private.identity_audit;

CREATE POLICY "operator_71c40ec11b9c9fdf74fc161fba397d2b" ON imulab_private.identity_audit AS RESTRICTIVE TO "imulab_identity_operator"
        USING (environment='staging') WITH CHECK (environment='staging');

RELEASE SAVEPOINT accepted_phase_3;

DO $provider$ BEGIN
      IF current_setting('imulab.install_provider_snapshot')::jsonb IS DISTINCT FROM (SELECT jsonb_build_object(
  'hook_schema',(SELECT jsonb_build_object('owner',pg_get_userbyid(nspowner),'acl',nspacl::text)
    FROM pg_namespace WHERE nspname='imulab_staging_session_claims'),
  'defaults',(SELECT coalesce(jsonb_agg(jsonb_build_object('schema',coalesce(namespace.nspname,'GLOBAL'),
    'type',defaults.defaclobjtype,'acl',defaults.defaclacl::text) ORDER BY coalesce(namespace.nspname,'GLOBAL') COLLATE "C",defaults.defaclobjtype),'[]')
    FROM pg_default_acl defaults LEFT JOIN pg_namespace namespace ON namespace.oid=defaults.defaclnamespace WHERE defaclrole='postgres'::regrole),
  'events',(SELECT coalesce(jsonb_agg(jsonb_build_object('name',event.evtname,'event',event.evtevent,'enabled',event.evtenabled,
    'schema',namespace.nspname,'function',routine.proname,'arguments',pg_get_function_identity_arguments(routine.oid),
    'owner',pg_get_userbyid(event.evtowner)) ORDER BY event.evtname COLLATE "C"),'[]')
    FROM pg_event_trigger event JOIN pg_proc routine ON routine.oid=event.evtfoid JOIN pg_namespace namespace ON namespace.oid=routine.pronamespace)
) AS provider_metadata) THEN
        RAISE EXCEPTION 'INSTALL_PROVIDER_METADATA_CHANGED';
      END IF;
    END $provider$;

DO $proof$
DECLARE observed text;
BEGIN
  SELECT digest INTO observed FROM (SELECT encode(sha256(convert_to(metadata::text,'UTF8')),'hex') AS digest, metadata FROM (SELECT jsonb_build_object(
  'schema',(SELECT jsonb_build_object('owner',pg_get_userbyid(nspowner),'acl',nspacl::text) FROM pg_namespace WHERE nspname='imulab_private'),
  'roles',(SELECT jsonb_agg(jsonb_build_object('name',rolname,'login',rolcanlogin,'super',rolsuper,'createdb',rolcreatedb,
    'createrole',rolcreaterole,'inherit',rolinherit,'replication',rolreplication,'bypassrls',rolbypassrls,'config',rolconfig)
    ORDER BY rolname COLLATE "C") FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator')),
  'unexpected_memberships',(SELECT coalesce(jsonb_agg(jsonb_build_object('role',pg_get_userbyid(roleid),'member',pg_get_userbyid(member))
    ORDER BY pg_get_userbyid(roleid) COLLATE "C",pg_get_userbyid(member) COLLATE "C"),'[]') FROM pg_auth_members
    WHERE member IN (SELECT oid FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator'))
    OR roleid IN (SELECT oid FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator')) AND member<>'postgres'::regrole),
  'ledger',(SELECT jsonb_agg(jsonb_build_object('version',version,'name',name,'checksum',checksum) ORDER BY version) FROM imulab_private.schema_migrations),
  'relations',(SELECT jsonb_agg(jsonb_build_object('name',relname,'kind',relkind,'owner',pg_get_userbyid(relowner),
    'rls',relrowsecurity,'forced',relforcerowsecurity,'acl',relacl::text) ORDER BY relname COLLATE "C")
    FROM pg_class WHERE relnamespace='imulab_private'::regnamespace AND relkind IN ('r','p','v','m','S','f')),
  'columns',(SELECT jsonb_agg(jsonb_build_object('table',relation.relname,'name',attribute.attname,
    'type',format_type(attribute.atttypid,attribute.atttypmod),'not_null',attribute.attnotnull,'acl',attribute.attacl::text,
    'default',pg_get_expr(definition.adbin,definition.adrelid)) ORDER BY relation.relname COLLATE "C",attribute.attnum)
    FROM pg_attribute attribute JOIN pg_class relation ON relation.oid=attribute.attrelid
    LEFT JOIN pg_attrdef definition ON definition.adrelid=attribute.attrelid AND definition.adnum=attribute.attnum
    WHERE relation.relnamespace='imulab_private'::regnamespace AND relation.relkind IN ('r','p') AND attribute.attnum>0 AND NOT attribute.attisdropped),
  'constraints',(SELECT jsonb_agg(jsonb_build_object('table',conrelid::regclass::text,'name',conname,'definition',pg_get_constraintdef(oid))
    ORDER BY conrelid::regclass::text COLLATE "C",conname COLLATE "C") FROM pg_constraint WHERE connamespace='imulab_private'::regnamespace),
  'indexes',(SELECT jsonb_agg(jsonb_build_object('name',indexrelid::regclass::text,'definition',pg_get_indexdef(indexrelid),
    'valid',indisvalid,'ready',indisready) ORDER BY indexrelid::regclass::text COLLATE "C") FROM pg_index
    JOIN pg_class relation ON relation.oid=indrelid WHERE relation.relnamespace='imulab_private'::regnamespace),
  'functions',(SELECT jsonb_agg(jsonb_build_object('name',proname,'arguments',pg_get_function_identity_arguments(oid),
    'owner',pg_get_userbyid(proowner),'acl',proacl::text,'definition',pg_get_functiondef(oid))
    ORDER BY proname COLLATE "C",pg_get_function_identity_arguments(oid) COLLATE "C") FROM pg_proc WHERE pronamespace='imulab_private'::regnamespace),
  'triggers',(SELECT jsonb_agg(jsonb_build_object('name',tgname,'table',tgrelid::regclass::text,'enabled',tgenabled,'definition',pg_get_triggerdef(trigger.oid))
    ORDER BY tgrelid::regclass::text COLLATE "C",tgname COLLATE "C") FROM pg_trigger trigger JOIN pg_class relation ON relation.oid=tgrelid
    WHERE relation.relnamespace='imulab_private'::regnamespace AND NOT tgisinternal),
  'policies',(SELECT jsonb_agg(jsonb_build_object('table',polrelid::regclass::text,'name',polname,'permissive',polpermissive,'command',polcmd,
    'roles',(SELECT array_agg(CASE WHEN role_id=0 THEN 'PUBLIC' ELSE pg_get_userbyid(role_id) END ORDER BY role_id) FROM unnest(polroles) role_id),
    'using',pg_get_expr(polqual,polrelid),'check',pg_get_expr(polwithcheck,polrelid)) ORDER BY polrelid::regclass::text COLLATE "C",polname COLLATE "C")
    FROM pg_policy JOIN pg_class relation ON relation.oid=polrelid WHERE relation.relnamespace='imulab_private'::regnamespace)
) AS metadata) proof) result;
  IF observed IS DISTINCT FROM '7248fa89942d082c04df64c57ee59d05e5ef47784077ccb292658791dc76a06b' THEN RAISE EXCEPTION 'INSTALL_APPLICATION_METADATA_MISMATCH'; END IF;
END $proof$;

SELECT jsonb_build_object('state','metadata_verified_before_commit','project_ref','rmypuzdijophgopiyixy',
  'database',current_database(),'owner',current_user,'server_version_num',current_setting('server_version_num'),
  'application_metadata_sha256','7248fa89942d082c04df64c57ee59d05e5ef47784077ccb292658791dc76a06b','roles_have_login',false,'migration_versions',jsonb_build_array(1,2,3)) AS installation_receipt;

COMMIT;

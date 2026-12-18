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

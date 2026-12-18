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

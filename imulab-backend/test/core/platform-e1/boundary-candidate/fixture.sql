CREATE ROLE boundary_auth LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT;
CREATE ROLE boundary_hook_owner NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT;
CREATE SCHEMA auth AUTHORIZATION boundary_auth;
REVOKE ALL ON SCHEMA auth FROM PUBLIC;
CREATE TABLE auth.sessions (id uuid PRIMARY KEY, user_id uuid NOT NULL, created_at timestamptz);
ALTER TABLE auth.sessions OWNER TO boundary_auth;
CREATE SCHEMA boundary_candidate;
REVOKE ALL ON SCHEMA boundary_candidate FROM PUBLIC;
GRANT USAGE ON SCHEMA boundary_candidate TO core04_runtime, boundary_auth, boundary_hook_owner;

CREATE TABLE boundary_candidate.principals (
  environment text NOT NULL, issuer text NOT NULL, subject uuid NOT NULL,
  principal_id text NOT NULL, enabled boolean NOT NULL, capability boolean NOT NULL, assignment boolean NOT NULL,
  PRIMARY KEY (environment, issuer, subject)
);
CREATE TABLE boundary_candidate.sessions (
  environment text NOT NULL, issuer text NOT NULL, session_id uuid NOT NULL, subject uuid NOT NULL,
  started_ms bigint NOT NULL, activity_ms bigint NOT NULL,
  state text NOT NULL CHECK (state IN ('active', 'revoked', 'expired')),
  PRIMARY KEY (environment, issuer, session_id)
);
GRANT SELECT ON boundary_candidate.principals, boundary_candidate.sessions TO core04_runtime;
GRANT UPDATE (activity_ms) ON boundary_candidate.sessions TO core04_runtime;

CREATE FUNCTION boundary_candidate.provider_session(expected_session uuid, expected_subject uuid)
RETURNS TABLE(id uuid, user_id uuid, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT sessions.id, sessions.user_id, sessions.created_at FROM auth.sessions AS sessions
  WHERE sessions.id = expected_session AND sessions.user_id = expected_subject
    AND nullif(current_setting('imulab.environment', true), '') IS NOT NULL
    AND nullif(current_setting('imulab.principal_id', true), '') IS NOT NULL
$$;
REVOKE ALL ON FUNCTION boundary_candidate.provider_session(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION boundary_candidate.provider_session(uuid,uuid) TO core04_runtime;

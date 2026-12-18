CREATE FUNCTION boundary_candidate.custom_access_token_hook(event jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
DECLARE
  claims jsonb := event -> 'claims';
  expected_user uuid;
  expected_session uuid;
  original_time timestamptz;
  original_ms bigint;
BEGIN
  IF current_user <> 'boundary_auth' THEN
    RAISE EXCEPTION 'synthetic Auth invoker required' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(event) IS DISTINCT FROM 'object' OR jsonb_typeof(claims) IS DISTINCT FROM 'object'
    OR coalesce(event ->> 'user_id', '') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    OR coalesce(claims ->> 'session_id', '') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    OR claims ->> 'sub' IS DISTINCT FROM event ->> 'user_id' THEN
    RAISE EXCEPTION 'invalid synthetic hook event' USING ERRCODE = '22023';
  END IF;
  expected_user := (event ->> 'user_id')::uuid;
  expected_session := (claims ->> 'session_id')::uuid;
  SELECT created_at INTO original_time FROM auth.sessions
    WHERE id = expected_session AND user_id = expected_user;
  IF original_time IS NULL OR NOT isfinite(original_time) OR original_time > clock_timestamp() THEN
    RAISE EXCEPTION 'original session metadata unavailable' USING ERRCODE = '22023';
  END IF;
  original_ms := floor(extract(epoch FROM original_time) * 1000)::bigint;
  IF original_ms < 0 OR original_ms > 9007199254740991
    OR (claims ? 'imulab_session_started_ms' AND claims -> 'imulab_session_started_ms' IS DISTINCT FROM to_jsonb(original_ms)) THEN
    RAISE EXCEPTION 'invalid original session anchor' USING ERRCODE = '22023';
  END IF;
  RETURN jsonb_set(event, '{claims}', claims || jsonb_build_object('imulab_session_started_ms', original_ms));
END $$;
ALTER FUNCTION boundary_candidate.custom_access_token_hook(jsonb) OWNER TO boundary_hook_owner;
REVOKE ALL ON FUNCTION boundary_candidate.custom_access_token_hook(jsonb) FROM PUBLIC, core04_runtime, core04_anon;
GRANT EXECUTE ON FUNCTION boundary_candidate.custom_access_token_hook(jsonb) TO boundary_auth;

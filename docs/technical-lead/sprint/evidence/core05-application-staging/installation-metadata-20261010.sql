BEGIN TRANSACTION READ ONLY;
SELECT jsonb_build_object(
  'default_privileges', (
    SELECT coalesce(jsonb_agg(x), '[]'::jsonb)
    FROM (
      SELECT pg_get_userbyid(d.defaclrole) AS owner,
        coalesce(n.nspname, 'GLOBAL') AS schema_name,
        d.defaclobjtype::text AS object_type, d.defaclacl::text AS acl
      FROM pg_default_acl d
      LEFT JOIN pg_namespace n ON n.oid=d.defaclnamespace
      WHERE d.defaclrole=(SELECT oid FROM pg_roles WHERE rolname=current_user)
      ORDER BY schema_name, object_type
    ) x
  ),
  'event_triggers', (
    SELECT coalesce(jsonb_agg(x), '[]'::jsonb)
    FROM (
      SELECT evtname, evtevent, evtenabled::text,
        evtfoid::regprocedure::text AS function_name
      FROM pg_event_trigger ORDER BY evtname
    ) x
  ),
  'owner_can_create_role', (SELECT rolcreaterole FROM pg_roles WHERE rolname=current_user)
) AS installation_metadata;
COMMIT;

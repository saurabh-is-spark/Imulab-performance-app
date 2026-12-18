-- Read-only observation of privileges and role facts that the Operation 1 safety checks depend on.
-- Run in the staging project's dashboard SQL editor as the postgres owner. No writes, no passwords.
-- Reports facts only. Paste the single JSON result back.
BEGIN READ ONLY;
SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='3s'; SET LOCAL idle_in_transaction_session_timeout='60s';
SELECT jsonb_build_object(
  'owner_role', (SELECT jsonb_build_object('name', rolname, 'super', rolsuper, 'bypassrls', rolbypassrls, 'createrole', rolcreaterole, 'createdb', rolcreatedb, 'replication', rolreplication)
    FROM pg_roles WHERE rolname = current_user),
  'default_acl', (SELECT coalesce(jsonb_agg(jsonb_build_object('role', pg_get_userbyid(defaclrole),
      'schema', CASE WHEN defaclnamespace = 0 THEN NULL ELSE defaclnamespace::regnamespace::text END, 'objtype', defaclobjtype, 'acl', defaclacl::text)
      ORDER BY pg_get_userbyid(defaclrole), defaclnamespace, defaclobjtype), '[]'::jsonb) FROM pg_default_acl),
  'schema_acl', (SELECT nspacl::text FROM pg_namespace WHERE nspname = 'imulab_private'),
  'table_grantees', (SELECT coalesce(jsonb_agg(DISTINCT grantee ORDER BY grantee), '[]'::jsonb) FROM (
      SELECT CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END AS grantee
      FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a
      WHERE c.relnamespace = 'imulab_private'::regnamespace AND c.relacl IS NOT NULL) g),
  'bypass_or_super_roles', (SELECT coalesce(jsonb_agg(rolname ORDER BY rolname), '[]'::jsonb) FROM pg_roles WHERE rolsuper OR rolbypassrls),
  'application_role_memberships', (SELECT coalesce(jsonb_agg(jsonb_build_object('role', pg_get_userbyid(roleid), 'member', pg_get_userbyid(member))
      ORDER BY pg_get_userbyid(roleid), pg_get_userbyid(member)), '[]'::jsonb) FROM pg_auth_members
      WHERE member IN (SELECT oid FROM pg_roles WHERE rolname IN ('imulab_session_runtime', 'imulab_identity_operator'))
         OR roleid IN (SELECT oid FROM pg_roles WHERE rolname IN ('imulab_session_runtime', 'imulab_identity_operator'))),
  'publications', (SELECT coalesce(jsonb_agg(jsonb_build_object('name', pubname, 'all_tables', puballtables, 'schemas', (SELECT coalesce(jsonb_agg(pnnspid::regnamespace::text), '[]'::jsonb) FROM pg_publication_namespace n WHERE n.pnpubid = p.oid),
      'application_tables', (SELECT coalesce(jsonb_agg(r.prrelid::regclass::text), '[]'::jsonb) FROM pg_publication_rel r JOIN pg_class c ON c.oid = r.prrelid WHERE r.prpubid = p.oid AND c.relnamespace = 'imulab_private'::regnamespace)) ORDER BY pubname), '[]'::jsonb) FROM pg_publication p),
  'rules_on_application_relations', (SELECT coalesce(jsonb_agg(jsonb_build_object('relation', c.relname, 'rule', r.rulename) ORDER BY c.relname, r.rulename), '[]'::jsonb)
      FROM pg_rewrite r JOIN pg_class c ON c.oid = r.ev_class WHERE c.relnamespace = 'imulab_private'::regnamespace),
  'event_triggers', (SELECT coalesce(jsonb_agg(jsonb_build_object('name', evtname, 'event', evtevent, 'enabled', evtenabled, 'function', evtfoid::regproc::text) ORDER BY evtname), '[]'::jsonb) FROM pg_event_trigger)
) AS profile_privileges;
COMMIT;

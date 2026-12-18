-- Diagnose the candidate's membership guard using catalog names/flags only.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SET LOCAL search_path = pg_catalog;
SELECT candidate.rolname, candidate.rolcanlogin, candidate.rolcreaterole,
  candidate.rolbypassrls, candidate.rolinherit,
  pg_has_role(candidate.oid,'postgres','MEMBER') AS member_postgres,
  pg_has_role(candidate.oid,'supabase_auth_admin','MEMBER') AS member_auth,
  pg_has_role(candidate.oid,'pg_read_all_data','MEMBER') AS member_read_all,
  pg_has_role(candidate.oid,'pg_write_all_data','MEMBER') AS member_write_all,
  (SELECT string_agg(root.rolname,',') FROM pg_roles root
    WHERE root.rolsuper AND pg_has_role(candidate.oid,root.oid,'MEMBER')) AS super_membership
FROM pg_roles candidate
WHERE NOT candidate.rolsuper AND candidate.rolname NOT IN ('postgres','supabase_auth_admin')
  AND (pg_has_role(candidate.oid,'postgres','MEMBER')
    OR pg_has_role(candidate.oid,'supabase_auth_admin','MEMBER')
    OR (candidate.rolname NOT IN ('pg_read_all_data','pg_write_all_data')
      AND (pg_has_role(candidate.oid,'pg_read_all_data','MEMBER')
        OR pg_has_role(candidate.oid,'pg_write_all_data','MEMBER')))
    OR EXISTS (SELECT 1 FROM pg_roles root WHERE root.rolsuper
      AND pg_has_role(candidate.oid,root.oid,'MEMBER')))
ORDER BY candidate.rolname;
ROLLBACK;

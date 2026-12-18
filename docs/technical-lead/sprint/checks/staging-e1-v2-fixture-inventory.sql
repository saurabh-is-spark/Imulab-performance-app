-- Read-only inventory of the v2 and prior synthetic fixtures and reserved canary.
-- No passwords, refresh tokens, mutations or unrelated Auth rows.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
WITH fixtures(alias, email) AS (VALUES
  ('canary', 'e1-email-canary-20261009@imulab.invalid'),
  ('A', 'e1-athlete-a-20261010-v2@imulab.invalid'),
  ('B', 'e1-athlete-b-20261010-v2@imulab.invalid'),
  ('priorA', 'e1-athlete-a-20261010@imulab.invalid'),
  ('priorB', 'e1-athlete-b-20261010@imulab.invalid')
), inventory AS (
  SELECT f.alias,
    (SELECT count(*) FROM auth.users u WHERE u.email = f.email) AS user_count,
    (SELECT coalesce(jsonb_agg(jsonb_build_object(
      'subject', u.id, 'email_confirmed', u.email_confirmed_at IS NOT NULL,
      'banned_until', u.banned_until
    ) ORDER BY u.id), '[]'::jsonb)
      FROM auth.users u WHERE u.email = f.email) AS subjects,
    (SELECT count(*) FROM auth.sessions s JOIN auth.users u ON u.id = s.user_id
      WHERE u.email = f.email) AS session_row_count,
    (SELECT count(*) FROM auth.identities i JOIN auth.users u ON u.id = i.user_id
      WHERE u.email = f.email) AS identity_row_count
  FROM fixtures f
)
SELECT to_jsonb(i) || jsonb_build_object(
  'observed_at', transaction_timestamp(),
  'operator', current_user
) AS synthetic_fixture_inventory
FROM inventory i
ORDER BY i.alias;
ROLLBACK;

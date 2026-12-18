-- Read-only observation of the two synthetic athletes at the staging identity provider.
-- Run in the staging project's dashboard SQL editor as the postgres owner. No writes, no passwords, no tokens.
-- Reports counts and booleans only. Paste the single JSON result back.
BEGIN READ ONLY;
SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='3s';
SELECT jsonb_build_object(
  'A', jsonb_build_object(
    'user_count', (SELECT count(*) FROM auth.users WHERE email='e1-athlete-a-20261010-v2@imulab.invalid'),
    'subject_matches', (SELECT coalesce(bool_and(id='d9cba130-64e3-4a90-87c1-70a362e0b3d6'::uuid), false) FROM auth.users WHERE email='e1-athlete-a-20261010-v2@imulab.invalid'),
    'confirmed', (SELECT coalesce(bool_and(email_confirmed_at IS NOT NULL), false) FROM auth.users WHERE email='e1-athlete-a-20261010-v2@imulab.invalid'),
    'banned_now', (SELECT coalesce(bool_or(banned_until IS NOT NULL AND banned_until > now()), false) FROM auth.users WHERE email='e1-athlete-a-20261010-v2@imulab.invalid'),
    'sessions', (SELECT count(*) FROM auth.sessions s JOIN auth.users u ON u.id=s.user_id WHERE u.email='e1-athlete-a-20261010-v2@imulab.invalid')),
  'B', jsonb_build_object(
    'user_count', (SELECT count(*) FROM auth.users WHERE email='e1-athlete-b-20261010-v2@imulab.invalid'),
    'subject_matches', (SELECT coalesce(bool_and(id='df80f9df-efc7-4500-99af-b558ce200f65'::uuid), false) FROM auth.users WHERE email='e1-athlete-b-20261010-v2@imulab.invalid'),
    'confirmed', (SELECT coalesce(bool_and(email_confirmed_at IS NOT NULL), false) FROM auth.users WHERE email='e1-athlete-b-20261010-v2@imulab.invalid'),
    'banned_now', (SELECT coalesce(bool_or(banned_until IS NOT NULL AND banned_until > now()), false) FROM auth.users WHERE email='e1-athlete-b-20261010-v2@imulab.invalid'),
    'sessions', (SELECT count(*) FROM auth.sessions s JOIN auth.users u ON u.id=s.user_id WHERE u.email='e1-athlete-b-20261010-v2@imulab.invalid'))
) AS profile_provider_state;
COMMIT;

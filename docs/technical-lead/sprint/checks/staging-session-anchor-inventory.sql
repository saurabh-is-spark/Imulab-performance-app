-- One bounded read of the two approved synthetic subjects during the probe window.
-- No password, JWT, refresh token, email, real customer row or provider mutation.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SET LOCAL search_path = pg_catalog;
SELECT clock_timestamp() AS observed_at,
  CASE user_id
    WHEN 'd9cba130-64e3-4a90-87c1-70a362e0b3d6'::uuid THEN 'A'
    WHEN 'df80f9df-efc7-4500-99af-b558ce200f65'::uuid THEN 'B'
  END AS athlete_alias,
  encode(sha256(convert_to(user_id::text,'UTF8')),'hex') AS subject_sha256,
  encode(sha256(convert_to(id::text,'UTF8')),'hex') AS session_sha256,
  floor(extract(epoch FROM created_at)*1000)::bigint AS original_created_ms,
  created_at IS NOT NULL AND isfinite(created_at) AND created_at <= clock_timestamp() AS source_valid
FROM auth.sessions
WHERE user_id IN ('d9cba130-64e3-4a90-87c1-70a362e0b3d6'::uuid,
  'df80f9df-efc7-4500-99af-b558ce200f65'::uuid)
ORDER BY athlete_alias,session_sha256;
ROLLBACK;

-- Executed individually in Supabase SQL Editor with Query source: Logs.
-- UI range: Last hour at approximately 22:30 UTC, including this explicit UTC window.
-- No raw messages, SQL statements, parameters, verifiers or credentials projected.

-- Q1: successful query, zero rows. This alone does not establish no errors.
SELECT timestamp, id, source, log_attributes['parsed.user_name'] AS role, log_attributes['parsed.sql_state_code'] AS sqlstate, log_attributes['parsed.error_severity'] AS severity, log_attributes['parsed.process_id'] AS backend_pid
FROM logs
WHERE source = 'postgres_logs'
AND timestamp >= toDateTime64('2026-10-11 21:46:40', 3, 'UTC')
AND timestamp <= toDateTime64('2026-10-11 21:47:15', 3, 'UTC')
AND log_attributes['parsed.user_name'] IN ('imulab_session_runtime','imulab_identity_operator')
ORDER BY timestamp ASC
LIMIT 50;

-- Q2: 14 rows, metadata CSV.
SELECT timestamp, id, source, log_attributes['parsed.user_name'] AS role, log_attributes['parsed.sql_state_code'] AS sqlstate, log_attributes['parsed.error_severity'] AS severity, log_attributes['parsed.process_id'] AS backend_pid
FROM logs
WHERE source IN ('postgres_logs','supavisor_logs')
AND timestamp >= toDateTime64('2026-10-11 21:46:40', 3, 'UTC')
AND timestamp <= toDateTime64('2026-10-11 21:47:15', 3, 'UTC')
ORDER BY timestamp ASC
LIMIT 100;

-- Q3: 28 field names, inspected in UI only, no CSV export.
SELECT arrayJoin(mapKeys(log_attributes)) AS field, count() AS events
FROM logs
WHERE source = 'supavisor_logs'
AND timestamp >= toDateTime64('2026-10-11 21:46:40', 3, 'UTC')
AND timestamp <= toDateTime64('2026-10-11 21:47:15', 3, 'UTC')
GROUP BY field ORDER BY field LIMIT 80;

-- Q4: 8 rows, pooler CSV. Word indicators are classifications, not raw messages.
SELECT timestamp, id, log_attributes['user'] AS role, log_attributes['level'] AS level, log_attributes['backend_pid'] AS backend_pid, log_attributes['state'] AS state, log_attributes['type'] AS type, log_attributes['context.function'] AS function, log_attributes['context.module'] AS module,
match(event_message, '(?i)authentication.*fail|password.*fail|invalid.password|28P01') AS auth_failure_words,
match(event_message, '(?i)timeout|timed.out') AS timeout_words,
match(event_message, '(?i)closed|disconnect|shutdown') AS close_words,
match(event_message, '(?i)permission.denied|42501') AS permission_words,
match(event_message, '(?i)ssl|tls|certificate') AS tls_words
FROM logs WHERE source = 'supavisor_logs'
AND timestamp >= toDateTime64('2026-10-11 21:46:40', 3, 'UTC')
AND timestamp <= toDateTime64('2026-10-11 21:47:15', 3, 'UTC')
ORDER BY timestamp ASC LIMIT 20;

-- Q5: 3 rows, classification CSV. Fixed boolean projections only.
SELECT timestamp, id, log_attributes['user'] AS role, log_attributes['state'] AS state,
positionCaseInsensitive(event_message, '28P01') > 0 AS sqlstate_28p01,
positionCaseInsensitive(event_message, 'password authentication failed') > 0 AS password_authentication_failed,
positionCaseInsensitive(event_message, 'Wrong password') > 0 AS wrong_password,
positionCaseInsensitive(event_message, 'Authentication error') > 0 AS authentication_error,
positionCaseInsensitive(event_message, 'EAUTHQUERY') > 0 AS eauthquery,
positionCaseInsensitive(event_message, 'invalid secret') > 0 AS invalid_secret,
positionCaseInsensitive(event_message, 'SASL') > 0 AS sasl,
positionCaseInsensitive(event_message, 'signature') > 0 AS signature,
positionCaseInsensitive(event_message, 'proof') > 0 AS proof,
positionCaseInsensitive(event_message, 'expired') > 0 AS expired,
positionCaseInsensitive(event_message, 'Circuit breaker') > 0 AS circuit_breaker
FROM logs WHERE source = 'supavisor_logs' AND log_attributes['user'] = 'imulab_session_runtime' AND log_attributes['level'] = 'error'
AND timestamp >= toDateTime64('2026-10-11 21:46:40', 3, 'UTC')
AND timestamp <= toDateTime64('2026-10-11 21:47:15', 3, 'UTC')
ORDER BY timestamp ASC LIMIT 10;

-- Q6: 3 rows, exact-run correlation CSV. Two client events match the consumed run.
SELECT timestamp, id, log_attributes['user'] AS role, log_attributes['state'] AS state,
log_attributes['app_name'] = 'imulab-bind-538e1270-6073-46e6-80e9-cfd44a9598d7' AS exact_run_label,
log_attributes['app_name'] != '' AS label_present
FROM logs WHERE source = 'supavisor_logs' AND log_attributes['user'] = 'imulab_session_runtime' AND log_attributes['level'] = 'error'
AND timestamp >= toDateTime64('2026-10-11 21:46:40', 3, 'UTC')
AND timestamp <= toDateTime64('2026-10-11 21:47:15', 3, 'UTC')
ORDER BY timestamp ASC LIMIT 10;

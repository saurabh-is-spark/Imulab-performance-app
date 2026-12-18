-- Read-only clock observation after run11's AFTER_VALIDATOR_CLOCK failure.
-- No Auth rows, credentials, settings or provider-owned objects are changed.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
WITH observed AS MATERIALIZED (SELECT clock_timestamp() AS instant)
SELECT instant AS provider_utc,
  floor(extract(epoch FROM instant)*1000)::bigint AS provider_unix_ms
FROM observed;
ROLLBACK;

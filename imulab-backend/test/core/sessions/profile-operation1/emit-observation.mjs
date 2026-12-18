// Emits the read-only metadata digest observation for the owner's dashboard from the same expression the install uses.
import { writeFile } from "node:fs/promises";
import { STAGING_LEGACY_METADATA_DIGEST, legacyMetadataDigestSql, pinned, staging } from "./build-package.mjs";

export const observationSql = (owner = staging.owner) => `-- Read-only: computes the application metadata digest that Operation 1's safety check compares with the value the reviewed install pinned.
-- Run in the staging project's dashboard SQL editor as the postgres owner. No writes, no passwords. Paste the single JSON result back.
BEGIN READ ONLY;
SET LOCAL search_path=pg_catalog; SET LOCAL standard_conforming_strings=on;
SET LOCAL statement_timeout='30s'; SET LOCAL lock_timeout='5s'; SET LOCAL idle_in_transaction_session_timeout='120s';
SELECT jsonb_build_object(
  'observed', ${legacyMetadataDigestSql(owner)},
  'expected', '${STAGING_LEGACY_METADATA_DIGEST}'
) AS profile_metadata_digest;
COMMIT;
`;

/** Read-only diagnosis of why the install's ledger comparison might disagree with the observed ledger. */
export const ledgerDiagnosisSql = () => {
  const lines = pinned.ledger.map(([name, sum], i) => `${i + 1}:${name}:${sum}`);
  const array = `ARRAY[${lines.map(l => `'${l}'`).join(", ")}]::text[]`;
  return `-- Read-only: shows exactly how the install's ledger comparison sees the migration ledger, and that nothing has changed.
-- Run in the staging project's dashboard SQL editor as the postgres owner. No writes, no passwords. Paste the single JSON result back.
BEGIN READ ONLY;
SET LOCAL search_path=pg_catalog; SET LOCAL standard_conforming_strings=on;
SET LOCAL statement_timeout='30s'; SET LOCAL lock_timeout='5s'; SET LOCAL idle_in_transaction_session_timeout='120s';
SELECT jsonb_build_object(
  'install_check_would_pass', (SELECT array_agg(version||':'||name||':'||checksum ORDER BY version) FROM imulab_private.schema_migrations) IS NOT DISTINCT FROM ${array},
  'observed', (SELECT jsonb_agg(jsonb_build_object('version', version, 'version_type', pg_typeof(version)::text, 'name_length', length(name), 'checksum_length', length(checksum),
      'text', version||':'||name||':'||checksum, 'md5', md5(version||':'||name||':'||checksum)) ORDER BY version) FROM imulab_private.schema_migrations),
  'expected', jsonb_build_array(${lines.map(l => `jsonb_build_object('text', '${l}', 'md5', md5('${l}'))`).join(", ")}),
  'session', jsonb_build_object('search_path', current_setting('search_path'), 'user', current_user, 'in_recovery', pg_is_in_recovery(), 'server_version_num', current_setting('server_version_num')),
  'unchanged', jsonb_build_object('athlete_profiles_exists', to_regclass('imulab_private.athlete_profiles') IS NOT NULL,
    'ledger_rows', (SELECT count(*) FROM imulab_private.schema_migrations), 'users', (SELECT count(*) FROM imulab_private.users),
    'principals', (SELECT count(*) FROM imulab_private.identity_principals), 'capabilities', (SELECT count(*) FROM imulab_private.identity_capabilities),
    'bootstraps', (SELECT count(*) FROM imulab_private.identity_bootstraps), 'fences', (SELECT count(*) FROM imulab_private.fences))
) AS profile_ledger_diagnosis;
COMMIT;
`;
};

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  await writeFile(new URL("../../../../../docs/technical-lead/sprint/checks/profile-observe-metadata-digest.sql", import.meta.url), observationSql());
  await writeFile(new URL("../../../../../docs/technical-lead/sprint/checks/profile-diagnose-ledger.sql", import.meta.url), ledgerDiagnosisSql());
  console.log("written");
}

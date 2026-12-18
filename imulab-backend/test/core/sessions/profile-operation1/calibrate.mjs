// Computes the table definition digest from migration 4 applied to a disposable local PostgreSQL and writes it to pins.json.
// Run once after migration 4 changes (needs CORE04_TOOL_ROOT and CORE04_POSTGRES_BIN), then rebuild with build-package.mjs.
import { readFile, writeFile } from "node:fs/promises";
import { startPostgres } from "../../persistence/postgres.mjs";
import { migrationFiles } from "../../../../src/persistence/migrate.mjs";
import * as accepted from "../application-install/accepted/persistence/migrate.mjs";
import { readMigration4, staging, tableDefinitionDigestSql } from "./build-package.mjs";

const database = await startPostgres({ migrationPrefix: migrationFiles.slice(0, 3) });
try {
  const admin = database.pool("core04_migrator");
  for (const role of [staging.runtimeRole, staging.operatorRole]) {
    await admin.query(`CREATE ROLE ${role} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS`);
  }
  await accepted.grantRuntime(admin, staging.runtimeRole);
  await admin.query(await readMigration4());
  await admin.query(`REVOKE ALL ON imulab_private.athlete_profiles FROM "${staging.runtimeRole}"; REVOKE ALL (environment, id, revision, data) ON imulab_private.athlete_profiles FROM "${staging.runtimeRole}";
    GRANT SELECT, INSERT, UPDATE ON imulab_private.athlete_profiles TO "${staging.runtimeRole}";
    REVOKE ALL ON imulab_private.athlete_profiles FROM "${staging.operatorRole}"; REVOKE ALL (environment, id, revision, data) ON imulab_private.athlete_profiles FROM "${staging.operatorRole}";`);
  const digest = (await admin.query(`SELECT ${tableDefinitionDigestSql()} AS digest`)).rows[0].digest;
  const url = new URL("pins.json", import.meta.url);
  const pins = JSON.parse(await readFile(url, "utf8"));
  await writeFile(url, `${JSON.stringify({ ...pins, tableDefinitionDigest: digest }, null, 2)}\n`);
  console.log(JSON.stringify({ tableDefinitionDigest: digest }));
} finally { await database.dispose(); }

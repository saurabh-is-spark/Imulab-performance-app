import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fail, safeDatabaseError } from "./errors.mjs";

export const migrationFiles = Object.freeze(["0001_repository.sql", "0002_legacy_records.sql", "0003_trusted_sessions.sql", "0004_athlete_profiles.sql", "0005_lab_quarantine.sql"]);

const identityRuntime = Object.freeze({
  identity_bootstraps: [], identity_principals: ["SELECT"], identity_capabilities: ["SELECT"], identity_assignments: ["SELECT"],
  identity_sessions: ["SELECT, INSERT", "UPDATE (last_activity_at, revoked_at, revocation_reason)"],
  identity_audit: ["INSERT"], identity_cleanup: ["INSERT"],
});

async function safeRole(client, role) {
  const result = await client.query(`SELECT rolsuper, rolbypassrls, rolcreaterole, rolcreatedb, rolreplication, rolinherit,
    pg_has_role(oid, (SELECT nspowner FROM pg_namespace WHERE nspname='imulab_private'), 'MEMBER') AS owns_schema,
    EXISTS (SELECT 1 FROM pg_auth_members WHERE member=pg_roles.oid) AS has_membership
    FROM pg_roles WHERE rolname=$1`, [role]);
  if (result.rowCount !== 1 || Object.values(result.rows[0]).some(Boolean)) fail("UNSAFE_RUNTIME_ROLE");
}

async function revokeTable(client, table, role) {
  if (!/^[a-z_]+$/.test(table)) fail("UNEXPECTED_SCHEMA");
  await client.query(`REVOKE ALL ON imulab_private.${table} FROM "${role}"`);
  const result = await client.query(`SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) AS columns
    FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped`, [`imulab_private.${table}`]);
  await client.query(`REVOKE ALL (${result.rows[0].columns}) ON imulab_private.${table} FROM "${role}"`);
}

export async function loadMigrations(directory = new URL("./migrations/", import.meta.url)) {
  return Promise.all(migrationFiles.map(async (name) => {
    const sql = await readFile(new URL(name, directory), "utf8");
    return { name, sql, checksum: createHash("sha256").update(sql).digest("hex") };
  }));
}

export async function migrate(pool, migrations) {
  migrations ??= await loadMigrations();
  const client = await pool.connect();
  let locked = false;
  try {
    if (!migrations.length || migrations.some((entry, index) =>
      entry.name !== migrationFiles[index] || entry.checksum !== createHash("sha256").update(entry.sql).digest("hex"))) {
      fail("INVALID_MIGRATION_MANIFEST");
    }
    await client.query("SELECT pg_advisory_lock(19482026, 4)");
    locked = true;
    await client.query("BEGIN");
    await client.query("CREATE SCHEMA IF NOT EXISTS imulab_private");
    await client.query("REVOKE ALL ON SCHEMA imulab_private FROM PUBLIC");
    await client.query(`CREATE TABLE IF NOT EXISTS imulab_private.schema_migrations (
      version integer PRIMARY KEY CHECK (version > 0), name text NOT NULL UNIQUE,
      checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT clock_timestamp())`);
    await client.query("REVOKE ALL ON imulab_private.schema_migrations FROM PUBLIC");
    const { rows } = await client.query("SELECT version, name, checksum FROM imulab_private.schema_migrations ORDER BY version");
    if (rows.some((row, index) => row.version !== index + 1 ||
      row.name !== migrations[index]?.name || row.checksum !== migrations[index]?.checksum)) fail("MIGRATION_HISTORY_MISMATCH");
    for (let index = rows.length; index < migrations.length; index += 1) {
      const migration = migrations[index];
      await client.query(migration.sql);
      await client.query("INSERT INTO imulab_private.schema_migrations(version, name, checksum) VALUES ($1, $2, $3)",
        [index + 1, migration.name, migration.checksum]);
    }
    await client.query("COMMIT");
    return { version: migrations.length, applied: migrations.length - rows.length };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw safeDatabaseError(error);
  } finally {
    let broken = false;
    if (locked) await client.query("SELECT pg_advisory_unlock(19482026, 4)").catch(() => { broken = true; });
    client.release(broken);
  }
}

export async function grantRuntime(pool, role) {
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(role)) fail("INVALID_RUNTIME_ROLE");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await safeRole(client, role);
    await client.query(`REVOKE CREATE ON SCHEMA imulab_private FROM "${role}"`);
    await client.query(`GRANT USAGE ON SCHEMA imulab_private TO "${role}"`);
    await client.query(`GRANT EXECUTE ON FUNCTION imulab_private.valid_record(jsonb, text, integer) TO "${role}"`);
    const { rows } = await client.query(`SELECT tablename FROM pg_tables WHERE schemaname = 'imulab_private'`);
    const identityInstalled = rows.some(row => row.tablename === "identity_principals");
    for (const { tablename } of rows) {
      await revokeTable(client, tablename, role);
      if (tablename === "schema_migrations") continue;
      if (identityInstalled && tablename === "subject_mappings") {
        await client.query(`GRANT SELECT ON imulab_private.subject_mappings TO "${role}"`);
        continue;
      }
      if (Object.hasOwn(identityRuntime, tablename)) {
        for (const rights of identityRuntime[tablename]) await client.query(`GRANT ${rights} ON imulab_private.${tablename} TO "${role}"`);
        continue;
      }
      if (tablename.startsWith("identity_")) fail("UNEXPECTED_SCHEMA");
      const rights = ["audit", "record_history", "subject_mappings", "operations", "inbox", "inbox_collisions", "reservation_groups", "reservation_legs"].includes(tablename)
        ? "SELECT, INSERT" : "SELECT, INSERT, UPDATE";
      await client.query(`GRANT ${rights} ON imulab_private.${tablename} TO "${role}"`);
      if (tablename === "reservation_groups") {
        await client.query(`GRANT UPDATE (revision) ON imulab_private.reservation_groups TO "${role}"`);
      }
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw safeDatabaseError(error);
  } finally { client.release(); }
}

export async function grantIdentityOperator(pool, { role, environment, issuer } = {}) {
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(role ?? "") || !/^[a-z][a-z0-9_-]{0,63}$/.test(environment ?? "") ||
      !/^https:\/\/[a-z0-9]{20}\.supabase\.co\/auth\/v1$/.test(issuer ?? "")) fail("INVALID_RUNTIME_ROLE");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await safeRole(client, role);
    if ((await client.query("SELECT has_table_privilege($1,'imulab_private.identity_sessions','INSERT') AS runtime", [role])).rows[0].runtime) {
      fail("UNSAFE_RUNTIME_ROLE");
    }
    await client.query(`REVOKE CREATE ON SCHEMA imulab_private FROM "${role}"`);
    await client.query(`GRANT USAGE ON SCHEMA imulab_private TO "${role}"`);
    const tables = (await client.query("SELECT tablename FROM pg_tables WHERE schemaname='imulab_private'")).rows;
    for (const { tablename } of tables) await revokeTable(client, tablename, role);
    const grants = { identity_bootstraps: "SELECT", identity_principals: "SELECT, INSERT",
      subject_mappings: "SELECT, INSERT", fences: "SELECT, INSERT", identity_audit: "SELECT, INSERT" };
    for (const [table, rights] of Object.entries(grants)) {
      await client.query(`GRANT ${rights} ON imulab_private.${table} TO "${role}"`);
      const policy = `operator_${createHash("sha256").update(role).digest("hex").slice(0, 32)}`;
      await client.query(`DROP POLICY IF EXISTS "${policy}" ON imulab_private.${table}`);
      const scope = `environment='${environment}'${["identity_bootstraps", "identity_principals", "subject_mappings"].includes(table) ? ` AND issuer='${issuer}'` : ""}`;
      await client.query(`CREATE POLICY "${policy}" ON imulab_private.${table} AS RESTRICTIVE TO "${role}"
        USING (${scope}) WITH CHECK (${scope})`);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw safeDatabaseError(error);
  } finally { client.release(); }
}

import { networkAttempts } from "../../platform-e1/boundary-candidate/local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { startPostgres } from "../../persistence/postgres.mjs";
import { buildLocalInstallPackage, providerSnapshotSql, sourceHashes, target } from "./build-package.mjs";

test("staging SQL package is deterministic, atomic, restricted and drift-detecting", { timeout: 60000 }, async context => {
  const database = await startPostgres({ migrationPrefix: ["0001_repository.sql", "0002_legacy_records.sql"] });
  let client;
  try {
    client = await database.pool("core04_migrator", 1).connect();
    await client.query(`DROP SCHEMA imulab_private CASCADE;
      CREATE ROLE postgres NOLOGIN NOSUPERUSER CREATEROLE CREATEDB INHERIT;
      ALTER DATABASE postgres OWNER TO postgres;
      CREATE ROLE supabase_auth_admin NOLOGIN;
      CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN;
      CREATE SCHEMA storage AUTHORIZATION postgres;
      CREATE SCHEMA imulab_staging_session_claims AUTHORIZATION postgres;
      CREATE FUNCTION public.packaging_event() RETURNS event_trigger LANGUAGE plpgsql AS $$BEGIN RETURN; END$$;
      CREATE EVENT TRIGGER packaging_ddl_sentinel ON ddl_command_end EXECUTE FUNCTION public.packaging_event();
      CREATE EVENT TRIGGER packaging_drop_sentinel ON sql_drop EXECUTE FUNCTION public.packaging_event();
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public, storage GRANT ALL ON TABLES TO anon, authenticated, service_role;
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public, storage GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public, storage REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public, storage GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
      SET SESSION AUTHORIZATION postgres;
      GRANT USAGE ON SCHEMA imulab_staging_session_claims TO supabase_auth_admin;`);
    const providerBefore = (await client.query(providerSnapshotSql)).rows[0];
    const absent = async () => {
      const result = await client.query(`SELECT
        EXISTS (SELECT 1 FROM pg_namespace WHERE nspname='imulab_private') AS schema_exists,
        EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator')) AS roles_exist`);
      assert.deepEqual(result.rows[0], { schema_exists: false, roles_exist: false });
      assert.deepEqual((await client.query(providerSnapshotSql)).rows[0], providerBefore);
    };
    const rejectAndRollback = async (sql, message) => {
      try { await assert.rejects(client.query(sql), message); }
      finally { await client.query("ROLLBACK"); }
    };
    await assert.rejects(buildLocalInstallPackage({ connectionParameters: { host: "remote-host" } }));
    const built = await buildLocalInstallPackage(client);
    await absent();
    const repeated = await buildLocalInstallPackage(client);
    assert.deepEqual(repeated, built);
    await absent();
    assert.match(built.installSql, /BEGIN ISOLATION LEVEL SERIALIZABLE/);
    assert.equal((built.installSql.match(/^COMMIT;$/gm) ?? []).length, 1);
    assert.equal((built.installSql.match(/^SAVEPOINT accepted_phase_/gm) ?? []).length, 3);
    assert.doesNotMatch(built.installSql, /pg_advisory_lock\(/);
    assert.deepEqual(built.manifest.sourceHashes, sourceHashes);

    await client.query("CREATE SCHEMA imulab_private");
    await rejectAndRollback(built.installSql, /INSTALL_REQUIRES_EMPTY_APPLICATION_STORE/);
    assert.equal((await client.query("SELECT to_regnamespace('imulab_private') IS NOT NULL AS retained")).rows[0].retained, true);
    await client.query("DROP SCHEMA imulab_private");
    await absent();
    await client.query(`CREATE ROLE ${target.runtimeRole} NOLOGIN`);
    await rejectAndRollback(built.installSql, /INSTALL_REQUIRES_EMPTY_APPLICATION_STORE/);
    await client.query(`DROP ROLE ${target.runtimeRole}`);
    await absent();

    await rejectAndRollback(built.installSql.replace(/\nCOMMIT;\n$/, "\nSELECT packaging_deliberate_failure();\nCOMMIT;\n"), /packaging_deliberate_failure/);
    await absent();
    const injectedAcl = built.installSql.replace("DO $proof$", "GRANT SELECT ON imulab_private.identity_sessions TO anon;\nDO $proof$");
    await rejectAndRollback(injectedAcl, /INSTALL_APPLICATION_METADATA_MISMATCH/);
    await absent();

    const results = await client.query(built.installSql);
    assert.equal(results.at(-1).command, "COMMIT");
    const verified = await client.query(built.verifySql);
    assert.equal(verified.at(-1).command, "COMMIT");
    assert.equal(verified.at(-2).rows[0].installation_receipt.state, "metadata_verified_read_only");
    assert.equal(verified.at(-2).rows[0].installation_receipt.application_metadata_sha256, built.manifest.applicationMetadataSha256);
    assert.deepEqual((await client.query(`SELECT rolname, rolcanlogin FROM pg_roles
      WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator') ORDER BY rolname`)).rows,
    [{ rolname: target.operatorRole, rolcanlogin: false }, { rolname: target.runtimeRole, rolcanlogin: false }]);
    assert.deepEqual((await client.query("SELECT version, checksum FROM imulab_private.schema_migrations ORDER BY version")).rows,
      Object.entries(sourceHashes).filter(([name]) => name.endsWith(".sql")).map(([, checksum], index) => ({ version: index + 1, checksum })));
    assert.deepEqual((await client.query(providerSnapshotSql)).rows[0], providerBefore);
    await rejectAndRollback(built.installSql, /INSTALL_REQUIRES_EMPTY_APPLICATION_STORE/);
    await client.query(built.verifySql);
    await client.query(`REVOKE UPDATE (last_activity_at) ON imulab_private.identity_sessions FROM ${target.runtimeRole}`);
    await rejectAndRollback(built.verifySql, /INSTALL_APPLICATION_METADATA_MISMATCH/);
    assert.deepEqual((await client.query(providerSnapshotSql)).rows[0], providerBefore);

    const artifacts = { "install.sql": built.installSql, "verify.sql": built.verifySql, "manifest.json": JSON.stringify(built.manifest, null, 2) + "\n" };
    for (const [name, content] of Object.entries(artifacts)) {
      const destination = new URL(name, import.meta.url);
      if (process.env.CORE05_WRITE_INSTALL_PACKAGE === "1") await writeFile(destination, content);
      else assert.equal(await readFile(destination, "utf8"), content, `${name} must match deterministic accepted-source emission`);
    }
    context.diagnostic(`PostgreSQL ${database.version}; application metadata ${built.manifest.applicationMetadataSha256}`);
  } finally {
    client?.release();
    await database.dispose();
    assert.equal(existsSync(database.directory), false);
    assert.deepEqual(networkAttempts, []);
    context.diagnostic("Disposable cluster removed; zero network attempts; no managed access.");
  }
});

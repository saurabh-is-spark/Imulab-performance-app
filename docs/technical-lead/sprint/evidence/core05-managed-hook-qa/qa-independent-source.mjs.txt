import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";

const root = process.env.CORE05_HOOK_ROOT;
assert.ok(root, "CORE05_HOOK_ROOT must identify the isolated d66942b archive");
const directory = path.join(root, "imulab-backend/test/core/platform-e1");
const expectedHashes = {
  install: "1b6a530faf354b1df3486e2d6016b90785cfa7cd0702f96bbb382cce6844d8f5",
  preflight: "dea23b9d01b362ac6b56e57993760cafcb14dd7f41233689157e12de089a8c21",
  verify: "0456f3ffbcba80065a5078b88ab58fd97bc15e85d3567133c1b925e5cfb6c241",
  rollback: "de95d726ff550d51239078bbe56c2d081070edd4af9501872ab3338ffc4083fd",
};
const sql = Object.fromEntries(Object.entries(expectedHashes).map(([name, expected]) => {
  const source = readFileSync(path.join(directory, "managed-hook-candidate", `${name}.sql`), "utf8");
  assert.equal(createHash("sha256").update(source).digest("hex"), expected);
  return [name, source];
}));
const { networkAttempts } = await import(pathToFileURL(path.join(directory, "boundary-candidate/local-only.mjs")));
const { startPostgres } = await import(pathToFileURL(path.join(root, "imulab-backend/test/core/persistence/postgres.mjs")));
const schema = "imulab_staging_session_claims";
const signature = `${schema}.custom_access_token_hook(jsonb)`;
const subject = "d9cba130-64e3-4a90-87c1-70a362e0b3d6";
const sessionId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

test("QA pinned hook package: independent approval, membership, ACL and rollback probes", { timeout: 60000 }, async (suite) => {
  const database = await startPostgres();
  suite.after(async () => {
    await database.dispose();
    assert.equal(existsSync(database.directory), false);
    assert.deepEqual(networkAttempts, []);
    suite.diagnostic("QA cleanup: cluster/socket removed; zero external network attempts");
  });
  const bootstrap = database.pool("core04_migrator");
  assert.equal((await bootstrap.query("SHOW server_version_num")).rows[0].server_version_num, "170006");
  assert.equal((await bootstrap.query("SHOW listen_addresses")).rows[0].listen_addresses, "");
  assert.equal((await bootstrap.query("SHOW unix_socket_permissions")).rows[0].unix_socket_permissions, "0700");
  await bootstrap.query(`CREATE ROLE postgres LOGIN NOSUPERUSER CREATEROLE CREATEDB BYPASSRLS INHERIT;
    CREATE ROLE supabase_auth_admin LOGIN NOSUPERUSER CREATEROLE NOCREATEDB NOBYPASSRLS NOINHERIT;
    CREATE ROLE supabase_admin NOLOGIN SUPERUSER;
    CREATE ROLE supabase_etl_admin LOGIN NOSUPERUSER NOCREATEROLE BYPASSRLS INHERIT;
    CREATE ROLE supabase_read_only_user LOGIN NOSUPERUSER NOCREATEROLE BYPASSRLS INHERIT;
    GRANT pg_read_all_data TO supabase_etl_admin,supabase_read_only_user;
    GRANT pg_read_all_data TO postgres WITH ADMIN OPTION;
    CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN BYPASSRLS; CREATE ROLE authenticator LOGIN NOINHERIT;
    CREATE ROLE qa_hook_runtime LOGIN NOINHERIT; CREATE ROLE qa_hook_member NOLOGIN NOINHERIT`);
  let counter = 0;
  const scenario = (name, work) => suite.test(name, async (context) => {
    counter += 1;
    const databaseName = `qa_hook_${counter}`;
    await bootstrap.query(`CREATE DATABASE ${databaseName} OWNER postgres`);
    const admin = database.pool("core04_migrator", 2, databaseName);
    await admin.query(`CREATE SCHEMA auth AUTHORIZATION supabase_admin;
      REVOKE ALL ON SCHEMA auth FROM PUBLIC;
      GRANT USAGE ON SCHEMA auth TO supabase_auth_admin;
      CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid NOT NULL,created_at timestamptz);
      ALTER TABLE auth.sessions OWNER TO supabase_auth_admin;
      ALTER TABLE auth.sessions ENABLE ROW LEVEL SECURITY`);
    const operator = await database.pool("postgres", 1, databaseName).connect();
    context.after(() => operator.release());
    const execute = async (name) => {
      try { return await operator.query(sql[name]); }
      catch (error) { await operator.query("ROLLBACK"); throw error; }
    };
    const setup = {
      admin, operator, execute,
      pool: (role) => database.pool(role, 1, databaseName),
      approve: () => operator.query("SET imulab.session_claims_install_ack='rmypuzdijophgopiyixy:v2-reviewed'"),
      disable: () => operator.query("SET imulab.session_claims_disabled_ack='rmypuzdijophgopiyixy:disabled-reviewed'"),
      async present(expected) {
        assert.equal((await admin.query("SELECT to_regnamespace($1) IS NOT NULL AS present", [schema])).rows[0].present, expected);
      },
    };
    await work(setup);
    assert.equal((await admin.query(`SELECT count(*)::int AS active FROM pg_stat_activity
      WHERE datname=current_database() AND pid<>pg_backend_pid() AND xact_start IS NOT NULL`)).rows[0].active, 0);
  });

  await scenario("metadata-only success is not account inventory; exact acknowledgement and missing source deny", async (setup) => {
    await setup.execute("preflight");
    assert.equal((await setup.admin.query("SELECT count(*)::int AS count FROM auth.sessions")).rows[0].count, 0);
    await setup.operator.query("SET imulab.session_claims_install_ack='wrong-project:v2-reviewed'");
    await assert.rejects(setup.execute("install"), { code: "55000" });
    await setup.present(false);
    await setup.approve(); await setup.execute("install"); await setup.execute("verify");
    const auth = setup.pool("supabase_auth_admin");
    const event = { user_id: subject, claims: { sub: subject, session_id: sessionId, custom: { preserved: true } } };
    await assert.rejects(auth.query(`SELECT ${schema}.custom_access_token_hook($1)`, [event]), { code: "22023" });
    await setup.admin.query("INSERT INTO auth.sessions VALUES ($1,$2,'2020-01-01T00:00:00.000999Z')", [sessionId, subject]);
    const output = (await auth.query(`SELECT ${schema}.custom_access_token_hook($1) AS event`, [event])).rows[0].event;
    assert.deepEqual(output, { ...event, claims: { ...event.claims, imulab_session_started_ms: 1577836800000 } });
    await assert.rejects(setup.execute("rollback"), { code: "55000" });
    await setup.present(true);
    await setup.disable(); await setup.execute("rollback"); await setup.present(false);
    assert.equal((await setup.admin.query("SELECT count(*)::int AS count FROM auth.sessions")).rows[0].count, 1);
  });

  await scenario("ordinary LOGIN cannot spoof operator authority even with the acknowledgement", async (setup) => {
    const runtime = await setup.pool("qa_hook_runtime").connect();
    try {
      await runtime.query("SET imulab.session_claims_install_ack='rmypuzdijophgopiyixy:v2-reviewed'");
      await assert.rejects(runtime.query(sql.install), { code: "42501" });
      await runtime.query("ROLLBACK");
      for (const role of ["postgres", "supabase_auth_admin", "supabase_admin", "supabase_etl_admin", "supabase_read_only_user"]) {
        await assert.rejects(runtime.query(`SET ROLE ${role}`), { code: "42501" });
      }
    } finally { runtime.release(); }
    await setup.present(false);
  });

  await scenario("transitive ADMIN-only provider-role membership is rejected, not treated as harmless NOINHERIT", async (setup) => {
    await setup.execute("preflight"); await setup.approve();
    const grant = async () => bootstrap.query(`GRANT supabase_read_only_user TO qa_hook_member WITH ADMIN TRUE, INHERIT FALSE, SET FALSE;
      GRANT qa_hook_member TO qa_hook_runtime WITH INHERIT FALSE, SET TRUE`);
    const restore = async () => bootstrap.query("REVOKE qa_hook_member FROM qa_hook_runtime; REVOKE supabase_read_only_user FROM qa_hook_member");
    try {
      await grant();
      assert.equal((await bootstrap.query("SELECT pg_has_role('qa_hook_runtime','supabase_read_only_user','MEMBER') AS member")).rows[0].member, true);
      await assert.rejects(setup.execute("preflight"), { code: "55000" });
      await assert.rejects(setup.execute("install"), { code: "55000" });
      await setup.present(false);
    } finally { await restore(); }
    await setup.execute("install");
    try { await grant(); await assert.rejects(setup.execute("verify"), { code: "55000" }); }
    finally { await restore(); }
    await setup.execute("verify"); await setup.disable(); await setup.execute("rollback");
  });

  await scenario("named provider roles retain only inherent USAGE; CREATE drift blocks verify and rollback", async (setup) => {
    await setup.approve(); await setup.execute("install"); await setup.disable();
    for (const role of ["supabase_etl_admin", "supabase_read_only_user"]) {
      assert.deepEqual((await setup.admin.query(`SELECT has_schema_privilege($1,$2,'USAGE') AS usage,
        has_schema_privilege($1,$2,'CREATE') AS create,has_function_privilege($1,$3,'EXECUTE') AS execute`, [role, schema, signature])).rows[0],
      { usage: true, create: false, execute: false });
      await setup.operator.query(`GRANT CREATE ON SCHEMA ${schema} TO ${role}`);
      await assert.rejects(setup.execute("verify"), { code: "55000" });
      await assert.rejects(setup.execute("rollback"), { code: "55000" });
      await setup.present(true);
      await setup.operator.query(`REVOKE CREATE ON SCHEMA ${schema} FROM ${role}`);
      await setup.execute("verify");
    }
    await setup.execute("rollback"); await setup.present(false);
  });

  await scenario("predefined read-all USAGE exemption never permits hook EXECUTE", async (setup) => {
    await setup.approve(); await setup.execute("install"); await setup.disable();
    await setup.operator.query(`GRANT EXECUTE ON FUNCTION ${signature} TO pg_read_all_data`);
    await assert.rejects(setup.execute("verify"), { code: "55000" });
    await assert.rejects(setup.execute("rollback"), { code: "55000" });
    await setup.present(true);
    await setup.operator.query(`REVOKE EXECUTE ON FUNCTION ${signature} FROM pg_read_all_data`);
    await setup.execute("verify"); await setup.execute("rollback"); await setup.present(false);
  });

  await scenario("guarded rollback preserves an unexpected namespace type rather than cascading", async (setup) => {
    await setup.approve(); await setup.execute("install"); await setup.disable();
    await setup.operator.query(`CREATE TYPE ${schema}.qa_marker AS ENUM ('keep')`);
    await assert.rejects(setup.execute("verify"), { code: "55000" });
    await assert.rejects(setup.execute("rollback"), { code: "55000" });
    assert.notEqual((await setup.admin.query("SELECT to_regtype($1) AS marker", [`${schema}.qa_marker`])).rows[0].marker, null);
    await setup.present(true);
    await setup.operator.query(`DROP TYPE ${schema}.qa_marker RESTRICT`);
    await setup.execute("verify"); await setup.execute("rollback"); await setup.present(false);
  });
});

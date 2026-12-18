import { networkAttempts } from "../boundary-candidate/local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { startPostgres } from "../../persistence/postgres.mjs";
import { syntheticFixture } from "../fixture.mjs";
import { verifyProbeJwt } from "../probe.mjs";

const sql = Object.fromEntries(["install", "preflight", "verify", "rollback"].map((name) =>
  [name, readFileSync(new URL(`./${name}.sql`, import.meta.url), "utf8")]));
const schema = "imulab_staging_session_claims";
const signature = `${schema}.custom_access_token_hook(jsonb)`;
const subjects = ["d9cba130-64e3-4a90-87c1-70a362e0b3d6", "df80f9df-efc7-4500-99af-b558ce200f65"];
const sessionIds = ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"];
const unallowedSubject = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const expectedBody = createHash("sha256").update(sql.install.split("$hook$")[1]).digest("hex");

test("managed hook PACKAGE ONLY: real disposable PostgreSQL", { timeout: 60000 }, async (suite) => {
  const database = await startPostgres();
  suite.after(async () => {
    await database.dispose();
    assert.equal(existsSync(database.directory), false);
    assert.deepEqual(networkAttempts, []);
    suite.diagnostic("CLEANUP: cluster/socket removed; zero external network attempts");
  });
  const bootstrap = database.pool("core04_migrator");
  assert.equal((await bootstrap.query("SHOW server_version_num")).rows[0].server_version_num, "170006");
  assert.equal((await bootstrap.query("SHOW listen_addresses")).rows[0].listen_addresses, "");
  assert.equal((await bootstrap.query("SHOW unix_socket_permissions")).rows[0].unix_socket_permissions, "0700");
  suite.diagnostic(database.version);
  await bootstrap.query(`CREATE ROLE postgres LOGIN NOSUPERUSER CREATEROLE CREATEDB BYPASSRLS INHERIT;
    CREATE ROLE supabase_auth_admin LOGIN NOSUPERUSER CREATEROLE NOCREATEDB NOBYPASSRLS NOINHERIT;
    CREATE ROLE supabase_admin NOLOGIN SUPERUSER;
    CREATE ROLE supabase_etl_admin LOGIN NOSUPERUSER NOCREATEROLE BYPASSRLS INHERIT;
    CREATE ROLE supabase_read_only_user LOGIN NOSUPERUSER NOCREATEROLE BYPASSRLS INHERIT;
    GRANT pg_read_all_data TO supabase_etl_admin,supabase_read_only_user;
    CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
    CREATE ROLE authenticator LOGIN NOINHERIT; CREATE ROLE unrelated LOGIN NOINHERIT;
    GRANT anon,authenticated,authenticator,service_role,pg_read_all_data TO postgres WITH ADMIN OPTION`);
  let counter = 0;
  async function fixture(context) {
    counter += 1;
    const name = `hook_package_${counter}`;
    await bootstrap.query(`CREATE DATABASE ${name} OWNER postgres`);
    const admin = database.pool("core04_migrator", 5, name);
    await admin.query(`CREATE SCHEMA auth AUTHORIZATION supabase_admin;
      REVOKE ALL ON SCHEMA auth FROM PUBLIC;
      GRANT USAGE,CREATE ON SCHEMA auth TO supabase_auth_admin;
      CREATE TABLE auth.sessions(id uuid PRIMARY KEY, user_id uuid NOT NULL, created_at timestamptz);
      ALTER TABLE auth.sessions OWNER TO supabase_auth_admin;
      ALTER TABLE auth.sessions ENABLE ROW LEVEL SECURITY;
      CREATE SCHEMA storage AUTHORIZATION supabase_admin;
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public,storage
        GRANT EXECUTE ON FUNCTIONS TO anon,authenticated,service_role,postgres;
      CREATE SCHEMA imulab_staging_controls AUTHORIZATION postgres;
      CREATE FUNCTION imulab_staging_controls.deny_auth_email(event jsonb) RETURNS jsonb
        LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$ SELECT '{"error":{"http_code":403}}'::jsonb $$;
      ALTER FUNCTION imulab_staging_controls.deny_auth_email(jsonb) OWNER TO postgres;
      REVOKE ALL ON FUNCTION imulab_staging_controls.deny_auth_email(jsonb) FROM PUBLIC;
      GRANT USAGE ON SCHEMA imulab_staging_controls TO supabase_auth_admin;
      GRANT EXECUTE ON FUNCTION imulab_staging_controls.deny_auth_email(jsonb) TO supabase_auth_admin`);
    const operator = await database.pool("postgres", 1, name).connect();
    context.after(() => operator.release());
    const auth = database.pool("supabase_auth_admin", 2, name);
    const start = Math.floor(Date.now() / 1000) * 1000 - 2000;
    for (let index = 0; index < 2; index += 1) {
      await admin.query("INSERT INTO auth.sessions VALUES ($1,$2,$3)", [sessionIds[index], subjects[index], new Date(start + index)]);
    }
    const event = (index = 0, patch = {}) => ({ user_id: subjects[index], claims: {
      iss: "https://rmypuzdijophgopiyixy.supabase.co/auth/v1", aud: "authenticated", sub: subjects[index],
      session_id: sessionIds[index], role: "authenticated", is_anonymous: false, aal: "aal2",
      iat: Math.floor(start / 1000), exp: Math.floor(start / 1000) + 900, ...patch,
    } });
    const execute = async (name) => {
      try { return await operator.query(sql[name]); }
      catch (error) { await operator.query("ROLLBACK"); throw error; }
    };
    const authorizeInstall = () => operator.query("SET imulab.session_claims_install_ack='rmypuzdijophgopiyixy:v2-reviewed'");
    const authorizeRollback = () => operator.query("SET imulab.session_claims_disabled_ack='rmypuzdijophgopiyixy:disabled-reviewed'");
    const hook = async (input, connection = auth) => (await connection.query(
      `SELECT ${schema}.custom_access_token_hook($1::jsonb) AS event`, [JSON.stringify(input)])).rows[0].event;
    const absent = async () => assert.equal((await admin.query("SELECT to_regnamespace($1) AS namespace", [schema])).rows[0].namespace, null);
    const installed = async () => assert.notEqual((await admin.query("SELECT to_regprocedure($1) AS routine", [signature])).rows[0].routine, null);
    const snapshot = async () => (await admin.query(`SELECT
      (SELECT jsonb_agg(jsonb_build_object('oid',oid,'name',rolname,'super',rolsuper,'bypass',rolbypassrls,
        'createRole',rolcreaterole,'createDb',rolcreatedb,'inherit',rolinherit,'login',rolcanlogin) ORDER BY oid) FROM pg_roles) AS roles,
      (SELECT jsonb_agg(to_jsonb(membership) ORDER BY roleid,member,grantor) FROM pg_auth_members AS membership) AS memberships,
      (SELECT jsonb_agg(to_jsonb(defaults) ORDER BY oid) FROM pg_default_acl AS defaults) AS defaults,
      (SELECT jsonb_build_object('owner',relowner,'acl',relacl,'rls',relrowsecurity,'force',relforcerowsecurity)
        FROM pg_class WHERE oid='auth.sessions'::regclass) AS source,
      (SELECT jsonb_build_object('oid',oid,'source',prosrc,'owner',proowner,'acl',proacl,'config',proconfig)
        FROM pg_proc WHERE oid='imulab_staging_controls.deny_auth_email(jsonb)'::regprocedure) AS email`)).rows[0];
    return { admin, operator, auth, start, event, execute, authorizeInstall, authorizeRollback, hook, absent, installed, snapshot,
      pool: (role) => database.pool(role, 1, name) };
  }

  await suite.test("actual preflight/install/verify/rollback; provider objects, roles and email hook untouched", async (context) => {
    const setup = await fixture(context);
    const before = await setup.snapshot();
    await setup.execute("preflight");
    await setup.absent();
    await assert.rejects(setup.execute("install"), { code: "55000" });
    await setup.absent();
    await setup.authorizeInstall();
    await setup.execute("install");
    await setup.execute("verify");
    assert.deepEqual(await setup.snapshot(), before);
    for (let index = 0; index < 2; index += 1) {
      const event = setup.event(index);
      const actual = await setup.hook(event);
      assert.deepEqual(actual, { ...event, claims: { ...event.claims, imulab_session_started_ms: setup.start + index } });
      const signer = syntheticFixture();
      const token = signer.signToken(actual.claims);
      assert.deepEqual(verifyProbeJwt(token, signer.publicJwks, subjects[index], actual.claims.iss, setup.start), actual.claims);
    }
    await assert.rejects(setup.execute("rollback"), { code: "55000" });
    await setup.installed();
    await setup.authorizeRollback();
    await setup.execute("rollback");
    await setup.absent();
    assert.deepEqual(await setup.snapshot(), before);
    assert.equal((await setup.auth.query("SELECT imulab_staging_controls.deny_auth_email('{}') AS result")).rows[0].result.error.http_code, 403);
  });

  await suite.test("only existing Auth invokes; runtime, anonymous, service and operator calls deny", async (context) => {
    const setup = await fixture(context);
    await setup.authorizeInstall(); await setup.execute("install");
    for (const role of ["core04_runtime", "anon", "authenticated", "service_role", "authenticator", "unrelated", "postgres", "supabase_etl_admin", "supabase_read_only_user"]) {
      const connection = await setup.admin.connect();
      try {
        await connection.query(`SET ROLE ${role}`);
        await assert.rejects(setup.hook(setup.event(), connection), { code: "42501" });
      } finally { await connection.query("RESET ROLE"); connection.release(); }
    }
    await assert.rejects(setup.pool("core04_runtime").query("SELECT id,user_id,created_at FROM auth.sessions"), { code: "42501" });
    await assert.rejects(setup.auth.query(`CREATE TABLE ${schema}.forbidden(id int)`), { code: "42501" });
    await setup.auth.query(`GRANT EXECUTE ON FUNCTION ${signature} TO unrelated`);
    assert.equal((await setup.admin.query("SELECT has_function_privilege('unrelated',$1,'EXECUTE') AS allowed", [signature])).rows[0].allowed, false);
    await assert.rejects(setup.hook(setup.event(), setup.pool("unrelated")), { code: "42501" });
    for (const role of ["postgres", "supabase_auth_admin", "supabase_admin", "pg_read_all_data", "pg_write_all_data", "supabase_etl_admin", "supabase_read_only_user"]) {
      await assert.rejects(setup.pool("core04_runtime").query(`SET ROLE ${role}`), { code: "42501" });
    }
    for (const role of ["pg_read_all_data", "pg_write_all_data", "supabase_etl_admin", "supabase_read_only_user"]) {
      assert.deepEqual((await setup.admin.query(`SELECT has_schema_privilege($1,$2,'USAGE') AS usage,
        has_schema_privilege($1,$2,'CREATE') AS create,has_function_privilege($1,$3,'EXECUTE') AS execute`, [role, schema, signature])).rows[0],
      { usage: true, create: false, execute: false });
    }
    const definition = (await setup.admin.query(`SELECT proowner::regrole::text AS owner,prosecdef,proconfig,
      encode(sha256(convert_to(prosrc,'UTF8')),'hex') AS digest FROM pg_proc WHERE oid=$1::regprocedure`, [signature])).rows[0];
    assert.deepEqual(definition, { owner: "postgres", prosecdef: false, proconfig: ["search_path=pg_catalog"], digest: expectedBody });
  });

  await suite.test("deny non-v2 and unbound events; preserve standards, conflicts and conservative precision", async (context) => {
    const setup = await fixture(context);
    await setup.authorizeInstall(); await setup.execute("install");
    const event = setup.event();
    for (const input of [null, {}, { ...event, claims: null },
      { user_id: unallowedSubject, claims: { ...event.claims, sub: unallowedSubject } },
      { ...event, claims: { ...event.claims, sub: subjects[1] } },
      { ...event, claims: { ...event.claims, session_id: sessionIds[1] } },
      setup.event(0, { session_id: "bad-uuid" }), setup.event(0, { imulab_session_started_ms: setup.start + 1 }),
      setup.event(0, { imulab_session_started_ms: null }), setup.event(0, { imulab_session_started_ms: String(setup.start) })]) {
      await assert.rejects(setup.hook(input), { code: "22023" });
    }
    await setup.admin.query("UPDATE auth.sessions SET created_at=created_at+interval '0.000999 seconds'");
    const original = await setup.hook(setup.event(0, { amr: [{ method: "mfa/totp", timestamp: setup.start / 1000 + 99 }], custom: { untouched: true } }));
    assert.equal(original.claims.imulab_session_started_ms, setup.start);
    assert.deepEqual(await setup.hook(original), original);
    const refreshed = setup.event(0, { iat: event.claims.iat + 60, exp: event.claims.exp + 60 });
    assert.deepEqual((await setup.hook(refreshed)).claims, { ...refreshed.claims, imulab_session_started_ms: setup.start });
  });

  for (const invalid of ["missing", "null", "wrong-subject", "future", "infinite", "negative"]) {
    await suite.test(`source failure: ${invalid}`, async (context) => {
      const setup = await fixture(context);
      await setup.authorizeInstall(); await setup.execute("install");
      if (invalid === "missing") await setup.admin.query("DELETE FROM auth.sessions");
      else if (invalid === "wrong-subject") await setup.admin.query("UPDATE auth.sessions SET user_id=$1", [unallowedSubject]);
      else await setup.admin.query("UPDATE auth.sessions SET created_at=$1", [{ null: null, future: "2999-01-01", infinite: "infinity", negative: "1969-01-01" }[invalid]]);
      await assert.rejects(setup.hook(setup.event()), { code: "22023" });
    });
  }

  await suite.test("Auth transaction sees exact new row; unrelated search path objects cannot override builtins", async (context) => {
    const setup = await fixture(context);
    await setup.authorizeInstall(); await setup.execute("install");
    const auth = await setup.auth.connect();
    const newSession = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
    const event = setup.event(0, { session_id: newSession });
    try {
      await auth.query("BEGIN");
      await auth.query("CREATE FUNCTION auth.jsonb_typeof(jsonb) RETURNS text LANGUAGE sql AS $$ SELECT 'wrong'::text $$");
      await auth.query("SET LOCAL search_path=auth,public");
      await auth.query("INSERT INTO auth.sessions VALUES ($1,$2,$3)", [newSession, subjects[0], new Date(setup.start)]);
      assert.equal((await setup.hook(event, auth)).claims.imulab_session_started_ms, setup.start);
    } finally { await auth.query("ROLLBACK"); auth.release(); }
    await assert.rejects(setup.hook(event), { code: "22023" });
  });

  for (const grant of ["GRANT EXECUTE ON FUNCTIONS TO unrelated", "GRANT EXECUTE ON FUNCTIONS TO supabase_auth_admin WITH GRANT OPTION",
    "GRANT USAGE,CREATE ON SCHEMAS TO supabase_auth_admin", "GRANT USAGE ON SCHEMAS TO PUBLIC"]) {
    await suite.test(`unexpected default fails atomically: ${grant}`, async (context) => {
      const setup = await fixture(context);
      await setup.operator.query(`ALTER DEFAULT PRIVILEGES ${grant}`);
      const before = await setup.snapshot();
      await setup.authorizeInstall();
      await assert.rejects(setup.execute("preflight"), { code: "55000" });
      await assert.rejects(setup.execute("install"), { code: "55000" });
      await setup.absent();
      assert.deepEqual(await setup.snapshot(), before);
    });
  }

  for (const change of ["ALTER TABLE auth.sessions ALTER COLUMN created_at SET NOT NULL",
    "ALTER TABLE auth.sessions ALTER COLUMN user_id DROP NOT NULL", "ALTER TABLE auth.sessions DROP CONSTRAINT sessions_pkey",
    "ALTER TABLE auth.sessions ALTER COLUMN user_id TYPE text USING user_id::text",
    "ALTER TABLE auth.sessions ALTER COLUMN created_at TYPE timestamp USING created_at AT TIME ZONE 'UTC'",
    "ALTER TABLE auth.sessions FORCE ROW LEVEL SECURITY", "ALTER TABLE auth.sessions DISABLE ROW LEVEL SECURITY",
    "CREATE POLICY unexpected ON auth.sessions FOR SELECT USING (true)", "ALTER TABLE auth.sessions OWNER TO postgres"]) {
    await suite.test(`unexpected source shape: ${change}`, async (context) => {
      const setup = await fixture(context);
      await setup.admin.query(change);
      await setup.authorizeInstall();
      await assert.rejects(setup.execute("install"), { code: "55000" });
      await setup.absent();
    });
  }

  await suite.test("duplicate install and pre-existing schema are never replaced", async (context) => {
    const setup = await fixture(context);
    await setup.authorizeInstall(); await setup.execute("install");
    await assert.rejects(setup.execute("install"), { code: "55000" });
    await setup.execute("verify");
    await setup.authorizeRollback(); await setup.execute("rollback");
    await setup.operator.query(`CREATE SCHEMA ${schema}; CREATE TABLE ${schema}.unrelated(id int)`);
    await assert.rejects(setup.execute("install"), { code: "55000" });
    assert.notEqual((await setup.admin.query(`SELECT to_regclass('${schema}.unrelated') AS table`)).rows[0].table, null);
  });

  await suite.test("unexpected grant injected after CREATE rolls back the entire actual installer", async (context) => {
    const setup = await fixture(context);
    await setup.admin.query(`CREATE FUNCTION public.inject_fixture_acl() RETURNS event_trigger
      LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
      BEGIN
        IF to_regprocedure('${signature}') IS NOT NULL THEN
          GRANT EXECUTE ON FUNCTION ${signature} TO unrelated;
        END IF;
      END $$;
      CREATE EVENT TRIGGER fixture_acl_drift ON ddl_command_end WHEN TAG IN ('CREATE FUNCTION')
        EXECUTE FUNCTION public.inject_fixture_acl()`);
    const before = await setup.snapshot();
    await setup.authorizeInstall();
    await assert.rejects(setup.execute("install"), { code: "55000" });
    await setup.absent();
    assert.deepEqual(await setup.snapshot(), before);
  });

  const changedObjects = [
    `CREATE OR REPLACE FUNCTION ${schema}.custom_access_token_hook(event jsonb) RETURNS jsonb LANGUAGE sql AS $$ SELECT event $$`,
    `ALTER FUNCTION ${signature} OWNER TO supabase_auth_admin`,
    `ALTER SCHEMA ${schema} OWNER TO supabase_auth_admin`,
    `ALTER FUNCTION ${signature} SECURITY DEFINER`,
    `ALTER FUNCTION ${signature} SET search_path=public`,
    `GRANT EXECUTE ON FUNCTION ${signature} TO unrelated`,
    `GRANT USAGE ON SCHEMA ${schema} TO PUBLIC`,
    `GRANT CREATE ON SCHEMA ${schema} TO supabase_auth_admin`,
    `GRANT EXECUTE ON FUNCTION ${signature} TO supabase_auth_admin WITH GRANT OPTION`,
    `CREATE TABLE ${schema}.unrelated(id int)`,
    `CREATE VIEW public.hook_dependency AS SELECT ${schema}.custom_access_token_hook('{}') AS event`,
  ];
  for (const change of changedObjects) {
    await suite.test(`changed object/dependency prevents verification and rollback: ${change.split(" ").slice(0, 5).join(" ")}`, async (context) => {
      const setup = await fixture(context);
      await setup.authorizeInstall(); await setup.execute("install");
      await setup.admin.query(change);
      await setup.authorizeRollback();
      await assert.rejects(setup.execute("verify"), { code: "55000" });
      await assert.rejects(setup.execute("rollback"), { code: "55000" });
      await setup.installed();
    });
  }

  await suite.test("NOINHERIT SET-capable membership into owner/Auth/admin/read-all roles is denied", async (context) => {
    const setup = await fixture(context);
    await setup.authorizeInstall();
    for (const role of ["postgres", "supabase_auth_admin", "supabase_admin", "pg_read_all_data", "pg_write_all_data", "supabase_etl_admin", "supabase_read_only_user"]) {
      try {
        await bootstrap.query(`GRANT ${role} TO unrelated WITH INHERIT FALSE, SET TRUE`);
        await assert.rejects(setup.execute("preflight"), { code: "55000" });
        await assert.rejects(setup.execute("install"), { code: "55000" });
        await setup.absent();
      } finally { await bootstrap.query(`REVOKE ${role} FROM unrelated`); }
    }
  });

  await suite.test("unexpected operator/Auth role attributes fail without schema side effects", async (context) => {
    const setup = await fixture(context);
    await setup.authorizeInstall();
    try {
      await bootstrap.query("ALTER ROLE supabase_auth_admin BYPASSRLS");
      await assert.rejects(setup.execute("install"), { code: "55000" });
      await setup.absent();
    } finally { await bootstrap.query("ALTER ROLE supabase_auth_admin NOBYPASSRLS"); }
    try {
      await bootstrap.query("ALTER ROLE postgres SUPERUSER");
      await assert.rejects(setup.execute("install"), { code: "55000" });
      await setup.absent();
    } finally { await bootstrap.query("ALTER ROLE postgres NOSUPERUSER"); }
  });

  for (const role of ["supabase_etl_admin", "supabase_read_only_user"]) {
    await suite.test(`exact provider administrative role cannot drift: ${role}`, async (context) => {
      const setup = await fixture(context);
      await setup.authorizeInstall();
      for (const [change, restore] of [["CREATEROLE", "NOCREATEROLE"], ["NOBYPASSRLS", "BYPASSRLS"], ["NOLOGIN", "LOGIN"], ["NOINHERIT", "INHERIT"]]) {
        try {
          await bootstrap.query(`ALTER ROLE ${role} ${change}`);
          await assert.rejects(setup.execute("install"), { code: "55000" });
          await setup.absent();
        } finally { await bootstrap.query(`ALTER ROLE ${role} ${restore}`); }
      }
      try {
        await bootstrap.query(`GRANT pg_write_all_data TO ${role}`);
        await assert.rejects(setup.execute("install"), { code: "55000" });
        await setup.absent();
      } finally { await bootstrap.query(`REVOKE pg_write_all_data FROM ${role}`); }
      await setup.execute("install");
      await setup.admin.query(`GRANT EXECUTE ON FUNCTION ${signature} TO ${role}`);
      await assert.rejects(setup.execute("verify"), { code: "55000" });
      await setup.authorizeRollback();
      await assert.rejects(setup.execute("rollback"), { code: "55000" });
      await setup.installed();
    });
  }

  await suite.test("package statements contain no provider mutation, roles, bypass grants or replacement install", () => {
    for (const source of Object.values(sql)) {
      assert.doesNotMatch(source, /(?:CREATE|ALTER|DROP)\s+ROLE\b|ALTER\s+DEFAULT\s+PRIVILEGES|GRANT[^;]*\bON\s+(?:TABLE\s+)?auth\.|(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM|ALTER\s+TABLE|DROP\s+TABLE)\s+auth\./i);
    }
    assert.doesNotMatch(sql.install, /CREATE\s+OR\s+REPLACE|CREATE\s+(?:SCHEMA|FUNCTION)\s+IF\s+NOT\s+EXISTS|SECURITY\s+DEFINER/i);
    assert.doesNotMatch(sql.rollback, /\bCASCADE\s*;/i);
    assert.match(sql.preflight, /^BEGIN READ ONLY;/);
    assert.match(sql.verify, /^BEGIN READ ONLY;/);
    for (const source of [sql.install, sql.verify, sql.rollback]) assert.ok(source.includes(expectedBody));
  });
});

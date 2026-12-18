import { networkAttempts } from "../platform-e1/boundary-candidate/local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { migrate, loadMigrations, grantRuntime, grantIdentityOperator } from "../../../src/persistence/migrate.mjs";
import { storeFixture } from "./store-fixture.mjs";
import { authorityFixture } from "./authority-fixture.mjs";

const read = async transaction => ({ value: (await transaction.read("users", "record-a")).data.value });
const invalid = { code: "INVALID_CREDENTIAL", status: 401 };
const denied = { code: "ACCESS_DENIED", status: 403 };
const unavailable = { code: "AUTHENTICATION_UNAVAILABLE", status: 503 };

test("registered identity store and actual inactive session composition", { timeout: 60000 }, async suite => {
  const fixture = await storeFixture();
  const scoped = async (pool, work, environment = "synthetic") => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('imulab.environment',$1,true),set_config('imulab.principal_id','synthetic-test',true)", [environment]);
      return await work(client);
    } finally { await client.query("ROLLBACK"); client.release(); }
  };
  const count = async table => Number((await fixture.admin.query(`SELECT count(*) AS count FROM imulab_private.${table}`)).rows[0].count);
  const session = async () => (await fixture.admin.query("SELECT * FROM imulab_private.identity_sessions")).rows[0];
  const ready = async () => {
    const input = await fixture.reset(); await fixture.bind(input); await fixture.allowRead();
    const app = fixture.app(); await app.activate(input.request); return { input, app };
  };
  const scenario = (name, work) => suite.test(name, async () => {
    await work();
    assert.equal((await fixture.admin.query(`SELECT count(*)::int AS count FROM pg_stat_activity
      WHERE datname=current_database() AND pid<>pg_backend_pid() AND xact_start IS NOT NULL`)).rows[0].count, 0);
  });
  suite.after(async () => {
    await fixture.database.dispose();
    assert.equal(existsSync(fixture.database.directory), false); assert.deepEqual(networkAttempts, []);
    suite.diagnostic("PostgreSQL17.6 cluster/socket removed; actual registered schema; zero external network attempts");
  });

  await scenario("registered migration3 is idempotent and prior manifests cannot erase its ledger", async () => {
    const migrations = await loadMigrations();
    assert.deepEqual(migrations.map(entry => entry.name), ["0001_repository.sql", "0002_legacy_records.sql", "0003_trusted_sessions.sql", "0004_athlete_profiles.sql", "0005_lab_quarantine.sql"]);
    assert.deepEqual(await migrate(fixture.admin), { version: 5, applied: 0 });
    await assert.rejects(migrate(fixture.admin, migrations.slice(0, 2)), { code: "MIGRATION_HISTORY_MISMATCH" });
    assert.deepEqual((await fixture.admin.query("SELECT name,checksum FROM imulab_private.schema_migrations ORDER BY version")).rows,
      migrations.map(({ name, checksum }) => ({ name, checksum })));
    assert.equal((await fixture.admin.query("SELECT count(*)::int AS count FROM pg_proc WHERE pronamespace='imulab_private'::regnamespace AND prosecdef")).rows[0].count, 0);
  });

  await scenario("version2 upgrades without changing legacy IDs, data or earlier checksums", async () => {
    await fixture.admin.query("CREATE DATABASE core05_upgrade");
    const upgrade = fixture.database.pool("core04_migrator", 5, "core05_upgrade");
    try {
      const migrations = await loadMigrations();
      assert.deepEqual(await migrate(upgrade, migrations.slice(0, 2)), { version: 2, applied: 2 });
      await upgrade.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic','legacy-stable-id','{\"id\":\"legacy-stable-id\",\"value\":\"preserved\"}')");
      assert.deepEqual(await migrate(upgrade), { version: 5, applied: 3 });
      assert.deepEqual((await upgrade.query("SELECT id,revision,data FROM imulab_private.users")).rows,
        [{ id: "legacy-stable-id", revision: 1, data: { id: "legacy-stable-id", value: "preserved" } }]);
      assert.deepEqual((await upgrade.query("SELECT checksum FROM imulab_private.schema_migrations WHERE version<3 ORDER BY version")).rows,
        migrations.slice(0, 2).map(entry => ({ checksum: entry.checksum })));
    } finally { await upgrade.end(); await fixture.admin.query("DROP DATABASE core05_upgrade"); }
  });

  await scenario("preapproved bootstrap is audited with real operator/request and preserves client mapping", async () => {
    const input = await fixture.reset();
    assert.deepEqual(await fixture.bind(input), { subjectId: "principal-a", role: "client" });
    const principal = (await fixture.admin.query("SELECT * FROM imulab_private.identity_principals")).rows[0];
    assert.equal(principal.client_id, "client-a"); assert.equal(principal.external_subject, fixture.subject);
    assert.equal(principal.bootstrap_id, input.approvalId);
    assert.deepEqual((await fixture.admin.query("SELECT action,request_id,operator_role FROM imulab_private.identity_audit")).rows,
      [{ action: "bootstrap_approved", request_id: input.requestId, operator_role: "core05_operator" }]);
    await fixture.bind(input);
    assert.equal(await count("identity_audit"), 1); assert.equal(await count("identity_principals"), 1);
  });

  await scenario("sign-in cannot auto-create a missing approval or principal", async () => {
    const input = await fixture.reset({ approved: false });
    await assert.rejects(fixture.app().activate(input.request), invalid);
    assert.equal(await count("identity_principals"), 0); assert.equal(await count("identity_sessions"), 0);
    await assert.rejects(fixture.bind(input), denied);
    assert.deepEqual((await fixture.admin.query("SELECT action,request_id FROM imulab_private.identity_audit")).rows,
      [{ action: "bootstrap_rejected", request_id: input.requestId }]);
  });

  await scenario("bootstrap refuses caller-selected identity/role and immutable mapping conflicts", async () => {
    const input = await fixture.reset();
    await assert.rejects(fixture.bootstrap().bind({ approvalId: input.approvalId, requestId: input.requestId, role: "admin" }), denied);
    await fixture.admin.query("INSERT INTO imulab_private.subject_mappings VALUES ('synthetic',$1,$2,'record-a')", [fixture.source.issuer, fixture.subject]);
    await assert.rejects(fixture.bind(input), denied);
    assert.equal(await count("identity_principals"), 0);
    assert.equal((await fixture.admin.query("SELECT subject_id FROM imulab_private.subject_mappings")).rows[0].subject_id, "record-a");
    assert.equal((await fixture.admin.query("SELECT action FROM imulab_private.identity_audit")).rows[0].action, "bootstrap_rejected");
  });

  await scenario("runtime denies principal/approval/role/assignment writes and retained-history deletion", async () => {
    await ready();
    const statements = [
      "UPDATE imulab_private.identity_principals SET role='admin'",
      "INSERT INTO imulab_private.identity_principals SELECT * FROM imulab_private.identity_principals",
      "INSERT INTO imulab_private.identity_bootstraps SELECT * FROM imulab_private.identity_bootstraps",
      "INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic','principal-a','admin.all')",
      "DELETE FROM imulab_private.identity_assignments",
      "DELETE FROM imulab_private.identity_sessions",
      "UPDATE imulab_private.identity_sessions SET provider_created_at=clock_timestamp()",
      "DELETE FROM imulab_private.identity_audit",
      "UPDATE imulab_private.identity_cleanup SET state='succeeded'",
      "INSERT INTO imulab_private.subject_mappings VALUES ('synthetic','wrong','wrong','wrong')",
      "CREATE TABLE imulab_private.unauthorized(id text)",
      "SET ROLE core05_operator",
      "SET ROLE core04_migrator",
      "CREATE ROLE unauthorized_role",
    ];
    for (const sql of statements) await assert.rejects(scoped(fixture.runtimePool, client => client.query(sql)), { code: "42501" });
    assert.equal(await count("identity_principals"), 1);
  });

  await scenario("operator cannot approve itself, change roles, access runtime sessions or cross environment/issuer", async () => {
    const input = await fixture.reset(); await fixture.bind(input);
    const otherApproval = randomUUID();
    await fixture.admin.query(`INSERT INTO imulab_private.identity_bootstraps
      (environment,id,subject_id,issuer,external_subject,role,approved_by,approved_at)
      VALUES ('other',$1,'principal-a',$2,$3,'admin','synthetic-other-approver',clock_timestamp()),
      ('synthetic',$4,'principal-a','https://zyxwvutsrqponmlkjihg.supabase.co/auth/v1',$3,'admin','synthetic-other-approver',clock_timestamp())`,
    [otherApproval, fixture.source.issuer, fixture.subject, randomUUID()]);
    assert.equal((await scoped(fixture.operatorSql, client => client.query("SELECT * FROM imulab_private.identity_bootstraps"))).rowCount, 1);
    assert.equal((await scoped(fixture.operatorSql, client => client.query("SELECT * FROM imulab_private.identity_bootstraps"), "other")).rowCount, 0);
    await assert.rejects(fixture.bootstrap().bind({ approvalId: otherApproval, requestId: randomUUID() }), denied);
    for (const sql of ["INSERT INTO imulab_private.identity_bootstraps SELECT * FROM imulab_private.identity_bootstraps",
      "UPDATE imulab_private.identity_principals SET role='admin'", "SELECT * FROM imulab_private.identity_sessions",
      "DELETE FROM imulab_private.identity_audit", "SET ROLE core04_runtime"]) {
      await assert.rejects(scoped(fixture.operatorSql, client => client.query(sql)), { code: "42501" });
    }
  });

  await scenario("real identity RLS denies missing/cross-environment context and anonymous SQL access", async () => {
    await ready();
    assert.equal((await fixture.runtimePool.query("SELECT * FROM imulab_private.identity_principals")).rowCount, 0);
    assert.equal((await scoped(fixture.runtimePool, client => client.query("SELECT * FROM imulab_private.identity_principals"), "other")).rowCount, 0);
    assert.equal((await scoped(fixture.runtimePool, client => client.query("SELECT * FROM imulab_private.identity_principals"))).rowCount, 1);
    assert.equal((await fixture.runtimePool.query("SELECT * FROM imulab_private.identity_principals")).rowCount, 0);
    const anonymous = fixture.database.pool("core04_anon");
    try { await assert.rejects(anonymous.query("SELECT * FROM imulab_private.identity_principals"), { code: "42501" }); }
    finally { await anonymous.end(); }
  });

  await scenario("grants reject elevated/membership roles and scrub accidental column privileges", async () => {
    await fixture.reset();
    await assert.rejects(grantRuntime(fixture.admin, "core04_migrator"), { code: "UNSAFE_RUNTIME_ROLE" });
    await assert.rejects(grantIdentityOperator(fixture.admin, { role: "core04_runtime", environment: "synthetic", issuer: fixture.source.issuer }),
      { code: "UNSAFE_RUNTIME_ROLE" });
    await fixture.admin.query("GRANT core05_operator TO core04_runtime");
    try { await assert.rejects(grantRuntime(fixture.admin, "core04_runtime"), { code: "UNSAFE_RUNTIME_ROLE" }); }
    finally { await fixture.admin.query("REVOKE core05_operator FROM core04_runtime"); }
    await fixture.admin.query("GRANT UPDATE(role) ON imulab_private.identity_principals TO core04_runtime");
    await grantRuntime(fixture.admin, "core04_runtime");
    assert.equal((await fixture.admin.query("SELECT has_column_privilege('core04_runtime','imulab_private.identity_principals','role','UPDATE') AS allowed")).rows[0].allowed, false);
  });

  await scenario("actual provider/clock/lifecycle/authority compose, but unsupported operations deny", async () => {
    const { input, app } = await ready();
    assert.deepEqual(await app.withTransaction(input.request, input.operation, read), { value: "protected" });
    assert.equal(await count("operations"), 1); assert.equal(await count("audit"), 1);
    assert.ok((await session()).last_activity_at.getTime() > input.started);
    assert.ok(fixture.state.calls.filter(call => call.url.endsWith("/user")).every(call => call.options.headers.Authorization === `Bearer ${input.request.token}`));
    assert.equal(JSON.stringify(fixture.state.sql).includes(input.request.token), false);
    const calls = fixture.state.calls.length;
    await assert.rejects(app.withTransaction(input.request, { ...input.operation, operation: "unreleased-domain-action" }, () => {
      throw new Error("must not run");
    }), denied);
    assert.equal(fixture.state.calls.length, calls);
    await fixture.admin.query("DELETE FROM imulab_private.identity_assignments");
    await assert.rejects(app.withTransaction(input.request, input.operation, read), denied);
    assert.equal(await count("operations"), 1);
  });

  await scenario("configuration rejects missing source/hooks, mismatched project, budgets and roles", async () => {
    const input = await fixture.reset();
    for (const patch of [{ source: undefined }, { source: { ...fixture.source, hookBodySha256: "0".repeat(64) } },
      { source: { ...fixture.source, projectRef: "zyxwvutsrqponmlkjihg" } }, { policies: undefined },
      { budgets: { ...fixture.budgets, authMs: 100 } }, { source: { ...fixture.source, mode: "managed" } }]) {
      assert.throws(() => fixture.app(patch), unavailable);
    }
    await assert.rejects(fixture.app({ runtimeRole: "core05_operator" }).activate(input.request), unavailable);
    await assert.rejects(fixture.app({ source: { ...fixture.source, database: "wrong" } }).activate(input.request), unavailable);
    await assert.rejects(fixture.bootstrap({ operatorRole: "core04_runtime" }).bind({ approvalId: input.approvalId, requestId: input.requestId }), unavailable);
  });

  await scenario("explicit pooler login is separate from independently checked database role", async () => {
    const input = await fixture.reset(); await fixture.bind(input);
    const login = "core04_runtime.synthetic-gateway";
    let mismatchedRole = false;
    const pool = { async connect() {
      const client = await fixture.pool.connect();
      return { ...client, connectionParameters: { ...client.connectionParameters, user: login },
        async query(sql, values) {
          const result = await client.query(sql, values);
          if (mismatchedRole && sql === "SELECT current_user AS bound_role") result.rows[0].bound_role = "unexpected-role";
          return result;
        } };
    } };
    await fixture.app({ pool, connectionUser: login }).activate(input.request);
    mismatchedRole = true;
    await assert.rejects(fixture.app({ pool, connectionUser: login }).activate(input.request), unavailable);
    assert.throws(() => fixture.app({ source: { ...fixture.source, mode: "managed", host: "reviewed.example.invalid",
      ca: "-----BEGIN CERTIFICATE-----synthetic-only" } }), unavailable);
  });

  await scenario("local logout commits before cleanup failure and remains revoked after restart/refresh", async () => {
    const { input, app } = await ready();
    fixture.state.cleanup = async () => {
      assert.equal((await session()).revocation_reason, "logout");
      assert.equal((await fixture.admin.query("SELECT count(*)::int AS count FROM imulab_private.identity_audit WHERE action='session_revoked'")).rows[0].count, 1);
      throw new Error("SYNTHETIC_CLEANUP_FAILURE");
    };
    assert.deepEqual(await app.logout(input.request), { revoked: true, cleanup: "failed" });
    assert.equal((await fixture.admin.query("SELECT state FROM imulab_private.identity_cleanup")).rows[0].state, "failed");
    await fixture.restart();
    assert.deepEqual(await migrate(fixture.admin), { version: 5, applied: 0 });
    input.request.token = await fixture.token(input.started);
    await assert.rejects(fixture.app().activate(input.request), invalid);
    await assert.rejects(fixture.app().withTransaction(input.request, input.operation, read), invalid);
    assert.equal(await count("identity_sessions"), 1);
  });

  await scenario("delayed first activation persists expiry in the real guarded schema", async () => {
    const input = await fixture.reset(); await fixture.bind(input);
    input.started = await fixture.now() - 1800000; input.request.token = await fixture.token(input.started);
    await assert.rejects(fixture.app().activate(input.request), invalid);
    assert.equal((await session()).revocation_reason, "expired");
    assert.equal((await session()).last_activity_at.getTime(), input.started);
    await assert.rejects(scoped(fixture.runtimePool, client => client.query("UPDATE imulab_private.identity_sessions SET revoked_at=NULL,revocation_reason=NULL")), { code: "23514" });
  });

  await scenario("provider-only revocation through actual adapter persists terminal state, uncertainty does not", async () => {
    const { input, app } = await ready();
    fixture.state.provider = (options, json) => json({ code: 401, error_code: "session_not_found" }, 401);
    await assert.rejects(app.withTransaction(input.request, input.operation, read), invalid);
    assert.equal((await session()).revocation_reason, "provider_revoked");
    const next = await ready();
    fixture.state.provider = (options, json) => json({ code: "unavailable" }, 503);
    await assert.rejects(next.app.withTransaction(next.input.request, next.input.operation, read), unavailable);
    assert.equal((await session()).revoked_at, null); assert.equal(await count("operations"), 0);
  });

  await scenario("bootstrap audit failure rolls back binding/mapping/fence atomically", async () => {
    const input = await fixture.reset();
    await fixture.admin.query(`CREATE FUNCTION imulab_private.test_reject_bootstrap() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.action='bootstrap_approved' THEN RAISE EXCEPTION 'synthetic audit failure' USING ERRCODE='23514'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER test_reject_bootstrap BEFORE INSERT ON imulab_private.identity_audit FOR EACH ROW EXECUTE FUNCTION imulab_private.test_reject_bootstrap()`);
    try { await assert.rejects(fixture.bind(input), denied); }
    finally { await fixture.admin.query("DROP TRIGGER test_reject_bootstrap ON imulab_private.identity_audit; DROP FUNCTION imulab_private.test_reject_bootstrap()"); }
    assert.equal(await count("identity_principals"), 0); assert.equal(await count("subject_mappings"), 0); assert.equal(await count("fences"), 0);
    assert.equal((await fixture.admin.query("SELECT action FROM imulab_private.identity_audit")).rows[0].action, "bootstrap_rejected");
  });

  await scenario("uncertain bootstrap COMMIT is contained without duplicate audit or blind retry", async () => {
    const input = await fixture.reset(); let commits = 0;
    fixture.state.afterSql = async (kind, sql) => {
      if (kind === "operator" && sql === "COMMIT") { commits += 1; throw new Error("SYNTHETIC_LOST_ACK"); }
    };
    await assert.rejects(fixture.bind(input), { code: "COMMIT_OUTCOME_UNKNOWN", status: 503 });
    assert.equal(commits, 1); assert.equal(await count("identity_principals"), 1); assert.equal(await count("identity_audit"), 1);
    fixture.state.afterSql = null;
    await fixture.bind(input); assert.equal(await count("identity_audit"), 1);
  });

  await scenario("confirmed bootstrap conflicts retry only rolled-back SQL, at most three attempts", async () => {
    let input = await fixture.reset(); let rejected = 0;
    fixture.state.beforeSql = async (kind, sql, raw) => {
      if (kind === "operator" && sql.startsWith("INSERT INTO imulab_private.identity_principals") && rejected++ === 0) {
        await raw.query("DO $$ BEGIN RAISE EXCEPTION 'synthetic conflict' USING ERRCODE='40001'; END $$");
      }
    };
    await fixture.bind(input);
    assert.equal(rejected, 2); assert.equal(await count("identity_principals"), 1); assert.equal(await count("identity_audit"), 1);
    input = await fixture.reset(); rejected = 0;
    fixture.state.beforeSql = async (kind, sql, raw) => {
      if (kind === "operator" && sql.startsWith("INSERT INTO imulab_private.identity_principals")) {
        rejected += 1; await raw.query("DO $$ BEGIN RAISE EXCEPTION 'synthetic conflict' USING ERRCODE='40001'; END $$");
      }
    };
    await assert.rejects(fixture.bind(input), { code: "TRANSACTION_CONFLICT", status: 503 });
    assert.equal(rejected, 3); assert.equal(await count("identity_principals"), 0); assert.equal(await count("subject_mappings"), 0);
  });

  await scenario("operator SQL timeout leaves no binding and bounds backend work", async () => {
    const input = await fixture.reset();
    fixture.state.beforeSql = async (kind, sql, raw) => {
      if (kind === "operator" && sql.startsWith("SELECT * FROM imulab_private.identity_bootstraps")) await raw.query("SELECT pg_sleep(0.3)");
    };
    await assert.rejects(fixture.bootstrap({ budgets: { ...fixture.budgets, sqlMs: 50 } })
      .bind({ approvalId: input.approvalId, requestId: input.requestId }), unavailable);
    await delay(80); assert.equal(await count("identity_principals"), 0);
  });

  await scenario("late operator pool acquisition is discarded without bootstrap SQL", async () => {
    const input = await fixture.reset(); let discarded = false;
    const pool = { async connect() {
      const client = await fixture.operatorPool.connect(); await delay(60);
      return { ...client, release(broken) { discarded = broken; client.release(broken); } };
    } };
    await assert.rejects(fixture.bootstrap({ pool, budgets: { ...fixture.budgets, poolMs: 10 } })
      .bind({ approvalId: input.approvalId, requestId: input.requestId }), unavailable);
    await delay(80); assert.equal(discarded, true);
    assert.ok(fixture.state.sql.every(entry => entry.sql === "SELECT current_user AS bound_role"));
  });

  await scenario("retained component fixture remains explicitly separate from real migration evidence", async () => {
    const legacy = await authorityFixture();
    try {
      assert.deepEqual((await legacy.admin.query("SELECT name FROM imulab_private.schema_migrations ORDER BY version")).rows,
        [{ name: "0001_repository.sql" }, { name: "0002_legacy_records.sql" }]);
      await legacy.reset(); assert.equal((await legacy.retained()).session.subject_id, "principal-a");
    }
    finally { await legacy.database.dispose(); }
    assert.equal(existsSync(legacy.database.directory), false);
  });
});

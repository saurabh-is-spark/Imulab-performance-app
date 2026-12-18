// QA probes 6 and 7: migration 0004 applied twice, over existing rows, and in the wrong grant order; runtime-role
// privileges and row-level security on athlete_profiles. `todo` tests document a confirmed gap and do not fail the run.
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { startPostgres } from "../../../imulab-backend/test/core/persistence/postgres.mjs";
import { grantRuntime, loadMigrations, migrate, migrationFiles } from "../../../imulab-backend/src/persistence/migrate.mjs";

const record = (id, patch = {}) => ({ id, clientId: id, profile: { goals: ["endurance"], mainIssues: [] }, updatedAt: "2026-10-31T00:00:00.000Z", ...patch });
const code = promise => promise.then(() => "ok", error => error.code);

test("QA migration 0004: replay, existing rows, grant order", async () => {
  const migrations = await loadMigrations();
  const database = await startPostgres({ migrationPrefix: migrationFiles.slice(0, 3) });
  try {
    const admin = database.pool("core04_migrator");
    await admin.query(`INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic','principal-a','{"id":"principal-a"}'),
      ('synthetic','principal-b','{"id":"principal-b"}')`);
    // Wrong order: the runtime role was granted at version 3, then 0004 is applied and grantRuntime is NOT rerun.
    assert.deepEqual(await migrate(admin, migrations), { version: 4, applied: 1 });
    const can = (role, right) => admin.query("SELECT has_table_privilege($1,'imulab_private.athlete_profiles',$2) AS ok", [role, right]).then(r => r.rows[0].ok);
    const without = { select: await can("core04_runtime", "SELECT"), insert: await can("core04_runtime", "INSERT") };
    assert.deepEqual(without, { select: false, insert: false },
      "documented ordering requirement: a migration after grantRuntime leaves the runtime role without access until grantRuntime is rerun");
    await grantRuntime(admin, "core04_runtime");
    assert.equal(await can("core04_runtime", "SELECT"), true);
    assert.equal(await can("core04_runtime", "DELETE"), false);
    assert.equal(await can("core04_runtime", "TRUNCATE"), false);
    assert.equal(await can("core04_runtime", "REFERENCES"), false);
    assert.equal(await can("core04_runtime", "TRIGGER"), false);
    // grantRuntime is idempotent.
    await grantRuntime(admin, "core04_runtime");
    assert.equal(await can("core04_runtime", "UPDATE"), true);

    // Applying the raw SQL a second time fails atomically and leaves the table, ledger and rows intact.
    const sql = await readFile(new URL("../../../imulab-backend/src/persistence/migrations/0004_athlete_profiles.sql", import.meta.url), "utf8");
    await admin.query("INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ('synthetic','principal-a',$1)", [record("principal-a")]);
    const client = await admin.connect();
    try {
      await client.query("BEGIN");
      assert.equal(await code(client.query(sql)), "42P07");
      await client.query("ROLLBACK");
    } finally { client.release(); }
    assert.equal((await admin.query("SELECT count(*)::int AS n FROM imulab_private.athlete_profiles")).rows[0].n, 1);
    assert.equal((await admin.query("SELECT count(*)::int AS n FROM imulab_private.schema_migrations")).rows[0].n, 4);
    // Tampered or reordered ledger is refused.
    await assert.rejects(migrate(admin, [migrations[0], migrations[2], migrations[1], migrations[3]]), error => /MIGRATION|INVALID/.test(error.code));
    // Existing legacy rows were untouched.
    assert.equal((await admin.query("SELECT count(*)::int AS n FROM imulab_private.users")).rows[0].n, 2);
  } finally { await database.dispose(); }
});

test("QA privileges: what the runtime role can and cannot do to athlete_profiles", async suite => {
  const database = await startPostgres();
  try {
    const admin = database.pool("core04_migrator");
    await admin.query(`INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic','principal-a','{"id":"principal-a"}'),
      ('synthetic','principal-b','{"id":"principal-b"}')`);
    await admin.query("INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ('synthetic','principal-a',$1)",
      [record("principal-a", { profile: { goals: ["SECRET-A"], mainIssues: [] } })]);
    const runtime = database.pool("core04_runtime", 1);
    const as = async (principal, work, environment = "synthetic") => {
      const client = await runtime.connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT set_config('imulab.environment',$1,true), set_config('imulab.principal_id',$2,true)", [environment, principal]);
        return await work(client);
      } finally { await client.query("ROLLBACK"); client.release(); }
    };

    await suite.test("runtime cannot delete, truncate, rename an athlete, skip a revision, or forge clientId", async () => {
      await as("principal-a", async c => {
        assert.equal(await code(c.query("DELETE FROM imulab_private.athlete_profiles")), "42501");
      });
      await as("principal-a", async c => assert.equal(await code(c.query("TRUNCATE imulab_private.athlete_profiles")), "42501"));
      await as("principal-a", async c => assert.notEqual(await code(c.query(`UPDATE imulab_private.athlete_profiles SET id='principal-b', data=jsonb_set(jsonb_set(data,'{id}','"principal-b"'),'{clientId}','"principal-b"')`)), "ok"));
      await as("principal-a", async c => assert.equal(await code(c.query(`UPDATE imulab_private.athlete_profiles SET revision=5, data=jsonb_set(data,'{revision}','5')`)), "23514"));
      await as("principal-a", async c => assert.equal(await code(c.query(`UPDATE imulab_private.athlete_profiles SET data=jsonb_set(data,'{clientId}','"principal-b"')`)), "23514"));
    });

    await suite.test("runtime reads fail without a transaction principal", async () => {
      const client = await runtime.connect();
      try {
        assert.equal((await client.query("SELECT * FROM imulab_private.athlete_profiles")).rowCount, 0);
        assert.equal(await code(client.query("INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ('synthetic','principal-b',$1)", [record("principal-b")])), "42501");
      } finally { client.release(); }
    });

    // DEFECT F-03 (defence in depth): row-level security is scoped to environment only, not to the row's athlete.
    // Isolation therefore rests entirely on application code; a single bug in policy, routing or a future query lets
    // one athlete's session read or rewrite another's profile.
    await suite.test("with athlete B's principal set, the database refuses to show or change athlete A's profile", async () => {
      const seen = await as("principal-b", c => c.query("SELECT id FROM imulab_private.athlete_profiles"));
      assert.equal(seen.rowCount, 0, `B's context sees ${seen.rows.map(r => r.id)}`);
    });
    await suite.test("with athlete B's principal set, the database refuses to rewrite athlete A's profile", async () => {
      const changed = await as("principal-b", c => c.query(`UPDATE imulab_private.athlete_profiles SET revision = revision + 1,
        data = jsonb_set(jsonb_set(data,'{profile,goals}','["TAMPERED"]'),'{revision}', (revision + 1)::text::jsonb) WHERE id='principal-a'`));
      assert.equal(changed.rowCount, 0, "B's context rewrote A's profile");
    });

    await suite.test("history copies every revision of the profile immutably (retention note, not a failure)", async () => {
      const history = (await admin.query("SELECT revision FROM imulab_private.record_history WHERE collection='athlete_profiles'")).rows;
      assert.equal(history.length, 1);
      assert.notEqual(await code(admin.query("DELETE FROM imulab_private.record_history WHERE collection='athlete_profiles'")), "ok");
    });
  } finally { await database.dispose(); }
});

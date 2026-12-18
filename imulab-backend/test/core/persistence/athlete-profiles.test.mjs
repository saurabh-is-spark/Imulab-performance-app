import assert from "node:assert/strict";
import test from "node:test";
import { startPostgres } from "./postgres.mjs";
import { grantRuntime, loadMigrations, migrate, migrationFiles } from "../../../src/persistence/migrate.mjs";
import { collections, repositoryCollections, tableFor } from "../../../src/persistence/records.mjs";

// Real PostgreSQL on a private socket. Evidence for migration 0004 only.
const record = (id, patch = {}) => ({ id, clientId: id, profile: { goals: ["endurance"], mainIssues: [] }, updatedAt: "2026-10-30T12:00:00.000Z", ...patch });
const code = async promise => promise.then(() => "ok", error => error.code);

test("migration 0004 expands a database at version 3 and is recorded once", async () => {
  const migrations = await loadMigrations();
  assert.deepEqual(migrations.map(entry => entry.name), [...migrationFiles]);
  assert.equal(migrations.length, 5);
  const database = await startPostgres({ migrationPrefix: migrationFiles.slice(0, 3) });
  try {
    const admin = database.pool("core04_migrator");
    assert.equal((await admin.query("SELECT to_regclass('imulab_private.athlete_profiles') AS table")).rows[0].table, null);
    await admin.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic','principal-a','{\"id\":\"principal-a\"}')");
    assert.deepEqual(await migrate(admin, migrations), { version: 5, applied: 2 });
    await grantRuntime(admin, "core04_runtime");
    assert.deepEqual(await migrate(admin, migrations), { version: 5, applied: 0 });
    const ledger = (await admin.query("SELECT version, name, checksum FROM imulab_private.schema_migrations ORDER BY version")).rows;
    assert.deepEqual(ledger[3], { version: 4, name: "0004_athlete_profiles.sql", checksum: migrations[3].checksum });
    assert.equal((await admin.query("SELECT count(*)::int AS count FROM imulab_private.users")).rows[0].count, 1, "existing data is preserved");
    await assert.rejects(migrate(admin, [...migrations.slice(0, 3), { ...migrations[3], sql: `${migrations[3].sql}\n-- edited` }]),
      error => error.code === "INVALID_MIGRATION_MANIFEST" || error.code === "MIGRATION_HISTORY_MISMATCH");
  } finally { await database.dispose(); }
});

test("athlete profile rows enforce identity, shape, history and privileges in SQL", async () => {
  const database = await startPostgres();
  try {
    const admin = database.pool("core04_migrator");
    await admin.query(`INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic','principal-a','{"id":"principal-a"}'),
      ('synthetic','principal-b','{"id":"principal-b"}'), ('other','principal-a','{"id":"principal-a"}')`);
    const insert = (environment, id, data) => admin.query("INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ($1,$2,$3)", [environment, id, data]);

    await insert("synthetic", "principal-a", record("principal-a"));
    await insert("other", "principal-a", record("principal-a"));
    assert.equal(await code(insert("synthetic", "principal-a", record("principal-a"))), "23505", "one profile per athlete per environment");
    assert.equal(await code(insert("synthetic", "principal-b", record("principal-b", { clientId: "principal-a" }))), "23514", "clientId must equal the row id");
    assert.equal(await code(insert("synthetic", "principal-b", { id: "principal-b", profile: {} })), "23514", "clientId is required");
    for (const profile of [undefined, null, [], "x", 1]) {
      const { profile: _drop, ...rest } = record("principal-b");
      assert.equal(await code(insert("synthetic", "principal-b", profile === undefined ? rest : { ...rest, profile })), "23514");
    }
    assert.equal(await code(insert("synthetic", "principal-b", record("principal-b", { profile: { token: "x" } }))), "23514", "credential-like keys are rejected");
    assert.equal(await code(insert("synthetic", "principal-z", record("principal-z"))), "23503", "an athlete must exist as a user");

    const update = revision => admin.query(`UPDATE imulab_private.athlete_profiles SET revision=$1, data=$2 WHERE environment='synthetic' AND id='principal-a'`,
      [revision, record("principal-a", { revision, profile: { goals: ["strength"], mainIssues: [] } })]);
    assert.equal(await code(update(3)), "23514", "revisions advance by exactly one");
    assert.equal(await code(update(2)), "ok");
    const history = (await admin.query(`SELECT revision FROM imulab_private.record_history
      WHERE environment='synthetic' AND collection='athlete_profiles' AND id='principal-a' ORDER BY revision`)).rows.map(row => row.revision);
    assert.deepEqual(history, [1, 2]);
    assert.notEqual(await code(admin.query("DELETE FROM imulab_private.athlete_profiles WHERE id='principal-a'")), "ok", "profiles cannot be deleted");

    const privilege = (role, right) => admin.query("SELECT has_table_privilege($1,'imulab_private.athlete_profiles',$2) AS allowed", [role, right]).then(result => result.rows[0].allowed);
    for (const [right, expected] of [["SELECT", true], ["INSERT", true], ["UPDATE", true], ["DELETE", false], ["TRUNCATE", false]]) {
      assert.equal(await privilege("core04_runtime", right), expected, `runtime ${right}`);
    }
    assert.equal(await privilege("core04_anon", "SELECT"), false);
    assert.equal(await privilege("public", "SELECT"), false);

    const runtime = database.pool("core04_runtime", 1);
    const visible = async (environment, principal) => {
      const client = await runtime.connect();
      try {
        await client.query("BEGIN");
        if (environment) await client.query("SELECT set_config('imulab.environment',$1,true)", [environment]);
        if (principal) await client.query("SELECT set_config('imulab.principal_id',$1,true)", [principal]);
        return (await client.query("SELECT environment, id FROM imulab_private.athlete_profiles ORDER BY environment")).rows;
      } finally { await client.query("ROLLBACK"); client.release(); }
    };
    assert.deepEqual(await visible(null, null), [], "no transaction context sees nothing");
    assert.deepEqual(await visible("synthetic", null), [], "no principal sees nothing");
    assert.deepEqual(await visible("synthetic", "principal-a"), [{ environment: "synthetic", id: "principal-a" }]);
    assert.deepEqual(await visible("other", "principal-a"), [{ environment: "other", id: "principal-a" }]);
    assert.deepEqual(await visible("missing", "principal-a"), []);
    assert.deepEqual(await visible("synthetic", "principal-b"), [], "another athlete's context sees nothing of principal-a");
    const client = await runtime.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('imulab.environment','synthetic',true), set_config('imulab.principal_id','principal-b',true)");
      assert.equal(await code(client.query("INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ('other','principal-a',$1)", [record("principal-a")])), "42501");
    } finally { await client.query("ROLLBACK"); client.release(); }
  } finally { await database.dispose(); }
});

test("the new collection is repository-addressable but outside the legacy snapshot contract", () => {
  assert.equal(tableFor("athleteProfiles"), "imulab_private.athlete_profiles");
  assert.equal(Object.hasOwn(collections, "athleteProfiles"), false);
  assert.equal(Object.keys(collections).length, 8);
  assert.equal(Object.keys(repositoryCollections).length, 10);
  assert.throws(() => tableFor("athlete_profiles"), { code: "INVALID_COLLECTION" });
});

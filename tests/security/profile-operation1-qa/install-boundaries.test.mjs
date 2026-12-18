// QA probes 1 to 5 for Operation 1 install.sql: non-owner, concurrency, athlete A session, extra roles and default
// privileges, ledger with a fifth row. `todo` tests document a confirmed gap and do not fail the run.
import assert from "node:assert/strict";
import test from "node:test";
import { built, fenceRevision, local, message, snapshot, staging, stagingLike } from "./helpers.mjs";

test("QA1: a role that is not the owner is refused and nothing changes", async () => {
  const { database, admin } = await stagingLike();
  try {
    await admin.query("CREATE ROLE qa_other LOGIN CREATEROLE NOSUPERUSER");
    await admin.query("GRANT ALL ON SCHEMA imulab_private TO qa_other");
    const b = await built(); const before = await snapshot(admin);
    const other = database.pool("qa_other");
    assert.match(await message(other.query(b.installSql)), /OP1_TARGET_MISMATCH|permission denied/);
    // Owner connection acting through SET ROLE is also refused (current_user changes).
    const c = await admin.connect();
    try { await c.query("SET ROLE qa_other"); } catch { /* owner may not be allowed; the next assertion still holds */ }
    assert.match(await message(c.query(b.installSql)), /OP1_TARGET_MISMATCH|permission denied|cannot|ERROR|role/i);
    await c.query("ROLLBACK").catch(() => {}); await c.query("RESET ROLE").catch(() => {}); c.release(true);
    assert.deepEqual(await snapshot(admin), before);
  } finally { await database.dispose(); }
});

test("QA2: two concurrent runs, one with a stale serializable snapshot, leave exactly one install", async () => {
  const { database, admin } = await stagingLike();
  try {
    const b = await built();
    // Simultaneous start.
    const k1 = await admin.connect(); const k2 = await admin.connect();
    const [r1, r2] = await Promise.all([message(k1.query(b.installSql)), message(k2.query(b.installSql))]);
    console.log("QA2 simultaneous outcomes:", r1.slice(0, 80), "|", r2.slice(0, 80));
    await k1.query("ROLLBACK").catch(() => {}); await k2.query("ROLLBACK").catch(() => {}); k1.release(); k2.release();
    assert.equal([r1, r2].filter(r => r === "OK").length, 1, `expected exactly one success, got ${r1} / ${r2}`);
    const done = await snapshot(admin);
    assert.deepEqual([done.ledger, done.capabilities, done.principals], [4, 4, 2]);
  } finally { await database.dispose(); }
  // Deterministic: the first run holds the advisory lock and commits while the second waits (snapshot taken before the lock).
  const two = await stagingLike();
  try {
    const b = await built();
    const first = await two.admin.connect(); const second = await two.admin.connect();
    await first.query(b.installSql.replace(/COMMIT;\s*$/, ""));
    const waiting = message(second.query(b.installSql));
    await new Promise(r => setTimeout(r, 800));
    await first.query("COMMIT");
    const outcome = await waiting;
    await second.query("ROLLBACK").catch(() => {}); first.release(); second.release();
    assert.notEqual(outcome, "OK", "the waiting run must not also succeed");
    console.log("QA2 waiting-run outcome:", outcome);
    const done = await snapshot(two.admin);
    assert.deepEqual([done.ledger, done.capabilities, done.principals, done.users], [4, 4, 2, 2]);
    assert.equal(await fenceRevision(two.admin, staging.a.subjectId), 3);
  } finally { await two.database.dispose(); }
});

test("QA3: athlete A with an existing session is refused (the zero-session baseline); without one, A's fence moves 1 to 3 and A gains two audit rows", async () => {
  const { database, admin } = await stagingLike();
  try {
    await admin.query(`SELECT set_config('imulab.environment','staging',false), set_config('imulab.principal_id','qa',false)`);
    await admin.query(`INSERT INTO imulab_private.identity_sessions(environment,issuer,session_id,subject_id,provider_created_at,last_activity_at)
      VALUES ('staging',$1,gen_random_uuid(),$2,now(),now())`, [staging.issuer, staging.a.subjectId]);
    const c = await admin.connect(); await c.release();
    assert.equal(await fenceRevision(admin, staging.a.subjectId), 1);
    const before = await snapshot(admin);
    assert.match(await message(admin.query((await built()).installSql)), /OP1_A_SESSIONS/);
    assert.deepEqual(await snapshot(admin), before, "a refused batch changed state");
  } finally { await database.dispose(); }
  const clean = await stagingLike();
  try {
    const audit = async () => (await clean.admin.query("SELECT count(*)::int n FROM imulab_private.identity_audit WHERE subject_id=$1", [staging.a.subjectId])).rows[0].n;
    const auditBefore = await audit();
    await clean.admin.query((await built()).installSql);
    assert.equal(await fenceRevision(clean.admin, staging.a.subjectId), 3, "capability rows for A bump A's fence twice");
    assert.equal(await audit() - auditBefore, 2);
  } finally { await clean.database.dispose(); }
});

test("QA4: default privileges for a service_role-like grantee are refused before anything changes", async () => {
  const { database, admin } = await stagingLike();
  try {
    await admin.query("CREATE ROLE qa_service_role NOLOGIN BYPASSRLS");
    await admin.query("CREATE ROLE anon NOLOGIN"); await admin.query("CREATE ROLE authenticated NOLOGIN");
    await admin.query("ALTER DEFAULT PRIVILEGES FOR ROLE core04_migrator IN SCHEMA imulab_private GRANT ALL ON TABLES TO qa_service_role, anon, authenticated");
    const before = await snapshot(admin);
    assert.match(await message(admin.query((await built()).installSql)), /OP1_DEFAULT_ACL/);
    assert.deepEqual(await snapshot(admin), before, "a refused batch changed state");
  } finally { await database.dispose(); }
});

test("QA4b: a global default ACL for the owner is not refused (the earlier install refused it)", async () => {
  const { database, admin } = await stagingLike();
  try {
    await admin.query("CREATE ROLE qa_service_role2 NOLOGIN");
    await admin.query("ALTER DEFAULT PRIVILEGES FOR ROLE core04_migrator GRANT ALL ON TABLES TO qa_service_role2");
    assert.match(await message(admin.query((await built()).installSql)), /OP1_/, "expected the preflight to refuse a global default ACL");
  } finally { await database.dispose(); }
});

test("QA4c: role memberships of the reviewed roles are not checked", async () => {
  const { database, admin } = await stagingLike();
  try {
    await admin.query("CREATE ROLE qa_member NOLOGIN");
    await admin.query(`GRANT qa_member TO ${staging.runtimeRole}`);
    assert.match(await message(admin.query((await built()).installSql)), /OP1_/);
  } finally { await database.dispose(); }
});

test("QA5: a fifth ledger row, or a different row 4, refuses the install with nothing changed", async () => {
  for (const sql of ["INSERT INTO imulab_private.schema_migrations(version,name,checksum) VALUES (5,'0005_x.sql','abc')",
    "INSERT INTO imulab_private.schema_migrations(version,name,checksum) VALUES (4,'0004_other.sql','abc')"]) {
    const { database, admin } = await stagingLike();
    try {
      await admin.query(sql);
      const before = await snapshot(admin);
      assert.match(await message(admin.query((await built()).installSql)), /OP1_LEDGER_MISMATCH/);
      assert.deepEqual(await snapshot(admin), before);
    } finally { await database.dispose(); }
  }
});

test("QA5b: the preflight does not notice a modified identity trigger function (application metadata digest not checked)", async () => {
  const { database, admin } = await stagingLike();
  try {
    await admin.query(`CREATE OR REPLACE FUNCTION imulab_private.identity_authority_changed() RETURNS trigger LANGUAGE plpgsql
      SET search_path = pg_catalog, imulab_private AS $$ BEGIN RETURN NULL; END $$`);
    await admin.query(`CREATE POLICY qa_open ON imulab_private.fences USING (true)`);
    assert.match(await message(admin.query((await built()).installSql)), /OP1_/, "expected drifted functions or policies to stop the batch");
  } finally { await database.dispose(); }
});

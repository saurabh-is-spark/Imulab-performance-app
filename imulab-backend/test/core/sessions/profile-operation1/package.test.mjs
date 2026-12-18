import { networkAttempts } from "../http-local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { startPostgres } from "../../persistence/postgres.mjs";
import { migrationFiles } from "../../../../src/persistence/migrate.mjs";
import * as live from "../../../../src/persistence/migrate.mjs";
import * as accepted from "../application-install/accepted/persistence/migrate.mjs";
import { ledgerDiagnosisSql, observationSql } from "./emit-observation.mjs";
import { STAGING_LEGACY_METADATA_DIGEST, buildOperation1, buildStaging, legacyMetadataDigestSql, loadPins, readMigration4, staging, tableDefinitionDigestSql } from "./build-package.mjs";

// Local rehearsal of Operation 1 on disposable PostgreSQL 17.6 (private socket, no network). Not staging evidence.
const sha = value => createHash("sha256").update(value).digest("hex");
const local = Object.freeze({ ...staging, owner: "core04_migrator" });
const first3 = migrationFiles.slice(0, 3);
const dir = file => new URL(file, import.meta.url);
const digestOf = async admin => (await admin.query(`SELECT ${legacyMetadataDigestSql(local.owner)} AS digest`)).rows[0].digest;
/** The rehearsal build: identical to the staging build except the owner role and the pristine digest of this database. */
const buildLocal = async (admin, overrides = {}) => buildOperation1({ ...local, legacyMetadataDigest: await digestOf(admin), ...overrides }, await readMigration4());

async function boundTo(admin, p, who, approvalId, requestId) {
  const c = await admin.connect();
  try {
    await c.query("BEGIN");
    await c.query(`SELECT set_config('imulab.environment', $1, true), set_config('imulab.principal_id', $2, true), set_config('imulab.request_id', $3, true)`, [p.environment, p.owner, requestId]);
    await c.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ($1,$2,jsonb_build_object('id',$2::text))", [p.environment, who.subjectId]);
    await c.query(`INSERT INTO imulab_private.identity_bootstraps(environment,id,subject_id,issuer,external_subject,client_id,partner_id,role,approved_by,approved_at)
      VALUES ($1,$2,$3,$4,$5,$3,NULL,'client','user:seed:rehearsal',clock_timestamp())`, [p.environment, approvalId, who.subjectId, p.issuer, who.externalSubject]);
    await c.query("INSERT INTO imulab_private.subject_mappings(environment,issuer,external_subject,subject_id) VALUES ($1,$2,$3,$4)", [p.environment, p.issuer, who.externalSubject, who.subjectId]);
    await c.query(`INSERT INTO imulab_private.identity_principals(environment,subject_id,issuer,external_subject,client_id,partner_id,role,bootstrap_id)
      VALUES ($1,$2,$3,$4,$2,NULL,'client',$5)`, [p.environment, who.subjectId, p.issuer, who.externalSubject, approvalId]);
    await c.query("COMMIT");
  } catch (error) { await c.query("ROLLBACK").catch(() => {}); throw error; } finally { c.release(); }
}

/** A database shaped like staging today: migrations 1 to 3, the reviewed roles, athlete A bound, nobody else. */
async function stagingLike() {
  const database = await startPostgres({ migrationPrefix: first3 });
  const admin = database.pool("core04_migrator");
  for (const role of [staging.runtimeRole, staging.operatorRole]) {
    await admin.query(`CREATE ROLE ${role} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS`);
  }
  await accepted.grantRuntime(admin, staging.runtimeRole);
  await accepted.grantIdentityOperator(admin, { role: staging.operatorRole, environment: staging.environment, issuer: staging.issuer });
  await boundTo(admin, local, staging.a, "0a0a0a0a-1111-4222-8333-444455556666", "0b0b0b0b-1111-4222-8333-444455556666");
  return { database, admin };
}

const snapshot = async admin => (await admin.query(`SELECT
  (SELECT count(*)::int FROM imulab_private.schema_migrations) AS ledger,
  (SELECT to_regclass('imulab_private.athlete_profiles') IS NOT NULL) AS table_exists,
  (SELECT count(*)::int FROM imulab_private.users) AS users,
  (SELECT count(*)::int FROM imulab_private.identity_bootstraps) AS bootstraps,
  (SELECT count(*)::int FROM imulab_private.identity_principals) AS principals,
  (SELECT count(*)::int FROM imulab_private.identity_capabilities) AS capabilities,
  (SELECT count(*)::int FROM imulab_private.identity_audit) AS audit,
  (SELECT count(*)::int FROM imulab_private.fences) AS fences,
  (SELECT sum(revision)::int FROM imulab_private.fences) AS fence_revisions`)).rows[0];

const failsWith = async (promise, code) => assert.rejects(promise, error => { assert.match(String(error.message), new RegExp(code), `expected ${code}, got ${error.message}`); return true; });

test("committed artifacts equal a fresh build and the pins match", async () => {
  const built = await buildStaging();
  for (const [file, text] of [["install.sql", built.installSql], ["verify.sql", built.verifySql], ["rollback-0004.sql", built.rollbackSql]]) {
    assert.equal(await readFile(dir(file), "utf8"), text, `${file} differs from a fresh build`);
  }
  const manifest = JSON.parse(await readFile(dir("manifest.json"), "utf8"));
  assert.equal(manifest.installSqlSha256, sha(built.installSql));
  assert.equal(manifest.verifySqlSha256, sha(built.verifySql));
  assert.equal(manifest.rollbackSqlSha256, sha(built.rollbackSql));
  assert.equal(manifest.generatorSha256, sha(await readFile(dir("build-package.mjs"))));
  assert.equal(manifest.migration4Sha256, sha(await readMigration4()));
  assert.equal(JSON.parse(await readFile(dir("pins.json"), "utf8")).migration4Sha256, manifest.migration4Sha256);
  // The local rehearsal differs from the staging artifact only by the owner role name.
  const rehearsal = buildOperation1({ ...local, legacyMetadataDigest: STAGING_LEGACY_METADATA_DIGEST }, await readMigration4());
  assert.equal(rehearsal.installSql.replaceAll("core04_migrator", "postgres"), built.installSql);
  assert.equal(rehearsal.verifySql.replaceAll("core04_migrator", "postgres"), built.verifySql);
  assert.equal(rehearsal.rollbackSql.replaceAll("core04_migrator", "postgres"), built.rollbackSql);
});

test("the generator refuses unsafe or ambiguous inputs", async () => {
  const sql = await readMigration4();
  for (const patch of [{ environment: "staging'; DROP TABLE x;--" }, { runtimeRole: 'x"; DROP' }, { b: { ...staging.b, subjectId: staging.a.subjectId } },
    { b: { ...staging.b, requestId: "not-a-uuid" } }, { capabilities: ["bad capability"] }, { a: { ...staging.a, externalSubject: staging.b.externalSubject } }]) {
    assert.throws(() => buildOperation1({ ...staging, ...patch, legacyMetadataDigest: STAGING_LEGACY_METADATA_DIGEST }, sql), /OP1_/);
  }
  assert.throws(() => buildOperation1({ ...staging }, sql), /OP1_DIGEST_REQUIRED/);
  assert.throws(() => buildOperation1({ ...staging, legacyMetadataDigest: "abc" }, sql), /OP1_DIGEST_REQUIRED/);
});

test("Operation 1 installs migration 4, B's binding and capabilities exactly, and the verifier agrees", async () => {
  const { database, admin } = await stagingLike();
  const control = await stagingLike();
  try {
    const before = await snapshot(admin);
    assert.deepEqual([before.ledger, before.table_exists, before.users, before.principals, before.capabilities], [3, false, 1, 1, 0]);
    const built = await buildLocal(admin);
    await admin.query(built.installSql);

    const after = await snapshot(admin);
    assert.equal(after.ledger, 4); assert.equal(after.table_exists, true); assert.equal(after.users, 2); assert.equal(after.principals, 2);
    assert.equal(after.capabilities, 4); assert.equal(after.bootstraps, 2);
    assert.equal((await admin.query("SELECT checksum FROM imulab_private.schema_migrations WHERE version=4")).rows[0].checksum, built.migration4Sha256);

    const verified = await admin.query(built.verifySql);
    const state = verified.find ? verified.find(r => r.rows?.[0]?.operation1_state)?.rows[0].operation1_state : verified.rows[0].operation1_state;
    assert.deepEqual(state.principals, [staging.a.subjectId, staging.b.subjectId]);
    assert.deepEqual(state.capabilities, [`${staging.a.subjectId}:profile.read`, `${staging.a.subjectId}:profile.write`, `${staging.b.subjectId}:profile.read`, `${staging.b.subjectId}:profile.write`]);
    assert.equal(state.profile_rows, 0); assert.equal(state.sessions, 0);

    // The table ACL equals what the accepted grant procedure produces for the same table.
    await live.migrate(control.admin); await live.grantRuntime(control.admin, staging.runtimeRole);
    const acl = async c => (await c.query("SELECT relacl::text AS acl FROM pg_class WHERE oid='imulab_private.athlete_profiles'::regclass")).rows[0].acl;
    const expectedAcl = (await acl(control.admin)).replace(/core04_runtime=[a-zA-Z]+\/core04_migrator,?/, "");
    assert.equal(await acl(admin), expectedAcl, "ACL differs from the accepted grantRuntime result");

    // The verifier fails on drift instead of passing blindly.
    await admin.query("GRANT DELETE ON imulab_private.athlete_profiles TO imulab_session_runtime");
    await failsWith(admin.query(built.verifySql), "OP1_VERIFY_(RUNTIME_EXCESS|ACL|TABLE_DEFINITION)");
    await admin.query("REVOKE DELETE ON imulab_private.athlete_profiles FROM imulab_session_runtime");
    await admin.query(built.verifySql);
  } finally { await control.database.dispose(); await database.dispose(); }
});

test("effective access: the runtime role can use only its own athlete's profile row", async () => {
  const { database, admin } = await stagingLike();
  try {
    const built = await buildLocal(admin);
    await admin.query(built.installSql);
    const as = async (who, work) => {
      const c = await admin.connect();
      try {
        await c.query("BEGIN");
        await c.query(`SET LOCAL ROLE ${staging.runtimeRole}`);
        await c.query("SELECT set_config('imulab.environment',$1,true), set_config('imulab.principal_id',$2,true)", [staging.environment, who]);
        return await work(c);
      } finally { await c.query("ROLLBACK").catch(() => {}); c.release(); }
    };
    const row = who => JSON.stringify({ id: who, clientId: who, profile: { goals: [], mainIssues: [] } });
    // A refused statement aborts its transaction, so each expected refusal runs inside its own savepoint.
    const refused = async (c, sql, values, pattern) => {
      await c.query("SAVEPOINT attempt");
      await assert.rejects(c.query(sql, values), pattern);
      await c.query("ROLLBACK TO SAVEPOINT attempt");
    };
    await as(staging.a.subjectId, async c => {
      await c.query("INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ($1,$2,$3)", [staging.environment, staging.a.subjectId, row(staging.a.subjectId)]);
      assert.equal((await c.query("SELECT count(*)::int AS n FROM imulab_private.athlete_profiles")).rows[0].n, 1);
      await refused(c, "INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ($1,$2,$3)", [staging.environment, staging.b.subjectId, row(staging.b.subjectId)], /row-level security|policy/i);
    });
    await as(staging.b.subjectId, async c => {
      assert.equal((await c.query("SELECT count(*)::int AS n FROM imulab_private.athlete_profiles")).rows[0].n, 0);
      await c.query("INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ($1,$2,$3)", [staging.environment, staging.b.subjectId, row(staging.b.subjectId)]);
      await refused(c, "DELETE FROM imulab_private.athlete_profiles", [], /permission denied/);
      await refused(c, "TRUNCATE imulab_private.athlete_profiles", [], /permission denied/);
    });
    const operator = await admin.connect();
    try {
      await operator.query(`SET ROLE ${staging.operatorRole}`);
      await assert.rejects(operator.query("SELECT 1 FROM imulab_private.athlete_profiles"), /permission denied/, "the identity operator role has no access to profiles");
    } finally { await operator.query("RESET ROLE").catch(() => {}); operator.release(); }
  } finally { await database.dispose(); }
});

test("every preflight drift stops the whole batch with nothing changed, and a second run is refused", async () => {
  const sql = await readMigration4();
  const cases = [
    ["OP1_LEDGER_MISMATCH", async a => a.query("UPDATE imulab_private.schema_migrations SET checksum=repeat('0',64) WHERE version=2"), local],
    ["OP1_TABLE_EXISTS", async a => a.query("CREATE TABLE imulab_private.athlete_profiles(id text)"), local],
    ["OP1_ROLE_DRIFT", async a => a.query(`ALTER ROLE ${staging.runtimeRole} LOGIN`), local],
    ["OP1_B_PRESENT", async a => a.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('staging', $1, jsonb_build_object('id', $1::text))", [staging.b.subjectId]), local],
    ["OP1_A_FENCE|OP1_CAPABILITIES_PRESENT", async a => a.query("INSERT INTO imulab_private.identity_capabilities VALUES ('staging', $1, 'profile.read')", [staging.a.subjectId]), local],
    ["OP1_A_NOT_BOUND", async () => {}, { ...local, a: { ...staging.a, externalSubject: "11111111-2222-4333-8444-555555555555" } }],
    ["OP1_METADATA_DRIFT", async a => a.query(`CREATE OR REPLACE FUNCTION imulab_private.identity_authority_changed() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, imulab_private AS $$ BEGIN RETURN NULL; END $$`), local],
    ["OP1_METADATA_DRIFT", async a => a.query("CREATE POLICY open_policy ON imulab_private.fences USING (true)"), local],
    ["OP1_METADATA_DRIFT", async a => a.query("CREATE ROLE member_of NOLOGIN; GRANT member_of TO imulab_session_runtime"), local],
    ["OP1_METADATA_DRIFT", async a => a.query("GRANT SELECT ON imulab_private.users TO imulab_identity_operator"), local],
    ["OP1_DEFAULT_ACL", async a => a.query("CREATE ROLE service_like NOLOGIN BYPASSRLS; ALTER DEFAULT PRIVILEGES FOR ROLE core04_migrator IN SCHEMA imulab_private GRANT ALL ON TABLES TO service_like"), local],
    ["OP1_DEFAULT_ACL", async a => a.query("CREATE ROLE service_like2 NOLOGIN; ALTER DEFAULT PRIVILEGES FOR ROLE core04_migrator GRANT ALL ON TABLES TO service_like2"), local],
    ["OP1_A_SESSIONS", async a => a.query("INSERT INTO imulab_private.identity_sessions(environment,issuer,session_id,subject_id,provider_created_at,last_activity_at) VALUES ('staging',$1,gen_random_uuid(),$2,now(),now())", [staging.issuer, staging.a.subjectId]), local],
    ["OP1_A_FENCE", async a => a.query("UPDATE imulab_private.fences SET revision=revision+1 WHERE environment='staging' AND id=$1", ["identity:" + staging.a.subjectId]), local],
    ["OP1_TARGET_MISMATCH", async () => {}, staging],
    ["OP1_TARGET_MISMATCH", async () => {}, { ...local, serverVersion: "160000" }],
  ];
  for (const [code, disturb, params] of cases) {
    const { database, admin } = await stagingLike();
    try {
      const pristine = await digestOf(admin);
      await disturb(admin);
      const before = await snapshot(admin);
      await failsWith(admin.query(buildOperation1({ ...params, legacyMetadataDigest: pristine }, sql).installSql), code);
      assert.deepEqual(await snapshot(admin), before, `${code}: the batch changed something`);
    } finally { await database.dispose(); }
  }
  const { database, admin } = await stagingLike();
  try {
    const built = await buildLocal(admin);
    await admin.query(built.installSql);
    const done = await snapshot(admin);
    await failsWith(admin.query(built.installSql), "OP1_LEDGER_MISMATCH|OP1_TABLE_EXISTS");
    assert.deepEqual(await snapshot(admin), done, "a second run changed state");
  } finally { await database.dispose(); }
});

test("a failure after the preflight rolls everything back, including the schema change", async () => {
  const { database, admin } = await stagingLike();
  try {
    const before = await snapshot(admin);
    const broken = buildOperation1({ ...local, legacyMetadataDigest: await digestOf(admin) }, `${await readMigration4()}\nSELECT 1/0;\n`);
    await failsWith(admin.query(broken.installSql), "division by zero");
    assert.deepEqual(await snapshot(admin), before);
    assert.equal(await admin.query("SELECT 1").then(r => r.rowCount), 1, "the connection is usable and not left in a transaction");
    assert.equal((await admin.query("SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND state='idle in transaction'")).rows[0].n, 0);
  } finally { await database.dispose(); }
});

test("rollback removes migration 4 only while the table is unused, and never touches B's binding", async () => {
  const one = await stagingLike();
  try {
    const built = await buildLocal(one.admin);
    await one.admin.query(built.installSql);
    await one.admin.query(built.rollbackSql);
    const state = await snapshot(one.admin);
    assert.equal(state.ledger, 3); assert.equal(state.table_exists, false);
    assert.equal(state.principals, 2, "B stays bound"); assert.equal(state.capabilities, 4);
  } finally { await one.database.dispose(); }
  const used = await stagingLike();
  try {
    const built = await buildLocal(used.admin);
    await used.admin.query(built.installSql);
    await used.admin.query("INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ('staging',$1,$2)", [staging.a.subjectId, JSON.stringify({ id: staging.a.subjectId, clientId: staging.a.subjectId, profile: {} })]);
    await failsWith(used.admin.query(built.rollbackSql), "OP1_ROLLBACK_TABLE_USED");
    assert.equal((await snapshot(used.admin)).table_exists, true);
  } finally { await used.database.dispose(); }
  const missing = await stagingLike();
  try { await failsWith(missing.admin.query((await buildLocal(missing.admin)).rollbackSql), "OP1_ROLLBACK_LEDGER"); } finally { await missing.database.dispose(); }
});

test("athlete B's rows equal what the accepted bind code produces", async () => {
  const { storeFixture } = await import("../store-fixture.mjs");
  const { randomUUID } = await import("node:crypto");
  const normalize = async (admin, env, issuer, subject, external) => {
    const q = async (sql, values) => (await admin.query(sql, values)).rows;
    const mask = value => JSON.parse(JSON.stringify(value).replaceAll(env, "<env>").replaceAll(issuer, "<issuer>").replaceAll(subject, "<subject>").replaceAll(external, "<external>"));
    return mask({
      users: await q("SELECT revision, data FROM imulab_private.users WHERE environment=$1 AND id=$2", [env, subject]),
      history: await q("SELECT collection, revision, data FROM imulab_private.record_history WHERE environment=$1 AND id=$2 ORDER BY revision", [env, subject]),
      bootstrap: await q("SELECT subject_id, client_id, partner_id, role, issuer, external_subject FROM imulab_private.identity_bootstraps WHERE environment=$1 AND subject_id=$2", [env, subject]),
      mapping: await q("SELECT subject_id, issuer, external_subject FROM imulab_private.subject_mappings WHERE environment=$1 AND subject_id=$2", [env, subject]),
      principal: await q("SELECT subject_id, issuer, external_subject, client_id, partner_id, role, enabled FROM imulab_private.identity_principals WHERE environment=$1 AND subject_id=$2", [env, subject]),
      fence: await q("SELECT id, enabled FROM imulab_private.fences WHERE environment=$1 AND id=$2", [env, `identity:${subject}`]),
      audit: await q("SELECT action, subject_id, session_id FROM imulab_private.identity_audit WHERE environment=$1 AND subject_id=$2 AND action='bootstrap_approved'", [env, subject]),
    });
  };
  const fixture = await storeFixture();
  const rehearsal = await stagingLike();
  try {
    // Reference: the accepted operator bind, with its approval row written by the owner as before.
    const subject = randomUUID(); const approvalId = randomUUID();
    await fixture.admin.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic','golden-b',jsonb_build_object('id','golden-b'))");
    await fixture.admin.query(`INSERT INTO imulab_private.identity_bootstraps(environment,id,subject_id,issuer,external_subject,client_id,role,approved_by,approved_at)
      VALUES ('synthetic',$1,'golden-b',$2,$3,'golden-b','client','golden-approver',clock_timestamp())`, [approvalId, fixture.source.issuer, subject]);
    await fixture.bootstrap().bind({ approvalId, requestId: randomUUID() });
    const reference = await normalize(fixture.admin, "synthetic", fixture.source.issuer, "golden-b", subject);

    await rehearsal.admin.query((await buildLocal(rehearsal.admin)).installSql);
    const produced = await normalize(rehearsal.admin, staging.environment, staging.issuer, staging.b.subjectId, staging.b.externalSubject);
    assert.deepEqual(produced, reference, "B's identity rows differ from the accepted bind result");

    // Capability grants bump the fence once per row and are audited, as authority changes.
    const fence = (await rehearsal.admin.query("SELECT revision FROM imulab_private.fences WHERE environment='staging' AND id=$1", [`identity:${staging.b.subjectId}`])).rows[0].revision;
    assert.equal(fence, 1 + staging.capabilities.length);
    assert.equal((await rehearsal.admin.query("SELECT count(*)::int AS n FROM imulab_private.identity_audit WHERE subject_id=$1 AND action='authority_changed'", [staging.b.subjectId])).rows[0].n, staging.capabilities.length);
  } finally { await rehearsal.database.dispose(); await fixture.database.dispose(); }
});

test("the metadata digest equals the reviewed install's expression, is unchanged by this operation, and the table digest is pinned", async () => {
  const { database, admin } = await stagingLike();
  try {
    // The original expression from the reviewed install verifier, with only the owner role name adapted.
    const original = (await readFile(new URL("../application-install/verify.sql", import.meta.url), "utf8"));
    const start = original.indexOf("SELECT digest INTO observed FROM (") + "SELECT digest INTO observed FROM (".length;
    const end = original.indexOf(") result;", start);
    const expression = original.slice(start, end).replaceAll("'postgres'::regrole", "'core04_migrator'::regrole");
    const reviewed = (await admin.query(`SELECT digest FROM (${expression}) result`)).rows[0].digest;
    assert.equal(await digestOf(admin), reviewed, "the restricted digest differs from the reviewed one on a pristine database");
    await admin.query((await buildLocal(admin)).installSql);
    assert.equal(await digestOf(admin), reviewed, "the operation changed pre-existing metadata");
    assert.equal((await admin.query(`SELECT ${tableDefinitionDigestSql()} AS digest`)).rows[0].digest, loadPins().tableDefinitionDigest, "the table definition differs from the pinned one");
  } finally { await database.dispose(); }
});

test("the verifier fails on each kind of quiet tampering the proof does not repeat by name", async () => {
  const tamper = [
    ["policy replaced by an open one", "DROP POLICY transaction_principal ON imulab_private.athlete_profiles; CREATE POLICY transaction_principal ON imulab_private.athlete_profiles USING (true) WITH CHECK (true)", "OP1_VERIFY_TABLE_DEFINITION"],
    ["history trigger disabled", "ALTER TABLE imulab_private.athlete_profiles DISABLE TRIGGER retain_record", "OP1_VERIFY_TABLE_DEFINITION"],
    ["third role can read", "CREATE ROLE reader NOLOGIN; GRANT SELECT ON imulab_private.athlete_profiles TO reader", "OP1_VERIFY_(ACL|TABLE_DEFINITION)"],
    ["column level grant", "GRANT SELECT (data) ON imulab_private.athlete_profiles TO imulab_identity_operator", "OP1_VERIFY_"],
    ["check constraint dropped", "DO $$ DECLARE c text; BEGIN SELECT conname INTO c FROM pg_constraint WHERE conrelid='imulab_private.athlete_profiles'::regclass AND contype='c' AND pg_get_constraintdef(oid) LIKE '%valid_record%'; EXECUTE format('ALTER TABLE imulab_private.athlete_profiles DROP CONSTRAINT %I', c); END $$", "OP1_VERIFY_TABLE_DEFINITION"],
    ["row security no longer forced", "ALTER TABLE imulab_private.athlete_profiles NO FORCE ROW LEVEL SECURITY", "OP1_VERIFY_"],
    ["an existing function replaced", "CREATE OR REPLACE FUNCTION imulab_private.record_revision() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$ BEGIN RETURN NEW; END $$", "OP1_VERIFY_LEGACY_METADATA"],
    ["a capability removed", "DELETE FROM imulab_private.identity_capabilities WHERE subject_id='e1-app-client-b-v1' AND capability='profile.write'", "OP1_VERIFY_"],
  ];
  for (const [label, sql, code] of tamper) {
    const { database, admin } = await stagingLike();
    try {
      const built = await buildLocal(admin);
      await admin.query(built.installSql);
      await admin.query(built.verifySql);
      await admin.query(sql);
      await failsWith(admin.query(built.verifySql), code);
    } finally { await database.dispose(); }
    assert.ok(label);
  }
});

test("the install leaves athlete A's fence and audit trail exactly as documented", async () => {
  const { database, admin } = await stagingLike();
  try {
    const audit = async () => (await admin.query("SELECT count(*)::int AS n FROM imulab_private.identity_audit WHERE subject_id=$1", [staging.a.subjectId])).rows[0].n;
    const fence = async who => (await admin.query("SELECT revision FROM imulab_private.fences WHERE environment='staging' AND id=$1", [`identity:${who}`])).rows[0].revision;
    const [auditBefore, fenceBefore] = [await audit(), await fence(staging.a.subjectId)];
    await admin.query((await buildLocal(admin)).installSql);
    assert.equal(fenceBefore, 1);
    assert.equal(await fence(staging.a.subjectId), 1 + staging.capabilities.length, "A's fence moves once per capability row");
    assert.equal(await audit() - auditBefore, staging.capabilities.length, "one authority_changed audit row per capability for A");
  } finally { await database.dispose(); }
});

test("the metadata digest observation script equals the generator output, is read-only, and agrees with the install's own check", async () => {
  const committed = await readFile(new URL("../../../../../docs/technical-lead/sprint/checks/profile-observe-metadata-digest.sql", import.meta.url), "utf8");
  assert.equal(committed, observationSql(), "the committed observation script differs from the generator");
  assert.match(committed, /^BEGIN READ ONLY;$/m);
  const { database, admin } = await stagingLike();
  try {
    const run = await admin.query(observationSql("core04_migrator"));
    const list = Array.isArray(run) ? run : [run];
    const row = list.map(r => r.rows?.[0]).find(r => r?.profile_metadata_digest).profile_metadata_digest;
    assert.equal(row.observed, await digestOf(admin), "the observation differs from the digest the install computes");
    assert.equal(row.expected, STAGING_LEGACY_METADATA_DIGEST);
  } finally { await database.dispose(); }
});

test("the install, verifier and rollback work for an owner shaped like staging's postgres role: not a superuser, bypassing row-level security", async () => {
  const { database, admin } = await stagingLike();
  try {
    // Staging's owner (observed 31 October): not superuser; createdb, createrole, replication and bypassrls.
    await admin.query("CREATE ROLE postgres LOGIN NOSUPERUSER CREATEDB CREATEROLE REPLICATION BYPASSRLS");
    await admin.query(`DO $$ DECLARE r record; BEGIN
      ALTER SCHEMA imulab_private OWNER TO postgres;
      FOR r IN SELECT c.oid::regclass::text AS name, c.relkind FROM pg_class c WHERE c.relnamespace='imulab_private'::regnamespace AND c.relkind IN ('r','S','v','m','p') LOOP
        EXECUTE format('ALTER %s %s OWNER TO postgres', CASE r.relkind WHEN 'S' THEN 'SEQUENCE' WHEN 'v' THEN 'VIEW' WHEN 'm' THEN 'MATERIALIZED VIEW' ELSE 'TABLE' END, r.name);
      END LOOP;
      FOR r IN SELECT p.oid::regprocedure::text AS name FROM pg_proc p WHERE p.pronamespace='imulab_private'::regnamespace LOOP
        EXECUTE format('ALTER FUNCTION %s OWNER TO postgres', r.name);
      END LOOP;
    END $$`);
    const owner = database.pool("postgres");
    const digest = (await owner.query(`SELECT ${legacyMetadataDigestSql("postgres")} AS digest`)).rows[0].digest;
    // The staging artifact's text except the digest literal (the owner name is postgres, exactly as on staging).
    const built = buildOperation1({ ...staging, legacyMetadataDigest: digest }, await readMigration4());
    const identity = (await owner.query("SELECT current_user AS u, (SELECT rolsuper FROM pg_roles WHERE rolname=current_user) AS super, (SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user) AS bypass")).rows[0];
    assert.deepEqual(identity, { u: "postgres", super: false, bypass: true });
    await owner.query(built.installSql);
    await owner.query(built.verifySql);
    const after = (await owner.query("SELECT relowner::regrole::text AS owner, relacl::text AS acl FROM pg_class WHERE oid='imulab_private.athlete_profiles'::regclass")).rows[0];
    assert.equal(after.owner, "postgres");
    assert.equal(after.acl, "{postgres=arwdDxtm/postgres,imulab_session_runtime=arw/postgres}");
    assert.equal((await owner.query("SELECT count(*)::int AS n FROM imulab_private.identity_capabilities")).rows[0].n, 4);
    await owner.query(built.rollbackSql);
    assert.equal((await owner.query("SELECT to_regclass('imulab_private.athlete_profiles') IS NULL AS gone")).rows[0].gone, true);
  } finally { await database.dispose(); }
});

test("the ledger diagnosis script is read-only, equals the generator, and agrees with the install's own comparison", async () => {
  const committed = await readFile(new URL("../../../../../docs/technical-lead/sprint/checks/profile-diagnose-ledger.sql", import.meta.url), "utf8");
  assert.equal(committed, ledgerDiagnosisSql());
  assert.match(committed, /^BEGIN READ ONLY;$/m);
  const { database, admin } = await stagingLike();
  try {
    const all = await admin.query(ledgerDiagnosisSql());
    const row = (Array.isArray(all) ? all : [all]).map(r => r.rows?.[0]).find(r => r?.profile_ledger_diagnosis).profile_ledger_diagnosis;
    assert.equal(row.install_check_would_pass, true);
    assert.deepEqual(row.observed.map(r => r.md5), row.expected.map(r => r.md5));
    assert.equal(row.observed[0].version_type, "integer");
    assert.equal(row.unchanged.athlete_profiles_exists, false);
  } finally { await database.dispose(); }
});

test.after(() => { assert.deepEqual(networkAttempts, []); });

test("the observation scripts for the owner's dashboard are read-only and report the expected facts", async () => {
  const read = async name => readFile(new URL(`../../../../../docs/technical-lead/sprint/checks/${name}`, import.meta.url), "utf8");
  const results = async (admin, sql) => { const all = await admin.query(sql); const list = Array.isArray(all) ? all : [all]; return list.map(r => r.rows?.[0]).find(r => r && Object.keys(r).length === 1 && /^profile_/.test(Object.keys(r)[0])); };
  const { database, admin } = await stagingLike();
  try {
    await admin.query("CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid, email text, email_confirmed_at timestamptz, banned_until timestamptz); CREATE TABLE auth.sessions(user_id uuid)");
    await admin.query(`INSERT INTO auth.users VALUES ('${staging.a.externalSubject}', 'e1-athlete-a-20261010-v2@imulab.invalid', now(), NULL), ('${staging.b.externalSubject}', 'e1-athlete-b-20261010-v2@imulab.invalid', now(), NULL)`);

    const before = (await results(admin, await read("profile-observe-app-state.sql")))?.profile_app_state;
    assert.equal(before.athlete_profiles_exists, false);
    assert.deepEqual(before.ledger.map(r => r.version), [1, 2, 3]);
    assert.deepEqual(before.athlete_a, { users: 1, principals: 1, fences: 1, capabilities: 0, sessions: 0 });
    assert.deepEqual(Object.values(before.athlete_b), [0, 0, 0, 0, 0, 0]);
    assert.equal(before.role_connections, 0);
    assert.equal(before.application_roles.length, 2);
    assert.ok(before.application_roles.every(r => r.login === false && r.super === false && r.bypassrls === false));
    assert.equal(before.owner_role.super, true, "the local owner is a superuser; the live value is what the owner must report");

    const provider = (await results(admin, await read("profile-observe-provider.sql"))).profile_provider_state;
    for (const who of ["A", "B"]) assert.deepEqual(provider[who], { user_count: 1, subject_matches: true, confirmed: true, banned_now: false, sessions: 0 });
    await admin.query("UPDATE auth.users SET banned_until = now() + interval '1 day' WHERE email LIKE 'e1-athlete-b%'");
    assert.equal((await results(admin, await read("profile-observe-provider.sql"))).profile_provider_state.B.banned_now, true);

    const privileges = (await results(admin, await read("profile-observe-privileges.sql"))).profile_privileges;
    assert.deepEqual(privileges.default_acl, []);
    assert.ok(privileges.table_grantees.includes("imulab_session_runtime") && !privileges.table_grantees.includes("PUBLIC"));
    assert.ok(Array.isArray(privileges.event_triggers) && Array.isArray(privileges.application_role_memberships));
    assert.deepEqual(privileges.rules_on_application_relations, []);
    assert.ok(privileges.publications.every(p => p.all_tables === false && p.application_tables.length === 0 && p.schemas.length === 0));

    await admin.query((await buildLocal(admin)).installSql);
    const after = (await results(admin, await read("profile-observe-app-state.sql"))).profile_app_state;
    assert.equal(after.athlete_profiles_exists, true);
    assert.deepEqual(after.ledger.map(r => r.version), [1, 2, 3, 4]);
    assert.deepEqual(after.athlete_b, { users: 1, bootstraps: 1, mappings: 1, principals: 1, capabilities: 2, sessions: 0 });
    assert.equal(after.athlete_a.capabilities, 2);

    // Each script runs in a read-only transaction and contains no statement that writes.
    for (const name of ["profile-observe-app-state.sql", "profile-observe-provider.sql", "profile-observe-privileges.sql"]) {
      const text = await read(name);
      assert.match(text, /^BEGIN READ ONLY;$/m, `${name} must start a read-only transaction`);
      const code = text.split("\n").filter(line => !line.trim().startsWith("--")).join("\n");
      assert.doesNotMatch(code, /^\s*(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|GRANT|REVOKE|TRUNCATE)\b/im, `${name} contains a write statement`);
    }
  } finally { await database.dispose(); }
});

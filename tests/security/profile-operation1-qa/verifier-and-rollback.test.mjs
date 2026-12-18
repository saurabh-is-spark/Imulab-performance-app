// QA probes 8 to 9: verify.sql after hand-made drift of each kind, and rollback-0004.sql after profile use.
import assert from "node:assert/strict";
import test from "node:test";
import { built, message, snapshot, staging, stagingLike } from "./helpers.mjs";

const profileRow = id => JSON.stringify({ id, clientId: id, profile: {} });

test("QA8: verify.sql detects each drift kind it claims to; undetected kinds are listed as todo", async () => {
  const { database, admin } = await stagingLike();
  try {
    const b = await built();
    await admin.query(b.installSql);
    assert.equal(await message(admin.query(b.verifySql)), "OK");
    const T = "imulab_private.athlete_profiles";
    const detected = [
      [`GRANT DELETE ON ${T} TO ${staging.runtimeRole}`, `REVOKE DELETE ON ${T} FROM ${staging.runtimeRole}`],
      [`GRANT TRUNCATE ON ${T} TO ${staging.runtimeRole}`, `REVOKE TRUNCATE ON ${T} FROM ${staging.runtimeRole}`],
      [`GRANT SELECT ON ${T} TO ${staging.operatorRole}`, `REVOKE SELECT ON ${T} FROM ${staging.operatorRole}`],
      [`GRANT SELECT ON ${T} TO PUBLIC`, `REVOKE SELECT ON ${T} FROM PUBLIC`],
      [`ALTER TABLE ${T} NO FORCE ROW LEVEL SECURITY`, `ALTER TABLE ${T} FORCE ROW LEVEL SECURITY`],
      [`CREATE POLICY extra ON ${T} USING (true)`, `DROP POLICY extra ON ${T}`],
      [`DELETE FROM imulab_private.identity_capabilities WHERE subject_id='${staging.b.subjectId}' AND capability='profile.write'`, null],
    ];
    for (const [drift, undo] of detected) {
      if (drift.startsWith("DELETE")) { await admin.query("SELECT set_config('imulab.environment','staging',false), set_config('imulab.principal_id','qa',false)"); }
      await admin.query(drift);
      assert.match(await message(admin.query(b.verifySql)), /OP1_VERIFY_/, `not detected: ${drift}`);
      if (undo) { await admin.query(undo); assert.equal(await message(admin.query(b.verifySql)), "OK"); } else break;
    }
  } finally { await database.dispose(); }
});

for (const [name, drift] of [
  ["policy expression replaced by USING (true)", `ALTER POLICY transaction_principal ON imulab_private.athlete_profiles USING (true) WITH CHECK (true)`],
  ["retain_record trigger disabled", `ALTER TABLE imulab_private.athlete_profiles DISABLE TRIGGER retain_record`],
  ["a third role holds SELECT", `CREATE ROLE qa_reader NOLOGIN; GRANT SELECT ON imulab_private.athlete_profiles TO qa_reader`],
  ["column-level grant to the identity operator", `GRANT SELECT (data) ON imulab_private.athlete_profiles TO ${staging.operatorRole}`],
  ["CHECK constraint dropped", `DO $$ DECLARE n text; BEGIN SELECT conname INTO n FROM pg_constraint WHERE conrelid='imulab_private.athlete_profiles'::regclass AND contype='c' LIMIT 1;
    EXECUTE format('ALTER TABLE imulab_private.athlete_profiles DROP CONSTRAINT %I', n); END $$`],
  ["the runtime role becomes the table owner", `ALTER TABLE imulab_private.athlete_profiles OWNER TO ${staging.runtimeRole}`],
]) {
  test(`QA8 gap: verify.sql notices ${name}`, async () => {
    const { database, admin } = await stagingLike();
    try {
      const b = await built(); await admin.query(b.installSql);
      await admin.query(drift);
      assert.match(await message(admin.query(b.verifySql)), /OP1_VERIFY_/);
    } finally { await database.dispose(); }
  });
}

test("QA9: rollback is refused once a profile row, a profile operation or history exists, and install cannot be re-run after a rollback", async () => {
  const { database, admin } = await stagingLike();
  try {
    const b = await built(); await admin.query(b.installSql);
    await admin.query("INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ('staging',$1,$2)", [staging.a.subjectId, profileRow(staging.a.subjectId)]);
    const before = await snapshot(admin);
    assert.match(await message(admin.query(b.rollbackSql)), /OP1_ROLLBACK_TABLE_USED/);
    assert.deepEqual(await snapshot(admin), before);
  } finally { await database.dispose(); }
  const clean = await stagingLike();
  try {
    const b = await built(); await clean.admin.query(b.installSql);
    assert.equal(await message(clean.admin.query(b.rollbackSql)), "OK");
    assert.match(await message(clean.admin.query(b.rollbackSql)), /OP1_ROLLBACK_LEDGER/);
    // After rollback, B and the capability rows remain, so the same install is refused: a second attempt needs a new package.
    assert.match(await message(clean.admin.query(b.installSql)), /OP1_A_FENCE|OP1_B_PRESENT|OP1_CAPABILITIES_PRESENT/);
    const after = await snapshot(clean.admin);
    assert.deepEqual([after.ledger, after.principals, after.capabilities], [3, 2, 4]);
  } finally { await clean.database.dispose(); }
});

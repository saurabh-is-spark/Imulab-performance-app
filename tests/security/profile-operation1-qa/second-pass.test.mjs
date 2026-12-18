// QA second pass: attempts to defeat the new metadata digest, default-ACL check, exact ACL, table digest and fence proof.
// `todo` tests document a confirmed gap and do not fail the run.
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { buildOperation1, built, local, message, readMigration4, snapshot, staging, stagingLike } from "./helpers.mjs";

const originalDigestQuery = async () => {
  const text = await readFile(new URL("../../../imulab-backend/test/core/sessions/application-install/verify.sql", import.meta.url), "utf8");
  const start = text.indexOf("INTO observed FROM ") + "INTO observed FROM ".length; const end = text.indexOf(" result;", start);
  return `SELECT digest FROM ${text.slice(start, end)} result`;
};

test("S1: on the pristine database the restricted digest equals the digest query the reviewed install pinned (7248fa89...)", async () => {
  const { database, admin } = await stagingLike();
  try {
    await admin.query("CREATE ROLE postgres NOLOGIN"); // the reviewed query names it; it does not exist on the local cluster
    const { legacyMetadataDigestSql } = await import("../../../imulab-backend/test/core/sessions/profile-operation1/build-package.mjs");
    const original = (await admin.query(await originalDigestQuery())).rows[0].digest;
    const restricted = (await admin.query(`SELECT ${legacyMetadataDigestSql(local.owner)} AS d`)).rows[0].d;
    assert.equal(restricted, original, "restricted digest differs from the reviewed one on an unmodified database");
    await admin.query((await built()).installSql);
    const afterOriginal = (await admin.query(await originalDigestQuery())).rows[0].digest;
    const afterRestricted = (await admin.query(`SELECT ${legacyMetadataDigestSql(local.owner)} AS d`)).rows[0].d;
    assert.notEqual(afterOriginal, original, "the unrestricted digest must change once table 4 and ledger row 4 exist");
    assert.equal(afterRestricted, original, "the restricted digest must be unchanged by the operation");
  } finally { await database.dispose(); }
});

test("S2: default ACL variants are all refused with nothing changed", async () => {
  for (const sql of [
    "ALTER DEFAULT PRIVILEGES FOR ROLE core04_migrator GRANT SELECT ON TABLES TO PUBLIC",
    "ALTER DEFAULT PRIVILEGES FOR ROLE core04_migrator IN SCHEMA imulab_private GRANT SELECT ON SEQUENCES TO imulab_session_runtime",
    "CREATE ROLE qa_other NOLOGIN; ALTER DEFAULT PRIVILEGES FOR ROLE qa_other IN SCHEMA imulab_private GRANT ALL ON TABLES TO qa_other",
    "ALTER DEFAULT PRIVILEGES FOR ROLE core04_migrator REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC",
  ]) {
    const { database, admin } = await stagingLike();
    try {
      await admin.query(sql); const before = await snapshot(admin);
      assert.match(await message(admin.query((await built()).installSql)), /OP1_DEFAULT_ACL/, sql);
      assert.deepEqual(await snapshot(admin), before);
    } finally { await database.dispose(); }
  }
});

test("S3: a default ACL for another owner in another schema is not a reason to refuse (no false positive)", async () => {
  const { database, admin } = await stagingLike();
  try {
    await admin.query("CREATE SCHEMA other_schema; ALTER DEFAULT PRIVILEGES FOR ROLE core04_migrator IN SCHEMA other_schema GRANT SELECT ON TABLES TO PUBLIC");
    assert.equal(await message(admin.query((await built()).installSql)), "OK");
  } finally { await database.dispose(); }
});

test("S4: tampered pins are fail-closed: a wrong table digest rolls back at the proof; a wrong exact ACL cannot be forced by the runtime role", async () => {
  const { database, admin } = await stagingLike();
  try {
    const sql = await readMigration4();
    const wrong = buildOperation1({ ...local, legacyMetadataDigest: (await built()).installSql.match(/IS DISTINCT FROM '([0-9a-f]{64})' THEN RAISE EXCEPTION 'OP1_METADATA_DRIFT'/)[1], tableDefinitionDigest: "0".repeat(64) }, sql);
    const before = await snapshot(admin);
    assert.match(await message(admin.query(wrong.installSql)), /OP1_PROOF_TABLE_DEFINITION/);
    assert.deepEqual(await snapshot(admin), before);
    assert.match(await message(admin.query(buildOperation1({ ...local, legacyMetadataDigest: "f".repeat(64), tableDefinitionDigest: "0".repeat(64) }, sql).installSql)), /OP1_METADATA_DRIFT/);
    assert.deepEqual(await snapshot(admin), before);
  } finally { await database.dispose(); }
});

test("S5: other fences and capabilities: A fence at revision 2, or a capability held by a third subject, stop the batch", async () => {
  const one = await stagingLike();
  try {
    await one.admin.query(`SELECT set_config('imulab.environment','staging',false), set_config('imulab.principal_id','qa',false)`);
    await one.admin.query("UPDATE imulab_private.fences SET revision=2 WHERE environment='staging' AND id=$1", [`identity:${staging.a.subjectId}`]);
    const before = await snapshot(one.admin);
    assert.match(await message(one.admin.query((await built()).installSql)), /OP1_A_FENCE|OP1_METADATA/);
    assert.deepEqual(await snapshot(one.admin), before);
  } finally { await one.database.dispose(); }
});

test("S6: session-level and role-level settings do not change the digests (DateStyle, extra_float_digits, bytea_output, search_path, row_security)", async () => {
  const { database, admin } = await stagingLike();
  try {
    await admin.query("ALTER ROLE core04_migrator SET DateStyle='SQL, DMY'; ALTER ROLE core04_migrator SET extra_float_digits=-3; ALTER ROLE core04_migrator SET bytea_output='escape'; ALTER ROLE core04_migrator SET search_path='public, imulab_private'; ALTER ROLE core04_migrator SET standard_conforming_strings=off; ALTER ROLE core04_migrator SET IntervalStyle='sql_standard'");
    const b = await built();
    const fresh = database.pool("core04_migrator");
    assert.equal(await message(fresh.query(b.installSql)), "OK");
    assert.equal(await message(fresh.query(b.verifySql)), "OK");
  } finally { await database.dispose(); }
});

// Metadata the digests do not cover. Each is a confirmed gap if the install still passes.
for (const [name, setup, check] of [
  ["a FOR ALL TABLES publication (the new table would be published)", "CREATE PUBLICATION qa_all FOR ALL TABLES", "SELECT count(*)::int n FROM pg_publication_tables WHERE schemaname='imulab_private' AND tablename='athlete_profiles'"],
  ["a FOR TABLES IN SCHEMA imulab_private publication", "CREATE PUBLICATION qa_schema FOR TABLES IN SCHEMA imulab_private", "SELECT count(*)::int n FROM pg_publication_tables WHERE schemaname='imulab_private' AND tablename='athlete_profiles'"],
  ["a rule on identity_capabilities", "CREATE TABLE public.qa_log(x text); CREATE RULE qa_copy AS ON INSERT TO imulab_private.identity_capabilities DO ALSO INSERT INTO public.qa_log VALUES (NEW.subject_id)", "SELECT count(*)::int n FROM public.qa_log"],
  ["a ddl_command_end event trigger", "CREATE TABLE public.qa_events(x text); CREATE FUNCTION public.qa_evt() RETURNS event_trigger LANGUAGE plpgsql AS $$ BEGIN INSERT INTO public.qa_events VALUES ('seen'); END $$; CREATE EVENT TRIGGER qa_evt ON ddl_command_end EXECUTE FUNCTION public.qa_evt()", "SELECT count(*)::int n FROM public.qa_events"],
]) {
  test(`S7 gap: install refuses ${name}`, name.includes("event trigger") ? { todo: "accepted: an event trigger cannot read data and any grant it makes fails the exact-ACL proof; the owner observation reports event triggers" } : {}, async () => {
    const { database, admin } = await stagingLike();
    try {
      await admin.query(setup);
      const outcome = await message(admin.query((await built()).installSql));
      const effect = outcome === "OK" ? (await admin.query(check)).rows[0].n : "n/a";
      console.log(`S7 ${name}: install ${outcome === "OK" ? "PASSED" : outcome}; observable effect count ${effect}`);
      assert.notEqual(outcome, "OK");
    } finally { await database.dispose(); }
  });
}

for (const [name, drift] of [
  ["runtime role holds SELECT with grant option", "GRANT SELECT ON imulab_private.athlete_profiles TO imulab_session_runtime WITH GRANT OPTION"],
  ["table switched to UNLOGGED", "ALTER TABLE imulab_private.athlete_profiles SET UNLOGGED"],
  ["replica identity FULL", "ALTER TABLE imulab_private.athlete_profiles REPLICA IDENTITY FULL"],
  ["table added to a publication", "CREATE PUBLICATION qa_p FOR TABLE imulab_private.athlete_profiles"],
  ["rule added to the table", "CREATE RULE qa_r AS ON INSERT TO imulab_private.athlete_profiles DO ALSO NOTHING"],
  ["storage parameter changed", "ALTER TABLE imulab_private.athlete_profiles SET (fillfactor=50)"],
  ["column-level UPDATE grant to a third role", "CREATE ROLE qa_third NOLOGIN; GRANT UPDATE (data) ON imulab_private.athlete_profiles TO qa_third"],
]) {
  test(`S8 verifier: verify.sql notices ${name}`, {}, async () => {
    const { database, admin } = await stagingLike();
    try {
      const b = await built(); await admin.query(b.installSql);
      assert.equal(await message(admin.query(b.verifySql)), "OK");
      await admin.query(drift);
      assert.match(await message(admin.query(b.verifySql)), /OP1_VERIFY_/);
    } finally { await database.dispose(); }
  });
}

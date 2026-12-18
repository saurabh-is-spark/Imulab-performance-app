import { networkAttempts } from "../../platform-e1/boundary-candidate/local-only.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { spawn } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { startPostgres } from "../../persistence/postgres.mjs";
import { migrate, grantRuntime, grantIdentityOperator } from "../../../../src/persistence/migrate.mjs";
import { bindSessionPool } from "../../../../src/auth/sessionRuntime.mjs";
import { approvalFixture, syntheticSource } from "./binding-fixture.mjs";
import { fixed, retainedContinuation, hash, validateApproval, poolOptions, sourceFor, verifySocket, cleanEnvironment, budgets } from "./binding-policy.mjs";
import { encodeRestrictedPacket } from "./binding-packet.mjs";
import { temporaryCredential, setOwnerScope } from "./binding-database.mjs";
import { executeApproved, exchangeRestricted } from "./application-binding.mjs";

function continuedApproval() {
  const approval = approvalFixture();
  approval.schemaVersion = "core-application-binding-direct-approval-v2";
  approval.continuation = { ...retainedContinuation };
  approval.mapping.approvalId = retainedContinuation.approvalId;
  approval.mapping.approvedBy = retainedContinuation.approvedBy;
  return approval;
}

test("direct target: new explicit mode/schema reject old approvals and endpoint substitution", () => {
  const approval = continuedApproval();
  const validate = value => { const text = JSON.stringify(value); return validateApproval(text, hash(text), syntheticSource); };
  assert.equal(fixed.connectionMode, "direct"); assert.equal(fixed.host, "db.rmypuzdijophgopiyixy.supabase.co");
  assert.deepEqual(validate(approval), approval);
  for (const mutate of [
    value => { value.schemaVersion = "core-application-binding-approval-v1"; delete value.continuation; },
    value => { value.schemaVersion = "core-application-binding-approval-v2"; },
    value => { value.configuration.fixed.host = "aws-1-eu-central-1.pooler.supabase.com"; },
    value => { value.configuration.fixed.host = "db.other-project.supabase.co"; },
    value => { value.configuration.fixed.connectionMode = "pooler"; },
    value => { delete value.configuration.fixed.connectionMode; },
    value => { value.configuration.fixed.port = 6543; },
    value => { value.source.commit = "0".repeat(40); },
    value => { value.continuation.approvedAt = "2026-10-11T13:40:28.361+00:00"; },
  ]) {
    const changed = structuredClone(approval); mutate(changed); assert.throws(() => validate(changed));
  }
});

test("direct target: plain owner/runtime/operator users retain TLS and accepted managed pool binding", async () => {
  const approval = continuedApproval();
  for (const role of ["postgres", fixed.runtimeRole, fixed.operatorRole]) {
    const options = poolOptions(approval, role, "SYNTHETIC_PASSWORD");
    assert.equal(options.user, role); assert.equal(options.host, fixed.host);
    assert.equal(options.ssl.rejectUnauthorized, true); assert.equal(options.ssl.minVersion, "TLSv1.2");
    assert.equal(options.connectionString, undefined); assert.equal(options.stream, undefined);
    const client = { connectionParameters: options, connection: { stream: { encrypted: true, authorized: true, getProtocol: () => "TLSv1.3" } },
      on() {}, removeListener() {}, release() {}, query: async () => ({ rowCount: 1, rows: [{ bound_role: role }] }) };
    verifySocket(client, approval, role);
    assert.equal(await bindSessionPool({ pool: { connect: async () => client }, source: sourceFor(approval), role, connectionUser: role, budgets }).connect(), client);
    for (const change of [
      value => { value.connectionParameters.user = `${role}.${fixed.projectRef}`; },
      value => { value.connectionParameters.host = "aws-1-eu-central-1.pooler.supabase.com"; },
      value => { value.connectionParameters.ssl.ca = "OTHER_CA"; },
      value => { value.connectionParameters.ssl.rejectUnauthorized = false; },
      value => { value.connection.stream.authorized = false; },
    ]) {
      const altered = { ...client, connectionParameters: { ...options, ssl: { ...options.ssl } }, connection: { stream: { ...client.connection.stream } } };
      change(altered); assert.throws(() => verifySocket(altered, approval, role));
    }
    assert.throws(() => poolOptions(approval, `${role}.${fixed.projectRef}`, "SYNTHETIC_PASSWORD"));
  }
});

test("direct target: actual private-child delivery authenticates against disposable PostgreSQL SCRAM", { timeout: 90000 }, async context => {
  assert.equal(realpathSync(tmpdir()), realpathSync("/tmp"), "Use TMPDIR=/private/tmp so parent and clean child share the unchanged Unix-socket guard root.");
  const database = await startPostgres(); let admin;
  try {
    admin = await database.pool("core04_migrator").connect();
    await admin.query("CREATE ROLE postgres LOGIN NOSUPERUSER CREATEROLE CREATEDB; ALTER DATABASE postgres OWNER TO postgres; DROP SCHEMA imulab_private CASCADE");
    const ownerPool = database.pool("postgres", 1);
    await migrate(ownerPool);
    await ownerPool.query(`CREATE ROLE ${fixed.runtimeRole} NOLOGIN NOINHERIT; CREATE ROLE ${fixed.operatorRole} NOLOGIN NOINHERIT`);
    await grantRuntime(ownerPool, fixed.runtimeRole);
    await grantIdentityOperator(ownerPool, { role: fixed.operatorRole, environment: fixed.environment, issuer: fixed.issuer });
    const hba = `${database.directory}/data/pg_hba.conf`;
    await writeFile(hba, `local all ${fixed.runtimeRole},${fixed.operatorRole} scram-sha-256\n` + await readFile(hba, "utf8"));
    await admin.query("SELECT pg_reload_conf()");
    const approval = continuedApproval();
    const seed = async () => {
      await admin.query(`TRUNCATE imulab_private.users, imulab_private.identity_audit, imulab_private.record_history CASCADE;
        DELETE FROM imulab_private.fences WHERE environment='staging';
        ALTER ROLE ${fixed.runtimeRole} NOLOGIN PASSWORD NULL VALID UNTIL '-infinity';
        ALTER ROLE ${fixed.operatorRole} NOLOGIN PASSWORD NULL VALID UNTIL '-infinity'`);
      await admin.query("BEGIN"); await setOwnerScope(admin, approval);
      await admin.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ($1,$2,$3)",
        [fixed.environment, fixed.subjectId, JSON.stringify({ id: fixed.subjectId })]);
      await admin.query(`INSERT INTO imulab_private.identity_bootstraps
        (environment,id,subject_id,issuer,external_subject,client_id,partner_id,role,approved_by,approved_at)
        VALUES ($1,$2,$3,$4,$5,$3,NULL,'client',$6,$7)`,
      [fixed.environment, retainedContinuation.approvalId, fixed.subjectId, fixed.issuer, fixed.externalSubject,
        retainedContinuation.approvedBy, retainedContinuation.approvedAt]);
      await admin.query("COMMIT");
    };
    const retainedRows = async () => (await admin.query(`SELECT
      (SELECT jsonb_agg(to_jsonb(row)) FROM imulab_private.users AS row) AS users,
      (SELECT jsonb_agg(to_jsonb(row)) FROM imulab_private.identity_bootstraps AS row) AS approvals,
      (SELECT jsonb_agg(to_jsonb(row)) FROM imulab_private.record_history AS row) AS history`)).rows[0];
    const run = async wrongPassword => {
      const secrets = []; const exchanges = []; let generated = 0;
      const report = await executeApproved(approval, {
        credentialFactory() {
          const credential = temporaryCredential(Buffer.alloc(32, ++generated).toString("base64url"), Buffer.alloc(16, generated));
          secrets.push(credential.password, credential.verifier); return credential;
        },
        async openOwner() {
          const client = await ownerPool.connect();
          return { query: (...args) => client.query(...args), release: () => client.release(true) };
        },
        async dispatch(credentials, signal, phase, recordConnection) {
          const supplied = wrongPassword && phase === "proof" ? { ...credentials,
            runtime: { ...credentials.runtime, password: Buffer.alloc(32, 99).toString("base64url") } } : credentials;
          const text = JSON.stringify(approval);
          const payload = encodeRestrictedPacket(text, hash(text), supplied, phase);
          const child = spawn(process.execPath, [fileURLToPath(new URL("./direct-scram-worker-fixture.mjs", import.meta.url)), `${database.directory}/sock`],
            { env: cleanEnvironment, stdio: ["ignore", "pipe", "ignore", "pipe", "pipe"] });
          const observation = { phase, pid: child.pid, telemetryBytes: 0, outputBytes: 0 };
          child.stdio[4].on("data", chunk => { observation.telemetryBytes += chunk.length; });
          child.stdout.on("data", chunk => { observation.outputBytes += chunk.length; });
          exchanges.push(observation);
          try { return await exchangeRestricted(child, payload, supplied, signal ?? AbortSignal.timeout(15000), phase, recordConnection); }
          finally { assert.equal(payload.every(byte => byte === 0), true); }
        },
      });
      for (const secret of secrets) assert.equal(JSON.stringify(report).includes(secret), false);
      assert.deepEqual(exchanges.map(value => value.phase), ["proof", "cleanup-denial"]);
      assert.ok(exchanges.every(value => value.pid !== process.pid && value.telemetryBytes <= 4096 && value.outputBytes <= 4096));
      const roles = (await admin.query("SELECT rolcanlogin, rolpassword IS NULL AS cleared, rolvaliduntil::text AS expiry FROM pg_authid WHERE rolname IN ($1,$2)",
        [fixed.runtimeRole, fixed.operatorRole])).rows;
      assert.equal(roles.length, 2); assert.ok(roles.every(value => !value.rolcanlogin && value.cleared && value.expiry === "-infinity"));
      assert.equal((await admin.query("SELECT count(*)::int AS count FROM pg_stat_activity WHERE usename IN ($1,$2)", [fixed.runtimeRole, fixed.operatorRole])).rows[0].count, 0);
      context.diagnostic(`${wrongPassword ? "Wrong-secret" : "Successful"} private child: ${JSON.stringify(exchanges.map(({ phase, telemetryBytes, outputBytes }) => ({ phase, telemetryBytes, outputBytes })))}`);
      return report;
    };
    await context.test("same private packet authenticates both plain roles and preserves retained rows through proof/cleanup", async () => {
      await seed(); const before = await retainedRows(); const report = await run(false);
      assert.equal(report.status, "PASSED_DB_BOOTSTRAP_ONLY", JSON.stringify(report));
      assert.equal(report.connectionMode, "direct"); assert.equal(report.cleanup.credentialConnectionsDenied, 2);
      assert.equal(report.workerDiagnostics.proof.work.lastCompleted.stage, "PROOF_COMPLETE");
      assert.equal(report.workerDiagnostics.cleanupDenial.work.lastCompleted.stage, "DENIAL_COMPLETE");
      assert.deepEqual(report.rows, { mappings: 1, principals: 1, fences: 1, audit: 1, sessions: 0 });
      assert.deepEqual(await retainedRows(), before);
    });
    await context.test("changed secret on the real descriptor fails SCRAM before identity, then cleanup still denies both credentials", async () => {
      await seed(); const before = await retainedRows(); const report = await run(true);
      assert.equal(report.status, "FAILED"); assert.equal(report.primaryFailure.code, "PROOF_FAILED");
      assert.deepEqual(report.workerDiagnostics.proof.work.failure, { stage: "ACQUIRE", role: "RUNTIME", errorClass: "SQLSTATE_28P01" });
      assert.equal(report.runOwnedBackends.length, 0); assert.equal(report.cleanupFailure, null);
      assert.equal(report.cleanup.credentialConnectionsDenied, 2); assert.deepEqual(await retainedRows(), before);
    });
  } finally {
    admin?.release(); await database.dispose();
    assert.equal(existsSync(database.directory), false); assert.deepEqual(networkAttempts, []);
    context.diagnostic("Disposable Unix-socket PostgreSQL removed; no external network. Managed TLS/source startup remains outside this positive test.");
  }
});

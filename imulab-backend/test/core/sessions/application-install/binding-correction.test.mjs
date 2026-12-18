import { networkAttempts } from "../../platform-e1/boundary-candidate/local-only.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { approvalFixture, syntheticSource } from "./binding-fixture.mjs";
import { fixed, retainedContinuation, hash, validateApproval, sourceFor, poolOptions } from "./binding-policy.mjs";
import { observeBackend } from "./binding-identity.mjs";
import { cleanup, cleanupEvidence, setOwnerScope, temporaryCredential } from "./binding-database.mjs";
import { executeApproved, recordBackend } from "./application-binding.mjs";
import { proveRestricted, proveCredentialDenial } from "./binding-proof.mjs";
import { startPostgres } from "../../persistence/postgres.mjs";
import { migrate, grantRuntime, grantIdentityOperator } from "../../../../src/persistence/migrate.mjs";

function continuationFixture() {
  const approval = approvalFixture();
  approval.schemaVersion = "core-application-binding-direct-approval-v2";
  approval.continuation = { ...retainedContinuation };
  approval.mapping.approvalId = retainedContinuation.approvalId;
  approval.mapping.approvedBy = retainedContinuation.approvedBy;
  return approval;
}

test("correction: only exact retained provenance with a new source-pinned approval can continue", () => {
  const approval = continuationFixture();
  const validate = value => { const text = JSON.stringify(value); return validateApproval(text, hash(text), syntheticSource); };
  assert.deepEqual(validate(approval), approval);
  for (const change of [
    value => { value.runId = retainedContinuation.previousRunId; },
    value => { value.continuation.approvedAt = "2026-10-11T13:40:28.361+00:00"; },
    value => { value.continuation.followupSha256 = "0".repeat(64); },
    value => { value.mapping.approvalId = approvalFixture().mapping.approvalId; },
    value => { value.mapping.approvedBy = "different-authority"; },
    value => { value.continuation.extra = true; },
    value => { value.source.commit = "e".repeat(40); },
    value => { value.expiresAtMs = Date.now() - 1; },
    value => { delete value.continuation; },
    value => { value.schemaVersion = "core-application-binding-approval-v1"; },
  ]) {
    const changed = structuredClone(approval); change(changed); assert.throws(() => validate(changed));
  }
});

test("correction: verified identity survives label diagnostics; TLS/wire/role/database remain mandatory", async () => {
  const approval = approvalFixture();
  const identity = { role: fixed.runtimeRole, database: fixed.database, pid: 42, backendStart: "2026-10-11 13:40:28.987714+00" };
  const clientFor = (row, application = "POOLER_LABEL") => ({
    connectionParameters: poolOptions(approval, fixed.runtimeRole, "SYNTHETIC_PASSWORD"),
    connection: { stream: { encrypted: true, authorized: true, getProtocol: () => "TLSv1.3" } },
    async query(sql) {
      if (sql.includes("current_user")) return { rows: [row] };
      if (application === "FAIL") throw new Error("SYNTHETIC_LABEL_SECRET");
      return { rows: [{ application }] };
    },
  });
  for (const label of ["RUN_LABEL", "POOLER_LABEL", "OTHER_LABEL", "FAIL"]) {
    const records = []; const recordConnection = value => recordBackend(approval, records, value);
    const pending = observeBackend(clientFor(identity, label), approval, fixed.runtimeRole, { recordConnection });
    if (label === "FAIL") await assert.rejects(pending); else await pending;
    assert.deepEqual(records, [{ ...identity, application: label === "FAIL" ? "NOT_OBSERVED" : label }]);
    assert.equal(JSON.stringify(records).includes("SYNTHETIC_LABEL_SECRET"), false);
  }
  for (const change of [
    client => { client.connection.stream.authorized = false; },
    client => { client.connectionParameters.user = "postgres"; },
    client => { client.connectionParameters.database = "other"; },
    client => { client.connectionParameters.ssl.rejectUnauthorized = false; },
  ]) {
    const client = clientFor(identity); change(client); const records = [];
    await assert.rejects(observeBackend(client, approval, fixed.runtimeRole, { recordConnection: value => records.push(value) }));
    assert.equal(records.length, 0);
  }
  for (const changed of [{ ...identity, role: "postgres" }, { ...identity, database: "other" }, { ...identity, pid: 0 },
    { ...identity, backendStart: "invalid" }]) {
    const records = [];
    await assert.rejects(observeBackend(clientFor(changed), approval, fixed.runtimeRole, { recordConnection: value => records.push(value) }));
    assert.equal(records.length, 0);
  }
  const records = []; recordBackend(approval, records, { ...identity, application: "POOLER_LABEL" });
  assert.throws(() => recordBackend(approval, records, { ...identity, role: fixed.operatorRole, application: "POOLER_LABEL" }));
  recordBackend(approval, records, { ...identity, backendStart: "2026-10-11 13:40:29.987714+00", application: "POOLER_LABEL" });
  assert.equal(records.length, 2);
});

test("correction: local SQL continuation, exact termination and partial failure evidence", { timeout: 90000 }, async context => {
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
    const approval = continuationFixture();
    const source = { ...sourceFor(approval), mode: "local-test", host: `${database.directory}/sock` };
    const seed = async (change = {}) => {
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
        change.approvedBy ?? retainedContinuation.approvedBy, change.approvedAt ?? retainedContinuation.approvedAt]);
      await admin.query("COMMIT");
    };
    const retainedRows = async () => (await admin.query(`SELECT
      (SELECT jsonb_agg(to_jsonb(row)) FROM imulab_private.users AS row) AS users,
      (SELECT jsonb_agg(to_jsonb(row)) FROM imulab_private.identity_bootstraps AS row) AS approvals,
      (SELECT jsonb_agg(to_jsonb(row)) FROM imulab_private.record_history AS row) AS history`)).rows[0];
    const run = async ({ primaryError, cleanupError, afterWork, selectedApproval = approval } = {}) => {
      let acquisitions = 0; const queries = []; const phases = []; const secrets = [];
      const report = await executeApproved(selectedApproval, {
        credentialFactory() { const credential = temporaryCredential(); secrets.push(credential.password, credential.verifier); return credential; },
        async openOwner() {
          acquisitions += 1;
          if (acquisitions === 2 && cleanupError === "connect") throw new Error("SYNTHETIC_OWNER_SECRET");
          const raw = await ownerPool.connect();
          return { release: () => raw.release(true), async query(sql, values) {
            queries.push(sql);
            if (acquisitions === 2 && cleanupError === "disable" && sql.startsWith("ALTER ROLE")) throw new Error("SYNTHETIC_OWNER_SECRET");
            let result;
            try { result = await raw.query(sql, values); }
            catch (error) {
              context.diagnostic(`Local SQLSTATE ${/^[0-9A-Z]{5}$/.test(error.code) ? error.code : "unknown"}`);
              throw error;
            }
            if (sql === "COMMIT" && ((acquisitions === 1 && primaryError === "commit") ||
                (acquisitions === 2 && cleanupError === "commit"))) throw new Error("SYNTHETIC_OWNER_SECRET");
            if (acquisitions === 2 && cleanupError === "observe" && sql.includes("AS disabled")) throw new Error("SYNTHETIC_OWNER_SECRET");
            return result;
          } };
        },
        async dispatch(credentials, signal, phase, recordConnection) {
          phases.push(phase);
          const runtime = database.pool(fixed.runtimeRole, 1); const operator = database.pool(fixed.operatorRole, 1);
          runtime.options.password = credentials.runtime.password; operator.options.password = credentials.operator.password;
          runtime.options.application_name = "Supavisor"; operator.options.application_name = "pooler-other-label";
          try {
            if (phase === "cleanup-denial") {
              if (cleanupError === "denial") throw new Error("SYNTHETIC_DENIAL_SECRET");
              const deniedOperator = cleanupError === "second-denial" ? { connect: async () => { throw new Error("SYNTHETIC_DENIAL_SECRET"); } } : operator;
              return await proveCredentialDenial({ runtime, operator: deniedOperator }, { approval: selectedApproval, checkSocket() {},
                recordConnection, recordDenial: role => recordConnection({ credentialDenied: role }) });
            }
            if (primaryError === "child") throw new Error("SYNTHETIC_CHILD_SECRET");
            const proof = await proveRestricted(selectedApproval, { runtime, operator }, { source, checkSocket() {}, recordConnection });
            await afterWork?.(credentials); return proof;
          } finally { await runtime.end(); await operator.end(); }
        },
      });
      for (const secret of [...secrets, "SYNTHETIC_OWNER_SECRET", "SYNTHETIC_CHILD_SECRET", "SYNTHETIC_DENIAL_SECRET"]) {
        assert.equal(JSON.stringify(report).includes(secret), false);
      }
      assert.equal(queries.some(sql => /INSERT INTO imulab_private.(users|identity_bootstraps)|DELETE |TRUNCATE |UPDATE imulab_private/.test(sql)), false);
      return { report, phases };
    };

    await context.test("exact continuation binds once with pooler labels without changing retained rows/history", async () => {
      await seed(); const before = await retainedRows(); const { report, phases } = await run();
      assert.equal(report.status, "PASSED_DB_BOOTSTRAP_ONLY", JSON.stringify(report));
      assert.deepEqual(phases, ["proof", "cleanup-denial"]);
      assert.equal(report.primaryFailure, null); assert.equal(report.cleanupFailure, null);
      assert.equal(report.cleanup.credentialConnectionsDenied, 2);
      assert.equal(report.progress.provisioningCommitted, true);
      assert.ok(report.runOwnedBackends.some(row => row.application === "POOLER_LABEL"));
      assert.ok(report.runOwnedBackends.some(row => row.application === "OTHER_LABEL"));
      assert.deepEqual(await retainedRows(), before);
      const repeated = await run(); assert.equal(repeated.report.reason, "TARGET_OCCUPIED");
      assert.deepEqual(repeated.phases, []); assert.deepEqual(await retainedRows(), before);
    });

    await context.test("fresh mode and altered retained state fail before credentials or child dispatch", async () => {
      const mutations = [
        async () => {},
        async () => { await admin.query("UPDATE imulab_private.users SET revision=2,data=data||'{\"changed\":true}'::jsonb"); },
        async () => { await admin.query("INSERT INTO imulab_private.fences(environment,id) VALUES ($1,$2)", [fixed.environment, `identity:${fixed.subjectId}`]); },
        async () => { await admin.query(`INSERT INTO imulab_private.subject_mappings(environment,issuer,external_subject,subject_id) VALUES ($1,$2,$3,$4)`,
          [fixed.environment, fixed.issuer, fixed.externalSubject, fixed.subjectId]); },
        async () => { await admin.query(`ALTER ROLE ${fixed.runtimeRole} VALID UNTIL 'infinity'`); },
      ];
      for (const [index, mutate] of mutations.entries()) {
        await seed(); await mutate(); const before = await retainedRows();
        const { report, phases } = await run(index === 0 ? { selectedApproval: approvalFixture() } : {});
        assert.equal(report.reason, "TARGET_OCCUPIED"); assert.equal(report.progress.provisioningAttempted, false);
        assert.deepEqual(phases, []); assert.deepEqual(await retainedRows(), before);
      }
      for (const change of [{ approvedBy: "different-original-approver" }, { approvedAt: "2026-10-11T13:40:28.361908+00:00" }]) {
        await seed(change); const before = await retainedRows(); const { report, phases } = await run();
        assert.equal(report.reason, "TARGET_OCCUPIED"); assert.deepEqual(phases, []);
        assert.deepEqual(await retainedRows(), before);
      }
    });

    await context.test("primary failure and cleanup failure retain independent stages without retry", async () => {
      for (const cleanupError of ["connect", "disable", "commit", "observe", "denial"]) {
        await seed(); const { report, phases } = await run({ primaryError: "child", cleanupError });
        assert.equal(report.reason, "CLEANUP_REQUIRED");
        assert.deepEqual(report.primaryFailure, { phase: "RESTRICTED_PROOF", code: "PROOF_FAILED" });
        const expectedPhase = { connect: "CLEANUP_CONNECT", disable: "CREDENTIAL_DISABLE", commit: "CLEANUP_COMMIT",
          observe: "CLEANUP_OBSERVATION", denial: "CREDENTIAL_DENIAL" }[cleanupError];
        assert.deepEqual(report.cleanupFailure, { phase: expectedPhase, code: "PROOF_FAILED" });
        assert.equal(report.cleanup.commitAcknowledged, ["observe", "denial"].includes(cleanupError));
        assert.equal(report.cleanup.passwordsClearedAcknowledged, ["observe", "denial"].includes(cleanupError));
        assert.equal(report.cleanup.commitSent, cleanupError === "commit");
        assert.equal(phases.filter(phase => phase === "proof").length, 1);
        assert.equal(report.reconciliationRequired, true);
      }
    });

    await context.test("acknowledged proof/readback survive later denial failure; unknown provision commit stays unknown", async () => {
      await seed(); const failed = await run({ cleanupError: "denial" });
      assert.equal(failed.report.primaryFailure, null);
      assert.equal(failed.report.proof.bootstrapBound, true); assert.equal(failed.report.rows.principals, 1);
      assert.equal(failed.report.cleanup.remainingRoleBackends, 0);
      assert.equal(failed.report.cleanup.credentialConnectionsDenied, 0);
      await seed(); const partial = await run({ cleanupError: "second-denial" });
      assert.equal(partial.report.reason, "CLEANUP_REQUIRED");
      assert.equal(partial.report.cleanup.credentialConnectionsDenied, 1);
      assert.equal(partial.report.cleanup.commitAcknowledged, true);
      assert.equal(partial.report.proof.bootstrapBound, true);
      await seed(); const ambiguous = await run({ primaryError: "commit" });
      assert.deepEqual(ambiguous.report.primaryFailure, { phase: "PROVISION_COMMIT", code: "COMMIT_OUTCOME_UNKNOWN" });
      assert.equal(ambiguous.report.progress.provisioningCommitUnknown, true);
      assert.equal(ambiguous.report.cleanup.credentialsDisabled, true);
      assert.deepEqual(ambiguous.phases, ["cleanup-denial"]);
    });

    await context.test("unrecorded pooler backend is not killed and committed credential clearing stays acknowledged", async () => {
      await seed(); let retainedClient; let retainedPool;
      try {
        const { report } = await run({ afterWork: async credentials => {
          retainedPool = database.pool(fixed.runtimeRole, 1); retainedPool.options.password = credentials.runtime.password;
          retainedPool.options.application_name = "Supavisor";
          retainedClient = await retainedPool.connect(); retainedClient.on("error", () => {});
        } });
        assert.equal(report.reason, "CLEANUP_REQUIRED");
        assert.equal(report.cleanupFailure.phase, "CLEANUP_OBSERVATION");
        assert.equal(report.cleanup.credentialsDisabled, true); assert.equal(report.cleanup.passwordsClearedAcknowledged, true);
        assert.equal(report.cleanup.remainingRoleBackends, 1); assert.equal(report.cleanup.credentialConnectionsDenied, 0);
        assert.equal(report.rows.principals, 1); assert.equal(report.proof.bootstrapBound, true);
        assert.equal((await retainedClient.query("SELECT 1 AS alive")).rows[0].alive, 1);
      } finally { retainedClient?.release(true); if (retainedPool) await retainedPool.end(); }
    });

    await context.test("exact PID/start/database/role, not pooler name, governs termination and PID reuse denial", async () => {
      await seed();
      await admin.query("ALTER ROLE postgres SUPERUSER");
      let retainedClient; let retainedPool;
      try {
        const credential = temporaryCredential();
        await admin.query(`ALTER ROLE ${fixed.runtimeRole} LOGIN PASSWORD '${credential.verifier}' VALID UNTIL 'infinity'`);
        retainedPool = database.pool(fixed.runtimeRole, 1); retainedPool.options.password = credential.password;
        retainedPool.options.application_name = "Supavisor";
        retainedClient = await retainedPool.connect(); retainedClient.on("error", () => {});
        const records = [];
        await observeBackend(retainedClient, approval, fixed.runtimeRole, { checkSocket() {}, recordConnection: value => recordBackend(approval, records, value) });
        await retainedClient.query("SET application_name='changed-after-observation'");
        for (const changed of [{ ...records[0], backendStart: "2000-01-01 00:00:00+00" },
          { ...records[0], role: fixed.operatorRole }, { ...records[0], database: "other" }]) {
          const client = await ownerPool.connect(); const evidence = cleanupEvidence();
          try { await assert.rejects(cleanup(client, approval, { touched: true, connections: [changed] }, evidence)); }
          finally { client.release(true); }
          assert.equal(evidence.commitAcknowledged, true);
          assert.equal((await retainedClient.query("SELECT 1 AS alive")).rows[0].alive, 1);
        }
        const client = await ownerPool.connect(); const evidence = cleanupEvidence();
        try { await cleanup(client, approval, { touched: true, connections: records }, evidence); }
        finally { client.release(true); }
        assert.equal(evidence.terminationChecks, 1); assert.equal(evidence.remainingRoleBackends, 0);
      } finally {
        retainedClient?.release(true); if (retainedPool) await retainedPool.end();
        await admin.query("ALTER ROLE postgres NOSUPERUSER");
      }
    });
  } finally {
    admin?.release(); await database.dispose();
    assert.equal(existsSync(database.directory), false); assert.deepEqual(networkAttempts, []);
    context.diagnostic("Disposable Unix-socket cluster removed; zero external network attempts. No managed TLS/termination/cache claim.");
  }
});

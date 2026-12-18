import { networkAttempts } from "../../platform-e1/boundary-candidate/local-only.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { startPostgres } from "../../persistence/postgres.mjs";
import { migrate, grantRuntime, grantIdentityOperator } from "../../../../src/persistence/migrate.mjs";
import { approvalFixture } from "./binding-fixture.mjs";
import { fixed, applicationName, sourceFor } from "./binding-policy.mjs";
import { temporaryCredential } from "./binding-database.mjs";
import { executeApproved } from "./application-binding.mjs";
import { proveRestricted, proveCredentialDenial } from "./binding-proof.mjs";
import { observeBackend } from "./binding-identity.mjs";

test("new binding orchestration on disposable PostgreSQL with actual restricted SCRAM authentication", { timeout: 90000 }, async context => {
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
    const source = { ...sourceFor(approvalFixture()), mode: "local-test", host: `${database.directory}/sock` };
    const reset = async () => {
      await admin.query(`TRUNCATE imulab_private.users, imulab_private.identity_audit, imulab_private.record_history CASCADE;
        DELETE FROM imulab_private.fences WHERE environment='staging';
        ALTER ROLE ${fixed.runtimeRole} NOLOGIN PASSWORD NULL; ALTER ROLE ${fixed.operatorRole} NOLOGIN PASSWORD NULL`);
    };
    const roleState = async () => (await admin.query(`SELECT rolname, rolcanlogin, rolpassword IS NULL AS cleared
      FROM pg_authid WHERE rolname IN ($1,$2) ORDER BY rolname`, [fixed.runtimeRole, fixed.operatorRole])).rows;
    const contained = async () => {
      const rows = await roleState(); assert.equal(rows.length, 2);
      assert.ok(rows.every(row => !row.rolcanlogin && row.cleared));
      assert.equal((await admin.query("SELECT count(*)::int AS count FROM pg_stat_activity WHERE usename IN ($1,$2)",
        [fixed.runtimeRole, fixed.operatorRole])).rows[0].count, 0);
    };
    const run = async ({ ownerFailure, workerFailure, cleanupFailure, wrongPassword = false, retainedBackend } = {}) => {
      let acquisitions = 0; let generated = 0; let dispatched = false;
      let retainedPool; let retainedClient;
      const approval = approvalFixture(); const secrets = [];
      const result = await executeApproved(approval, {
        credentialFactory() {
          const credential = temporaryCredential(Buffer.alloc(32, ++generated).toString("base64url"), Buffer.alloc(16, generated));
          secrets.push(credential.password, credential.verifier); return credential;
        },
        async openOwner() {
          acquisitions += 1;
          if (cleanupFailure && acquisitions === 2) throw new Error("SYNTHETIC_OWNER_SECRET");
          const raw = await ownerPool.connect();
          return { release: () => raw.release(true), async query(sql, values) {
            if (acquisitions === 1 && ownerFailure === "before-commit" && sql.startsWith("INSERT INTO imulab_private.identity_bootstraps")) throw new Error("SYNTHETIC_OWNER_SECRET");
            let result;
            try { result = await raw.query(sql, values); }
            catch (error) { context.diagnostic(`Local fixture SQLSTATE ${error.code ?? 'unknown'} during ${sql.split(/\s/)[0]} constraint ${error.constraint ?? 'unknown'}`); throw error; }
            if (acquisitions === 1 && ownerFailure === "unknown-commit" && sql === "COMMIT") throw new Error("SYNTHETIC_OWNER_SECRET");
            return result;
          } };
        },
        async dispatch(credentials, signal, phase, recordConnection) {
          if (phase === "proof") dispatched = true;
          assert.deepEqual(Object.keys(credentials).sort(), ["operator", "runtime"]);
          const runtime = database.pool(fixed.runtimeRole, 1); const operator = database.pool(fixed.operatorRole, 1);
          runtime.options.password = wrongPassword ? "SYNTHETIC_WRONG_PASSWORD" : credentials.runtime.password;
          operator.options.password = credentials.operator.password;
          runtime.options.application_name = operator.options.application_name = applicationName(approval);
          const operatorWrapper = { async connect() {
            const client = await operator.connect(); const query = client.query.bind(client);
            client.query = async (...args) => {
              const result = await query(...args);
              if (workerFailure === "unknown-commit" && args[0] === "COMMIT") throw Object.assign(new Error("SYNTHETIC_CHILD_SECRET"), { code: "ECONNRESET" });
              return result;
            };
            return client;
          } };
          try {
            if (phase === "cleanup-denial") return await proveCredentialDenial({ runtime, operator }, {
              approval, checkSocket() {}, recordConnection, recordDenial: role => recordConnection({ credentialDenied: role }) });
            if (workerFailure === "throw") throw new Error("SYNTHETIC_CHILD_SECRET");
            const proof = await proveRestricted(approval, { runtime, operator: operatorWrapper }, { source, checkSocket() {}, recordConnection });
            if (retainedBackend) {
              retainedPool = database.pool(fixed.runtimeRole, 1);
              retainedPool.options.password = credentials.runtime.password;
              retainedPool.options.application_name = retainedBackend === "owned" ? applicationName(approval) : "unattributed-backend";
              retainedClient = await retainedPool.connect(); retainedClient.on("error", () => {});
              if (retainedBackend === "owned") await observeBackend(retainedClient, approval, fixed.runtimeRole, { checkSocket() {}, recordConnection });
            }
            return proof;
          } finally { await runtime.end(); await operator.end(); }
        },
      });
      if (retainedClient) {
        if (retainedBackend === "unattributed") assert.equal((await retainedClient.query("SELECT 1 AS alive")).rows[0].alive, 1);
        retainedClient.release(); await retainedPool.end();
      }
      for (const secret of [...secrets, "SYNTHETIC_OWNER_SECRET", "SYNTHETIC_CHILD_SECRET"]) assert.equal(JSON.stringify(result).includes(secret), false);
      return { result, dispatched };
    };

    await context.test("successful one-shot provisioning, real SCRAM login, clock/bind/deny and cleanup", async () => {
      await reset(); const { result, dispatched } = await run();
      assert.equal(dispatched, true); assert.equal(result.status, "PASSED_DB_BOOTSTRAP_ONLY");
      assert.deepEqual(result.rows, { mappings: 1, principals: 1, fences: 1, audit: 1, sessions: 0 });
      assert.equal(result.proof.providerCalls, 0); assert.equal(result.cleanup.credentialsDisabled, true);
      await contained();
    });
    await context.test("occupied immutable mapping refuses provisioning and never dispatches child", async () => {
      const { result, dispatched } = await run();
      assert.equal(result.reason, "TARGET_OCCUPIED"); assert.equal(dispatched, false);
      assert.equal(result.cleanup.notProvisioned, true); await contained();
    });
    await context.test("partial provisioning error rolls back LOGIN, credentials and rows", async () => {
      await reset(); const { result, dispatched } = await run({ ownerFailure: "before-commit" });
      assert.equal(result.status, "FAILED"); assert.equal(dispatched, false); await contained();
      assert.equal((await admin.query("SELECT count(*)::int AS count FROM imulab_private.users WHERE environment='staging'")).rows[0].count, 0);
    });
    await context.test("owner commit ambiguity retains history but revokes credentials without dispatch/retry", async () => {
      await reset(); const { result, dispatched } = await run({ ownerFailure: "unknown-commit" });
      assert.equal(result.reason, "COMMIT_OUTCOME_UNKNOWN"); assert.equal(result.reconciliationRequired, true);
      assert.equal(dispatched, false); await contained();
      assert.equal((await admin.query("SELECT count(*)::int AS count FROM imulab_private.identity_bootstraps WHERE environment='staging'")).rows[0].count, 1);
    });
    await context.test("worker bootstrap commit ambiguity is not relabeled success", async () => {
      await reset(); const { result } = await run({ workerFailure: "unknown-commit" });
      assert.equal(result.reason, "COMMIT_OUTCOME_UNKNOWN"); assert.equal(result.reconciliationRequired, true); await contained();
      assert.equal((await admin.query("SELECT count(*)::int AS count FROM imulab_private.identity_principals WHERE environment='staging'")).rows[0].count, 1);
    });
    await context.test("bad SCRAM password cannot pass proof; cleanup still runs", async () => {
      await reset(); const { result } = await run({ wrongPassword: true });
      assert.equal(result.status, "FAILED"); assert.equal(result.cleanup.credentialsDisabled, true); await contained();
    });
    await context.test("child failure runs cleanup and cleanup failure demands explicit recovery", async () => {
      await reset(); const failed = await run({ workerFailure: "throw" });
      assert.equal(failed.result.status, "FAILED"); await contained();
      await reset(); const unclean = await run({ workerFailure: "throw", cleanupFailure: true });
      assert.equal(unclean.result.reason, "CLEANUP_REQUIRED");
      assert.equal(unclean.result.recovery, "OWNER_DISABLE_BOTH_ROLES_CLEAR_PASSWORDS_RECONCILE_RUN_SESSIONS_AND_POOLER_CACHE");
      assert.ok((await roleState()).every(row => row.rolcanlogin));
      await reset(); await contained();
    });
    await context.test("retained owned backend is terminated by exact identity; unattributed backend is not killed", async () => {
      await admin.query("ALTER ROLE postgres SUPERUSER");
      try {
        await reset(); const owned = await run({ retainedBackend: "owned" });
        assert.equal(owned.result.status, "PASSED_DB_BOOTSTRAP_ONLY");
        assert.equal(owned.result.runOwnedBackends.length, 3); await contained();
        await reset(); const unrelated = await run({ retainedBackend: "unattributed" });
        assert.equal(unrelated.result.reason, "CLEANUP_REQUIRED"); await contained();
      } finally { await admin.query("ALTER ROLE postgres NOSUPERUSER"); }
    });
  } finally {
    admin?.release(); await database.dispose();
    assert.equal(existsSync(database.directory), false); assert.deepEqual(networkAttempts, []);
    context.diagnostic("Disposable cluster removed; zero network attempts. TLS tested structurally, not against a managed endpoint.");
  }
});

import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { createRepository, fingerprint } from "../../../src/persistence/repository.mjs";
import { importSyntheticSnapshot, parseSyntheticSnapshot } from "../../../src/persistence/legacyImport.mjs";
import { loadMigrations, migrate, grantRuntime } from "../../../src/persistence/migrate.mjs";
import { poolConfiguration } from "../../../src/persistence/pool.mjs";
import { collections } from "../../../src/persistence/records.mjs";
import { startPostgres } from "./postgres.mjs";

const context = (patch = {}) => ({
  environment: "synthetic", actorKind: "human", principalId: "principal-a", operation: "core04-proof",
  key: randomUUID(), operationId: randomUUID(), fingerprint: fingerprint({ synthetic: true }),
  fenceIds: ["principal-a"], ...patch,
});
const syntheticAuthority = {
  refreshContext: async (input) => input,
  authorize: async () => true,
};
const snapshot = () => ({
  users: [{ id: "legacy-athlete", role: "client", email: "athlete@example.invalid", createdAt: "2020-01-01" },
    { id: "legacy-partner", role: "partner", email: "partner@example.invalid" }],
  patients: [{ id: "legacy-patient", clientId: "legacy-athlete", dateOfBirth: "2000-01-01" }],
  orders: [{ id: "legacy-order", patientId: "legacy-patient", clientId: "legacy-athlete", labId: "synthetic-lab", externalSampleId: "accession-a" }],
  samples: [{ id: "legacy-sample", orderId: "legacy-order", patientId: "legacy-patient", clientId: "legacy-athlete", labId: "synthetic-lab", externalSampleId: "accession-a", revision: 3, sourceRevision: "corrected:2", collectedAt: "2020-01-02" }],
  markerResults: [{ id: "legacy-marker", sampleId: "legacy-sample", valueRaw: "<5", valueNumeric: null, history: [{ valueRaw: "7", at: "2020-01-03" }] }],
  rawPayloads: [{ id: "legacy-raw", receivedAt: "2020-01-02T12:00:00Z", payloadJson: { synthetic: true } }],
  labMarkerMap: [{ id: "legacy-map", labId: "synthetic-lab", labCode: "MARKER", markerKey: "synthetic" }],
  consents: [{ id: "legacy-consent", clientId: "legacy-athlete", partnerId: "legacy-partner", revokedAt: "2020-02-01T00:00:00Z" }],
});

test("CORE-04 actual disposable PostgreSQL proof", { timeout: 180000 }, async (suite) => {
  const database = await startPostgres();
  suite.after(() => database.dispose());
  suite.diagnostic(database.version);
  let admin = database.pool("core04_migrator");
  let runtime = database.pool();
  let repository = createRepository({ pool: runtime, ...syntheticAuthority });
  const read = (collection, id, patch = {}) => repository.withTransaction(context(patch), (tx) => tx.read(collection, id));

  await suite.test("SQL migrations are exclusive, repeatable and checksum/version checked", async () => {
    const results = await Promise.all([migrate(admin), migrate(admin)]);
    assert.ok(results.every((result) => result.applied === 0 && result.version === 5));
    const migrations = await loadMigrations();
    migrations[0] = { ...migrations[0], sql: `${migrations[0].sql}\nSELECT 1;` };
    await assert.rejects(migrate(admin, migrations), { code: "INVALID_MIGRATION_MANIFEST" });
    await admin.query("UPDATE imulab_private.schema_migrations SET checksum = 'corrupt' WHERE version = 2");
    await assert.rejects(migrate(admin), { code: "MIGRATION_HISTORY_MISMATCH" });
    await admin.query("UPDATE imulab_private.schema_migrations SET checksum = $1 WHERE version = 2", [(await loadMigrations())[1].checksum]);
    await assert.rejects(grantRuntime(admin, "core04_migrator"), { code: "UNSAFE_RUNTIME_ROLE" });
    await assert.rejects(createRepository({ pool: admin, ...syntheticAuthority }).withTransaction(context(), () => null), { code: "UNSAFE_RUNTIME_ROLE" });
  });

  await suite.test("explicit synthetic import preserves every collection, ID, date, revision and embedded history", async () => {
    const source = snapshot();
    const importContext = context();
    const receipt = await importSyntheticSnapshot(repository, importContext, JSON.stringify(source), { syntheticOnly: true, caseId: "core04-import" });
    assert.equal(receipt.counts.users, 2);
    for (const collection of Object.keys(collections)) {
      for (const record of source[collection]) assert.deepEqual((await read(collection, record.id)).data, record);
    }
    assert.deepEqual(await importSyntheticSnapshot(repository, importContext, JSON.stringify(source), { syntheticOnly: true, caseId: "core04-import" }), receipt);
    const updated = { ...source.samples[0], sourceRevision: "corrected:3" };
    await repository.withTransaction(context({ records: [{ collection: "samples", id: updated.id }] }), (tx) => tx.update("samples", updated, 3));
    const history = await repository.withTransaction(context(), (tx) => tx.history("samples", updated.id));
    assert.deepEqual(history.map((entry) => entry.revision), [3, 4]);
    assert.deepEqual(history[0].data, source.samples[0]);
  });

  await suite.test("failed expansion rolls back SQL and ledger together; previous schema remains usable", async () => {
    await admin.query("CREATE DATABASE core04_upgrade");
    const upgrade = database.pool("core04_migrator", 1, "core04_upgrade");
    const migrations = await loadMigrations();
    await migrate(upgrade, migrations.slice(0, 1));
    const invalidSql = `${migrations[1].sql}\nSELECT deliberately_missing_synthetic_function();`;
    await assert.rejects(migrate(upgrade, [migrations[0], {
      ...migrations[1], sql: invalidSql, checksum: createHash("sha256").update(invalidSql).digest("hex"),
    }]), { code: "STORAGE_UNAVAILABLE" });
    assert.equal((await upgrade.query("SELECT max(version) AS version FROM imulab_private.schema_migrations")).rows[0].version, 1);
    assert.equal((await upgrade.query("SELECT to_regclass('imulab_private.users') AS relation")).rows[0].relation, null);
    assert.deepEqual(await migrate(upgrade), { version: 5, applied: 4 });
  });

  await suite.test("SQL constraints reject malformed or credential-bearing data even without JS validation", async () => {
    for (const value of [{}, { id: "wrong" }, { id: "invalid-sql", nested: [{ refreshToken: "synthetic" }] }]) {
      await assert.rejects(admin.query("INSERT INTO imulab_private.users(environment, id, data) VALUES ('synthetic', 'invalid-sql', $1)", [JSON.stringify(value)]), { code: "23514" });
    }
    await assert.rejects(admin.query("UPDATE imulab_private.users SET revision = 3 WHERE id = 'legacy-athlete'"), { code: "23514" });
    await assert.rejects(admin.query("UPDATE imulab_private.record_history SET revision = revision + 1 WHERE id = 'legacy-athlete'"), { code: "23514" });
    await assert.rejects(repository.withTransaction(context(), (tx) => tx.insert("samples", {
      id: "wrong-parent", clientId: "legacy-partner", patientId: "legacy-patient", labId: "synthetic-lab", externalSampleId: "wrong-parent",
    })), { code: "REFERENCE_CONFLICT" });
  });

  await suite.test("malformed/credential/incomplete imports fail loudly before any writes", async () => {
    const confirmation = { syntheticOnly: true, caseId: "core04-invalid" };
    assert.throws(() => parseSyntheticSnapshot("{", confirmation), { code: "CORRUPT_IMPORT" });
    assert.throws(() => parseSyntheticSnapshot("{}", confirmation), { code: "INVALID_IMPORT" });
    const source = snapshot();
    source.users[0].passwordHash = "synthetic-never-import";
    assert.throws(() => parseSyntheticSnapshot(JSON.stringify(source), confirmation), { code: "CREDENTIAL_IMPORT_FORBIDDEN" });
    await assert.rejects(importSyntheticSnapshot(repository, context({ environment: "production" }), JSON.stringify(snapshot()), confirmation), { code: "SYNTHETIC_IMPORT_ONLY" });
    assert.throws(() => parseSyntheticSnapshot(JSON.stringify(snapshot()), {}), { code: "SYNTHETIC_IMPORT_ONLY" });
    const invalid = Object.fromEntries(Object.keys(collections).map((key) => [key, []]));
    invalid.users = [{ id: "rollback-import" }];
    invalid.markerResults = [{ id: "orphan-marker", sampleId: "missing" }];
    await assert.rejects(importSyntheticSnapshot(repository, context(), JSON.stringify(invalid), confirmation), { code: "REFERENCE_CONFLICT" });
    assert.equal(await read("users", "rollback-import"), null);
  });

  await suite.test("business/history/audit/idempotency/outbox all roll back together", async () => {
    const attempt = context();
    await assert.rejects(repository.withTransaction(attempt, async (tx) => {
      await tx.insert("users", { id: "rolled-back" });
      await tx.enqueue({ id: "rolled-back-outbox", intent: { kind: "synthetic" } });
      throw new Error("deliberate-synthetic-failure");
    }), { code: "STORAGE_UNAVAILABLE" });
    for (const [table, column, id] of [["users", "id", "rolled-back"], ["record_history", "id", "rolled-back"],
      ["outbox", "id", "rolled-back-outbox"], ["operations", "id", attempt.operationId], ["audit", "operation_id", attempt.operationId]]) {
      assert.equal((await admin.query(`SELECT count(*)::integer AS count FROM imulab_private.${table} WHERE ${column} = $1`, [id])).rows[0].count, 0);
    }
  });

  await suite.test("same-revision concurrent writers produce one commit and one stale conflict", async () => {
    await repository.withTransaction(context(), (tx) => tx.insert("users", { id: "contended", count: 0 }));
    const update = (principal) => repository.withTransaction(context({ principalId: principal, fenceIds: [principal], records: [{ collection: "users", id: "contended" }] }),
      (tx) => tx.update("users", { id: "contended", count: 1 }, 1));
    const results = await Promise.allSettled([update("principal-a"), update("principal-b")]);
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    assert.equal(results.find((result) => result.status === "rejected").reason.code, "STALE_REVISION");
    assert.equal((await read("users", "contended")).revision, 2);
  });

  await suite.test("real serialization failure retries the complete transaction with fresh context", async () => {
    await repository.withTransaction(context(), (tx) => tx.insert("users", { id: "serialization", count: 0 }));
    let arrived = 0;
    let release;
    const barrier = new Promise((resolve) => { release = resolve; });
    let refreshes = 0;
    let executions = 0;
    const competing = createRepository({ pool: runtime, ...syntheticAuthority,
      refreshContext: async (input) => { refreshes += 1; return input; },
      authorize: async (client, actor, { action }) => {
        if (action === "begin" && arrived < 2) {
          await client.query("SELECT revision FROM imulab_private.users WHERE id = 'serialization'");
          arrived += 1;
          if (arrived === 2) release();
          await barrier;
        }
        return true;
      },
    });
    const increment = (principal) => competing.withTransaction(context({ principalId: principal, fenceIds: [principal], records: [{ collection: "users", id: "serialization" }] }), async (tx) => {
      executions += 1;
      const current = await tx.read("users", "serialization");
      return tx.update("users", { ...current.data, count: current.data.count + 1 }, current.revision);
    });
    await Promise.all([increment("principal-a"), increment("principal-b")]);
    assert.equal(refreshes, 3);
    assert.equal(executions, 2);
    assert.equal((await read("users", "serialization")).data.count, 2);
  });

  await suite.test("SQLSTATE retry cap is three; uniqueness and stale revisions are not retried", async () => {
    let attempts = 0;
    const failing = createRepository({ pool: runtime, ...syntheticAuthority,
      refreshContext: async (input) => { attempts += 1; return input; },
      authorize: async (client) => { await client.query("DO $$ BEGIN RAISE EXCEPTION 'synthetic' USING ERRCODE = '40001'; END $$"); return true; },
    });
    await assert.rejects(failing.withTransaction(context(), () => null), { code: "TRANSACTION_CONFLICT" });
    assert.equal(attempts, 3);
    attempts = 0;
    const counted = createRepository({ pool: runtime, ...syntheticAuthority, refreshContext: async (input) => { attempts += 1; return input; } });
    await assert.rejects(counted.withTransaction(context(), (tx) => tx.insert("users", { id: "legacy-athlete" })), { code: "UNIQUE_CONFLICT" });
    assert.equal(attempts, 1);
    await assert.rejects(repository.withTransaction(context(), (tx) => tx.insert("samples", { ...snapshot().samples[0], id: "duplicate-accession" })), { code: "UNIQUE_CONFLICT" });
    await assert.rejects(repository.withTransaction(context(), (tx) => tx.insert("users", { id: "revision-zero", revision: 0 })), { code: "INVALID_REVISION" });
  });

  await suite.test("actual PostgreSQL deadlock rolls back before a fresh retry", async () => {
    await repository.withTransaction(context(), async (tx) => {
      await tx.insert("users", { id: "deadlock-a" });
      await tx.insert("users", { id: "deadlock-b" });
      return null;
    });
    let arrivals = 0;
    let refreshes = 0;
    let release;
    const barrier = new Promise((resolve) => { release = resolve; });
    const competing = createRepository({ pool: runtime,
      refreshContext: async (input, { attempt }) => { refreshes += 1; return { ...input, attempt }; },
      authorize: async (client, actor, { action }) => {
        if (action === "begin" && actor.attempt === 1) {
          const ids = actor.principalId === "principal-a" ? ["deadlock-a", "deadlock-b"] : ["deadlock-b", "deadlock-a"];
          await client.query("SELECT id FROM imulab_private.users WHERE environment = 'synthetic' AND id = $1 FOR UPDATE", [ids[0]]);
          arrivals += 1;
          if (arrivals === 2) release();
          await barrier;
          await client.query("SELECT id FROM imulab_private.users WHERE environment = 'synthetic' AND id = $1 FOR UPDATE", [ids[1]]);
        }
        return true;
      },
    });
    await Promise.all(["principal-a", "principal-b"].map((principal) => competing.withTransaction(
      context({ principalId: principal, fenceIds: [principal] }), async () => null)));
    assert.equal(refreshes, 3);
  });

  await suite.test("idempotency is exact, fingerprinted, current-authorized and scoped by environment/actor/operation", async () => {
    const request = context();
    let count = 0;
    const work = async () => ({ count: ++count });
    assert.deepEqual(await repository.withTransaction(request, work), { count: 1 });
    assert.deepEqual(await repository.withTransaction(request, work), { count: 1 });
    assert.equal(count, 1);
    await assert.rejects(repository.withTransaction({ ...request, fingerprint: fingerprint({ different: true }) }, work), { code: "IDEMPOTENCY_CONFLICT" });
    const denying = createRepository({ pool: runtime, ...syntheticAuthority, authorize: async () => false });
    await assert.rejects(denying.withTransaction(request, work), { code: "ACCESS_DENIED" });
    for (const patch of [{ actorKind: "service" }, { environment: "other" }, { operation: "other" }, { principalId: "principal-b", fenceIds: ["principal-b"] }]) {
      await repository.withTransaction({ ...request, ...patch, operationId: randomUUID() }, work);
    }
    assert.equal(count, 5);
    const concurrentRequest = context();
    let executions = 0;
    const concurrentWork = async () => ({ executions: ++executions });
    const results = await Promise.all([
      repository.withTransaction(concurrentRequest, concurrentWork),
      repository.withTransaction(concurrentRequest, concurrentWork),
    ]);
    assert.deepEqual(results, [{ executions: 1 }, { executions: 1 }]);
    assert.equal(executions, 1);
  });

  await suite.test("subject mappings, provider events and allocation/reservation keys are unique", async () => {
    const mapping = { issuer: "https://synthetic.invalid", externalSubject: "external-a", subjectId: "legacy-athlete" };
    await assert.rejects(repository.withTransaction(context(), async (tx) => { await tx.bindSubject(mapping); return null; }), { code: "ACCESS_DENIED" });
    await admin.query("INSERT INTO imulab_private.subject_mappings VALUES ('synthetic',$1,$2,$3)", [mapping.issuer, mapping.externalSubject, mapping.subjectId]);
    await assert.rejects(admin.query("INSERT INTO imulab_private.subject_mappings VALUES ('synthetic',$1,$2,'legacy-partner')",
      [mapping.issuer, mapping.externalSubject]), { code: "23505" });
    const event = { integrationId: "synthetic-integration", labId: "synthetic-lab", operation: "lab-result", externalEventId: "event-a", requestFingerprint: fingerprint({ value: 1 }) };
    assert.deepEqual(await repository.withTransaction(context(), (tx) => tx.acceptEvent(event)), { duplicate: false });
    assert.deepEqual(await repository.withTransaction(context(), (tx) => tx.acceptEvent(event)), { duplicate: true });
    await assert.rejects(repository.withTransaction(context(), (tx) => tx.acceptEvent({ ...event, requestFingerprint: fingerprint({ value: 2 }) })), { code: "EVENT_CONFLICT" });
    const allocation = {
      id: "allocation-a", issuanceKey: "issuance-a", beneficiaryId: "legacy-athlete", benefit: "synthetic-benefit", quantity: 1,
      sourceReference: "synthetic-source-a", validFrom: new Date(Date.now() - 60000).toISOString(), validUntil: new Date(Date.now() + 3600000).toISOString(),
    };
    await repository.withTransaction(context(), async (tx) => { await tx.allocate(allocation); return null; });
    await assert.rejects(repository.withTransaction(context(), async (tx) => { await tx.allocate({ ...allocation, id: "allocation-b" }); return null; }), { code: "UNIQUE_CONFLICT" });
    const group = {
      reservationId: "reservation-unique", targetOperationId: "target-unique", clientId: allocation.beneficiaryId,
      benefitCode: allocation.benefit, requiredQuantity: 1, expiresAt: new Date(Date.now() + 60000).toISOString(),
      legs: [{ legId: "leg-unique", entitlementId: allocation.id, sourceReference: allocation.sourceReference, quantity: 1 }],
    };
    const reserve = (principal) => repository.withTransaction(context({ principalId: principal, fenceIds: [principal], allocationIds: [allocation.id], reservationTargetIds: [principal] }), async (tx) => {
      await tx.reserve({ ...group, reservationId: randomUUID(), targetOperationId: principal, legs: [{ ...group.legs[0], legId: randomUUID() }] });
      return null;
    });
    const results = await Promise.allSettled([reserve("principal-a"), reserve("principal-b")]);
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    assert.equal(results.find((result) => result.status === "rejected").reason.code, "CAPACITY_CONFLICT");
    await repository.withTransaction(context(), async (tx) => { await tx.allocate({ ...allocation, id: "allocation-two", issuanceKey: "issuance-two", quantity: 3 }); return null; });
    const reservation = { ...group, legs: [{ ...group.legs[0], entitlementId: "allocation-two" }] };
    const reservationContext = () => context({ allocationIds: ["allocation-two"], reservationTargetIds: [group.targetOperationId] });
    const existing = await repository.withTransaction(reservationContext(), (tx) => tx.reserve(reservation));
    assert.deepEqual(await repository.withTransaction(reservationContext(), (tx) => tx.reserve({ ...reservation, reservationId: "reservation-duplicate" })), existing);
    await assert.rejects(repository.withTransaction(reservationContext(), (tx) => tx.reserve({ ...reservation, benefitCode: "changed-benefit" })), { code: "IDEMPOTENCY_CONFLICT", reason: "TARGET_RESERVATION_CONFLICT" });
    await assert.rejects(repository.withTransaction(context(), async (tx) => { await tx.allocate({ ...allocation, id: "allocation-invalid", issuanceKey: "issuance-invalid", quantity: 0 }); return null; }), { code: "INVALID_RESERVATION" });
  });

  await suite.test("transaction-local context cannot leak through single-client pool reuse; anonymous access denies", async () => {
    const single = database.pool("core04_runtime", 1);
    const isolated = createRepository({ pool: single, ...syntheticAuthority });
    await isolated.withTransaction(context(), (tx) => tx.read("users", "legacy-athlete"));
    assert.equal((await single.query("SELECT count(*)::integer AS count FROM imulab_private.users")).rows[0].count, 0);
    const settings = (await single.query("SELECT current_setting('imulab.principal_id', true) AS principal, current_setting('imulab.environment', true) AS environment")).rows[0];
    assert.ok(!settings.principal && !settings.environment);
    assert.equal(await isolated.withTransaction(context({ environment: "other" }), (tx) => tx.read("users", "legacy-athlete")), null);
    await assert.rejects(single.query("DELETE FROM imulab_private.audit"), { code: "42501" });
    await assert.rejects(single.query("UPDATE imulab_private.record_history SET revision = revision + 1"), { code: "42501" });
    await assert.rejects(database.pool("core04_anon").query("SELECT * FROM imulab_private.users"), { code: "42501" });
    let closed;
    await isolated.withTransaction(context(), async (tx) => { closed = tx; return null; });
    await assert.rejects(closed.insert("users", { id: "late-write" }), { code: "TRANSACTION_CLOSED" });
    assert.equal(await read("users", "late-write"), null);
    await assert.rejects(single.query("INSERT INTO imulab_private.users(environment, id, data) VALUES ('synthetic', 'no-context', '{\"id\":\"no-context\"}')"), { code: "42501" });
  });

  await suite.test("revocation fences deny admission and publication without retroactively undoing admitted work", async () => {
    const request = context();
    await repository.withTransaction(request, async (tx) => { await tx.enqueue({ id: "revocation-effect", intent: { kind: "synthetic" } }); return null; });
    const lease = await repository.withTransaction(context(), (tx) => tx.claim({ id: "revocation-effect", workerId: "worker-a" }));
    const worker = { id: "revocation-effect", workerId: "worker-a", fence: lease.fence };
    await admin.query("UPDATE imulab_private.fences SET enabled = false, revision = revision + 1 WHERE environment = 'synthetic' AND id = 'principal-a'");
    await assert.rejects(repository.withTransaction(context(), async (tx) => { await tx.admit(worker); return null; }), { code: "ACCESS_DENIED" });
    await admin.query("UPDATE imulab_private.fences SET enabled = true, revision = revision + 1 WHERE environment = 'synthetic' AND id = 'principal-a'");
    await repository.withTransaction(context(), async (tx) => { await tx.admit(worker); return null; });
    await admin.query("UPDATE imulab_private.fences SET enabled = false, revision = revision + 1 WHERE environment = 'synthetic' AND id = 'principal-a'");
    try {
      assert.equal((await admin.query("SELECT state FROM imulab_private.outbox WHERE id = 'revocation-effect'")).rows[0].state, "dispatch_started");
      await assert.rejects(repository.withTransaction(context(), async (tx) => { await tx.complete(worker); return null; }), { code: "ACCESS_DENIED" });
      await assert.rejects(repository.withTransaction(request, async () => null), { code: "ACCESS_DENIED" });
    } finally {
      await admin.query("UPDATE imulab_private.fences SET enabled = true, revision = revision + 1 WHERE environment = 'synthetic' AND id = 'principal-a'");
    }
  });

  await suite.test("dependency failure and missing SQL relations fail closed without fallback/reset", async () => {
    const unavailable = createRepository({ ...syntheticAuthority, pool: { connect: async () => { throw new Error("synthetic unavailable"); } } });
    await assert.rejects(unavailable.withTransaction(context(), async () => null), { code: "STORAGE_UNAVAILABLE" });
    await admin.query("CREATE DATABASE core04_corrupt");
    const corruptAdmin = database.pool("core04_migrator", 1, "core04_corrupt");
    await migrate(corruptAdmin);
    await grantRuntime(corruptAdmin, "core04_runtime");
    await corruptAdmin.query("INSERT INTO imulab_private.fences(environment, id) VALUES ('synthetic', 'principal-a')");
    await corruptAdmin.query("DROP TABLE imulab_private.users CASCADE");
    const corruptRepository = createRepository({ pool: database.pool("core04_runtime", 1, "core04_corrupt"), ...syntheticAuthority });
    await assert.rejects(corruptRepository.withTransaction(context(), (tx) => tx.read("users", "synthetic")), { code: "STORAGE_UNAVAILABLE" });
    assert.equal((await corruptAdmin.query("SELECT to_regclass('imulab_private.users') AS relation")).rows[0].relation, null);
  });

  await suite.test("outbox leases fence stale workers and uncertain admission never blindly resends", async () => {
    await repository.withTransaction(context(), async (tx) => { await tx.enqueue({ id: "effect-a", intent: { kind: "synthetic-no-network" } }); return null; });
    const lease = await repository.withTransaction(context(), (tx) => tx.claim({ id: "effect-a", workerId: "worker-a" }));
    await repository.withTransaction(context(), async (tx) => { await tx.admit({ id: "effect-a", workerId: "worker-a", fence: lease.fence }); return null; });
    await admin.query("UPDATE imulab_private.outbox SET lease_until = clock_timestamp() - interval '1 second' WHERE id = 'effect-a'");
    const uncertain = await repository.withTransaction(context(), (tx) => tx.claim({ id: "effect-a", workerId: "worker-b" }));
    assert.equal(uncertain.state, "reconciliation_required");
    assert.ok(uncertain.fence > lease.fence);
    await assert.rejects(repository.withTransaction(context(), async (tx) => { await tx.complete({ id: "effect-a", workerId: "worker-a", fence: lease.fence }); return null; }), { code: "STALE_WORKER" });
    assert.equal(await repository.withTransaction(context(), (tx) => tx.claim({ id: "effect-a", workerId: "worker-c" })), null);
  });

  await suite.test("lost COMMIT acknowledgement is not retried; reconnect reconciles the durable receipt", async () => {
    let dropped = false;
    let executions = 0;
    const faultPool = {
      async connect() {
        const real = await runtime.connect();
        return {
          async query(sql, values) {
            const result = await real.query(sql, values);
            if (sql === "COMMIT" && !dropped) { dropped = true; throw new Error("synthetic lost acknowledgement"); }
            return result;
          },
          release: (broken) => real.release(broken),
        };
      },
    };
    const faulty = createRepository({ pool: faultPool, ...syntheticAuthority });
    const request = context();
    await assert.rejects(faulty.withTransaction(request, async (tx) => {
      executions += 1;
      await tx.insert("users", { id: "uncertain-commit" });
      return { operationId: request.operationId };
    }), { code: "COMMIT_OUTCOME_UNKNOWN" });
    assert.equal(executions, 1);
    assert.deepEqual(await repository.reconcile(request), { state: "committed", result: { operationId: request.operationId } });
    assert.equal((await read("users", "uncertain-commit")).revision, 1);
    assert.deepEqual(await repository.reconcile(context()), { state: "not_found" });
  });

  await suite.test("disconnect before COMMIT rolls back without retry; a deferred constraint is a known rejection", async () => {
    let executions = 0;
    const faulty = createRepository({ ...syntheticAuthority, pool: {
      async connect() {
        const real = await runtime.connect();
        return {
          query: (sql, values) => sql === "COMMIT" ? Promise.reject(new Error("synthetic disconnect before send")) : real.query(sql, values),
          release: (broken) => real.release(broken),
        };
      },
    } });
    const request = context();
    await assert.rejects(faulty.withTransaction(request, async (tx) => {
      executions += 1;
      await tx.insert("users", { id: "uncommitted-loss" });
      return null;
    }), { code: "COMMIT_OUTCOME_UNKNOWN" });
    assert.equal(executions, 1);
    assert.deepEqual(await repository.reconcile(request), { state: "not_found" });
    assert.equal(await read("users", "uncommitted-loss"), null);
    const constraint = createRepository({ pool: runtime, ...syntheticAuthority, authorize: async (client, actor, { action }) => {
      if (action === "commit") await client.query("INSERT INTO imulab_private.outbox(environment, id, operation_id, intent) VALUES ('synthetic', 'orphan-effect', 'missing-operation', '{}')");
      return true;
    } });
    await assert.rejects(constraint.withTransaction(context(), async () => null), { code: "REFERENCE_CONFLICT" });
    assert.equal((await admin.query("SELECT count(*)::integer AS count FROM imulab_private.outbox WHERE id = 'orphan-effect'")).rows[0].count, 0);
  });

  await suite.test("actual immediate-stop/restart retains committed records/history/receipts and supports prior reader", async () => {
    const before = (await admin.query("SELECT count(*)::integer AS count FROM imulab_private.audit")).rows[0].count;
    await database.restart();
    admin = database.pool("core04_migrator");
    runtime = database.pool();
    repository = createRepository({ pool: runtime, ...syntheticAuthority });
    assert.equal((await admin.query("SELECT count(*)::integer AS count FROM imulab_private.audit")).rows[0].count, before);
    assert.equal((await read("users", "uncertain-commit")).revision, 1);
    assert.equal((await read("samples", "legacy-sample")).revision, 4);
    assert.deepEqual(await migrate(admin), { version: 5, applied: 0 });
    const oldReader = await admin.query("SELECT data ->> 'id' AS id, data ->> 'collectedAt' AS collected FROM imulab_private.samples WHERE id = 'legacy-sample'");
    assert.deepEqual(oldReader.rows[0], { id: "legacy-sample", collected: "2020-01-02" });
  });

  await suite.test("offline physical restore retains SQL IDs/history/ledger; old JSON reader needs an explicit snapshot boundary", async () => {
    const before = await repository.withTransaction(context(), (tx) => tx.history("samples", "legacy-sample"));
    await database.backup();
    admin = database.pool("core04_migrator");
    runtime = database.pool();
    repository = createRepository({ pool: runtime, ...syntheticAuthority });
    await repository.withTransaction(context(), (tx) => tx.insert("users", { id: "after-backup" }));
    await database.restore();
    admin = database.pool("core04_migrator");
    runtime = database.pool();
    repository = createRepository({ pool: runtime, ...syntheticAuthority });
    assert.equal(await read("users", "after-backup"), null);
    assert.deepEqual(await repository.withTransaction(context(), (tx) => tx.history("samples", "legacy-sample")), before);
    assert.deepEqual(await migrate(admin), { version: 5, applied: 0 });
    const restored = {};
    for (const [collection, table] of Object.entries(collections)) {
      restored[collection] = (await admin.query(`SELECT data FROM imulab_private.${table} ORDER BY id`)).rows.map((row) => row.data);
    }
    const jsonPath = path.join(database.directory, "synthetic-rollback.json");
    writeFileSync(jsonPath, JSON.stringify(restored), { mode: 0o600 });
    const moduleUrl = new URL("../../../src/lab/db.mjs", import.meta.url).href;
    const output = execFileSync(process.execPath, ["--input-type=module", "-e", `
      const { getStore } = await import(${JSON.stringify(moduleUrl)});
      const sample = getStore().samples.find(record => record.id === 'legacy-sample');
      process.stdout.write(JSON.stringify({ id: sample.id, revision: sample.revision, collectedAt: sample.collectedAt }));
    `], { encoding: "utf8", env: { IMULAB_LAB_DB_PATH: jsonPath }, timeout: 10000 });
    assert.deepEqual(JSON.parse(output), { id: "legacy-sample", revision: 4, collectedAt: "2020-01-02" });
  });

  await suite.test("production pool requires explicit verified TLS and no URL override", () => {
    const valid = { connectionString: "postgres://runtime:synthetic@project.invalid/database", ca: "synthetic-CA", mode: "session", onError() {} };
    assert.equal(poolConfiguration(valid).max, 5);
    assert.equal(poolConfiguration(valid).ssl.rejectUnauthorized, true);
    assert.equal(poolConfiguration({ ...valid, mode: "direct" }).max, 1);
    for (const patch of [{ ca: "" }, { mode: "transaction" }, { connectionString: `${valid.connectionString}?sslmode=disable` }, { connectionString: "" }]) {
      assert.throws(() => poolConfiguration({ ...valid, ...patch }), { code: "INVALID_DATABASE_CONFIGURATION" });
    }
  });
});

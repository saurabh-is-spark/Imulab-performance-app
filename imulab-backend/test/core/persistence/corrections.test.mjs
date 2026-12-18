import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createRepository, fingerprint } from "../../../src/persistence/repository.mjs";
import { startPostgres } from "./postgres.mjs";

const context = (patch = {}) => ({
  environment: "synthetic", actorKind: "service", principalId: "principal-a", operation: "core04-correction",
  key: randomUUID(), operationId: randomUUID(), fingerprint: fingerprint({ synthetic: true }),
  fenceIds: ["principal-a"], ...patch,
});
const allocation = (patch = {}) => {
  const id = randomUUID();
  return {
    id, issuanceKey: `issuance-${id}`, sourceReference: `source-${id}`, beneficiaryId: "synthetic-client", benefit: "synthetic-benefit",
    quantity: 1, validFrom: new Date(Date.now() - 60000).toISOString(), validUntil: new Date(Date.now() + 3600000).toISOString(), ...patch,
  };
};
const group = (allocations, patch = {}) => ({
  reservationId: randomUUID(), targetOperationId: randomUUID(), clientId: allocations[0].beneficiaryId,
  benefitCode: allocations[0].benefit, requiredQuantity: allocations.length, expiresAt: new Date(Date.now() + 60000).toISOString(),
  legs: allocations.map((entry) => ({ legId: randomUUID(), entitlementId: entry.id, sourceReference: entry.sourceReference, quantity: 1 })), ...patch,
});
const groupContext = (reservation, patch = {}) => context({
  allocationIds: reservation.legs.map((leg) => leg.entitlementId), reservationTargetIds: [reservation.targetOperationId], ...patch,
});

test("CORE-04 TL blocking corrections on real PostgreSQL", { timeout: 180000 }, async (suite) => {
  const database = await startPostgres();
  suite.after(() => database.dispose());
  const admin = database.pool("core04_migrator");
  const repository = createRepository({ pool: database.pool(), refreshContext: async (input) => input, authorize: async () => true });
  const allocate = async (entries) => repository.withTransaction(context(), async (tx) => {
    for (const entry of entries) await tx.allocate(entry);
    return null;
  });
  const reserve = (reservation, patch = {}) => repository.withTransaction(groupContext(reservation, patch), (tx) => tx.reserve(reservation));
  const counts = async () => (await admin.query(`SELECT
    (SELECT count(*)::integer FROM imulab_private.reservation_targets) AS targets,
    (SELECT count(*)::integer FROM imulab_private.reservation_groups) AS groups,
    (SELECT count(*)::integer FROM imulab_private.reservation_legs) AS legs,
    (SELECT coalesce(sum(revision), 0)::integer FROM imulab_private.allocations) AS revisions,
    (SELECT count(*)::integer FROM imulab_private.audit) AS audit,
    (SELECT count(*)::integer FROM imulab_private.operations) AS operations,
    (SELECT count(*)::integer FROM imulab_private.outbox) AS outbox`)).rows[0];

  await suite.test("SQL validates JSON string ID and numeric positive integral matching revision without coercion", async () => {
    await admin.query("INSERT INTO imulab_private.users(environment, id, data) VALUES ('synthetic', 'no-revision', '{\"id\":\"no-revision\"}')");
    assert.equal((await admin.query("SELECT revision FROM imulab_private.users WHERE id = 'no-revision'")).rows[0].revision, 1);
    await admin.query("INSERT INTO imulab_private.users(environment, id, revision, data) VALUES ('synthetic', 'numeric-revision', 2, '{\"id\":\"numeric-revision\",\"revision\":2}')");
    for (const revision of [null, "1", false, true, [], {}, 0, -1, 1.5, 2]) {
      const id = randomUUID();
      await assert.rejects(admin.query("INSERT INTO imulab_private.users(environment, id, data) VALUES ('synthetic', $1, $2)", [id, JSON.stringify({ id, revision })]), { code: "23514" });
    }
    for (const id of [123, true, null, [], {}, "", " \t\n"]) {
      await assert.rejects(admin.query("INSERT INTO imulab_private.users(environment, id, data) VALUES ('synthetic', $1, $2)", [String(id), JSON.stringify({ id })]), { code: "23514" });
    }
    await assert.rejects(admin.query("UPDATE imulab_private.users SET revision = 2, data = '{\"id\":\"no-revision\",\"revision\":null}' WHERE id = 'no-revision'"), { code: "23514" });
    assert.equal((await admin.query("SELECT revision FROM imulab_private.users WHERE id = 'no-revision'")).rows[0].revision, 1);
    assert.deepEqual((await admin.query(`SELECT
      (SELECT count(*)::integer FROM imulab_private.users) AS users,
      (SELECT count(*)::integer FROM imulab_private.record_history) AS history,
      (SELECT count(*)::integer FROM imulab_private.audit) AS audit,
      (SELECT count(*)::integer FROM imulab_private.operations) AS operations`)).rows[0],
    { users: 2, history: 2, audit: 0, operations: 0 });
  });

  await suite.test("five-field identities isolate events; collision receipts survive business rollback without clinical mutation", async () => {
    const event = { integrationId: "integration-a", labId: "lab-a", operation: "lab-result", externalEventId: "same-event", requestFingerprint: fingerprint({ synthetic: 1 }) };
    const accept = (entry, patch = {}) => repository.withTransaction(context(patch), (tx) => tx.acceptEvent(entry));
    assert.deepEqual(await accept(event), { duplicate: false });
    assert.deepEqual(await accept(event), { duplicate: true });
    for (const patch of [{ integrationId: "integration-b" }, { labId: "lab-b" }, { operation: "lab-order" }, { externalEventId: "other-event" }]) {
      assert.deepEqual(await accept({ ...event, ...patch }), { duplicate: false });
    }
    assert.deepEqual(await accept(event, { environment: "other" }), { duplicate: false });
    assert.equal((await admin.query("SELECT count(*)::integer AS total FROM imulab_private.inbox")).rows[0].total, 6);
    const before = await counts();
    await assert.rejects(accept({ ...event, requestFingerprint: fingerprint({ synthetic: 2 }) }), { code: "EVENT_CONFLICT" });
    assert.deepEqual(await counts(), { ...before, audit: before.audit + 1, operations: before.operations + 1 });
    const collision = (await admin.query("SELECT * FROM imulab_private.inbox_collisions")).rows[0];
    assert.equal(collision.integration_id, event.integrationId);
    assert.equal(collision.lab_id, event.labId);
    assert.equal(collision.operation, event.operation);
    assert.equal(collision.external_event_id, event.externalEventId);
    assert.equal(collision.original_fingerprint, event.requestFingerprint);
    assert.equal(collision.incoming_fingerprint, fingerprint({ synthetic: 2 }));
    const retained = await counts();
    await assert.rejects(repository.withTransaction(context(), async (tx) => {
      await tx.insert("users", { id: "collision-clinical-rollback" });
      return tx.acceptEvent({ ...event, requestFingerprint: fingerprint({ synthetic: 2 }) });
    }), { code: "EVENT_CONFLICT" });
    assert.deepEqual(await counts(), retained);
    assert.equal((await admin.query("SELECT count(*)::integer AS total FROM imulab_private.users WHERE id = 'collision-clinical-rollback'")).rows[0].total, 0);
    assert.equal((await admin.query("SELECT count(*)::integer AS total FROM imulab_private.record_history WHERE id = 'collision-clinical-rollback'")).rows[0].total, 0);
    assert.equal((await admin.query("SELECT count(*)::integer AS total FROM imulab_private.inbox_collisions")).rows[0].total, 1);
    await assert.rejects(repository.withTransaction(context(), async (tx) => {
      await tx.insert("users", { id: "caught-collision-rollback" });
      try { await tx.acceptEvent({ ...event, requestFingerprint: fingerprint({ synthetic: 2 }) }); }
      catch { return { swallowed: true }; }
      return null;
    }), { code: "EVENT_CONFLICT" });
    assert.equal((await admin.query("SELECT count(*)::integer AS total FROM imulab_private.users WHERE id = 'caught-collision-rollback'")).rows[0].total, 0);
    let freshChecks = 0;
    const revoked = createRepository({ pool: database.pool(),
      refreshContext: async (input) => { freshChecks += 1; return input; },
      authorize: async (client, actor, { action }) => action !== "retain_event_collision",
    });
    await assert.rejects(revoked.withTransaction(context(), (tx) => tx.acceptEvent({ ...event, requestFingerprint: fingerprint({ synthetic: 3 }) })), { code: "ACCESS_DENIED" });
    assert.equal(freshChecks, 2);
    assert.equal((await admin.query("SELECT count(*)::integer AS total FROM imulab_private.inbox_collisions")).rows[0].total, 1);
    for (const key of ["integrationId", "labId", "operation", "externalEventId"]) {
      const invalid = { ...event };
      delete invalid[key];
      await assert.rejects(accept(invalid), { code: "INVALID_INPUT" });
    }
  });

  await suite.test("two allocation legs form one complete durable ReservationGroup and identical new-key intent reuses it", async () => {
    const allocations = [allocation(), allocation()];
    await allocate(allocations);
    const reservation = group(allocations);
    const saved = await reserve(reservation);
    assert.deepEqual(saved, {
      ...reservation, environment: "synthetic", status: "reserved", resolution: "clear", revision: 1,
      legs: [...reservation.legs].sort((left, right) => left.legId.localeCompare(right.legId, "en")),
    });
    const before = await counts();
    assert.deepEqual(await reserve({ ...reservation, reservationId: randomUUID(), legs: reservation.legs.map((leg) => ({ ...leg, legId: randomUUID() })) }), saved);
    const after = await counts();
    assert.equal(after.groups, before.groups);
    assert.equal(after.legs, before.legs);
    assert.equal(after.revisions, before.revisions);
    for (const patch of [{ clientId: "changed-client" }, { benefitCode: "changed-benefit" },
      { requiredQuantity: 3, legs: [{ ...reservation.legs[0], quantity: 2 }, reservation.legs[1]] }]) {
      await assert.rejects(reserve({ ...reservation, ...patch }), { code: "IDEMPOTENCY_CONFLICT", reason: "TARGET_RESERVATION_CONFLICT" });
    }
  });

  await suite.test("invalid sum, duplicate legs, identity/source mismatch and missing locks change no state", async () => {
    const allocations = [allocation(), allocation()];
    await allocate(allocations);
    const reservation = group(allocations);
    for (const patch of [
      { requiredQuantity: 1 }, { legs: [] },
      { legs: [reservation.legs[0], { ...reservation.legs[1], legId: reservation.legs[0].legId }] },
      { legs: [reservation.legs[0], { ...reservation.legs[0], legId: randomUUID() }] },
      { legs: [{ ...reservation.legs[0], quantity: 0 }, reservation.legs[1]] },
    ]) {
      const before = await counts();
      await assert.rejects(reserve({ ...reservation, ...patch }), { code: "INVALID_RESERVATION" });
      assert.deepEqual(await counts(), before);
    }
    for (const patch of [{ clientId: "wrong-client" }, { benefitCode: "wrong-benefit" },
      { legs: [{ ...reservation.legs[0], sourceReference: "wrong-source" }, reservation.legs[1]] },
      { legs: [{ ...reservation.legs[0], entitlementId: "missing-allocation" }, reservation.legs[1]] }]) {
      const before = await counts();
      await assert.rejects(reserve({ ...reservation, ...patch }), { code: "ALLOCATION_NOT_FOUND" });
      assert.deepEqual(await counts(), before);
    }
    await assert.rejects(reserve(reservation, { allocationIds: [allocations[0].id] }), { code: "AGGREGATE_LOCK_REQUIRED" });
    await assert.rejects(reserve(reservation, { reservationTargetIds: [] }), { code: "AGGREGATE_LOCK_REQUIRED" });
    await assert.rejects(reserve(reservation, { environment: "other" }), { code: "ALLOCATION_NOT_FOUND" });
  });

  await suite.test("direct SQL enforces group totals, capacity, distinct allocation legs, source and lifecycle metadata", async () => {
    const allocations = [allocation(), allocation()];
    await allocate(allocations);
    const base = group(allocations);
    const insertRaw = async (reservation) => {
      const client = await admin.connect();
      try {
        await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
        await client.query("INSERT INTO imulab_private.reservation_targets(environment, id) VALUES ('synthetic', $1)", [reservation.targetOperationId]);
        await client.query(`INSERT INTO imulab_private.reservation_groups
          (environment, id, target_operation_id, client_id, benefit_code, required_quantity, expires_at, status, resolution, revision)
          VALUES ('synthetic', $1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [reservation.reservationId, reservation.targetOperationId, reservation.clientId, reservation.benefitCode,
          reservation.requiredQuantity, reservation.expiresAt, reservation.status ?? "reserved", reservation.resolution ?? "clear", reservation.revision ?? 1]);
        for (const leg of reservation.legs) {
          await client.query(`INSERT INTO imulab_private.reservation_legs
            (environment, id, reservation_id, entitlement_id, client_id, benefit_code, source_reference, quantity)
            VALUES ('synthetic', $1, $2, $3, $4, $5, $6, $7)`,
          [leg.legId, reservation.reservationId, leg.entitlementId, reservation.clientId, reservation.benefitCode, leg.sourceReference, leg.quantity]);
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally { client.release(); }
    };
    for (const [patch, code] of [
      [{ legs: [base.legs[0]] }, "23514"],
      [{ requiredQuantity: 3, legs: [{ ...base.legs[0], quantity: 2 }, base.legs[1]] }, "23514"],
      [{ legs: [base.legs[0], { ...base.legs[0], legId: randomUUID() }] }, "23505"],
      [{ legs: [base.legs[0], { ...base.legs[1], legId: base.legs[0].legId }] }, "23505"],
      [{ legs: [{ ...base.legs[0], sourceReference: "wrong-source" }, base.legs[1]] }, "23503"],
      [{ clientId: "wrong-client" }, "23503"],
      [{ benefitCode: "wrong-benefit" }, "23503"],
      [{ status: "pending" }, "23514"],
      [{ status: "released", resolution: "reconciliation_required" }, "23514"],
      [{ revision: 0 }, "23514"],
      [{ expiresAt: null }, "23502"],
      [{ expiresAt: "2020-01-01T00:00:00Z" }, "23514"],
    ]) {
      const before = await counts();
      await assert.rejects(insertRaw({ ...base, ...patch }), { code });
      assert.deepEqual(await counts(), before);
    }
    await insertRaw(base);
    assert.equal((await reserve(base)).legs.length, 2);
    const runtime = database.pool();
    await assert.rejects(runtime.query("UPDATE imulab_private.reservation_groups SET status = 'released'"), { code: "42501" });
    await assert.rejects(runtime.query("UPDATE imulab_private.reservation_legs SET quantity = 100"), { code: "42501" });
  });

  await suite.test("competing multi-leg groups lock every allocation and permit one capacity winner", async () => {
    const allocations = [allocation(), allocation()];
    await allocate(allocations);
    const first = group(allocations);
    const second = group([...allocations].reverse());
    const results = await Promise.allSettled([
      reserve(first), reserve(second, { principalId: "principal-b", fenceIds: ["principal-b"] }),
    ]);
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    assert.equal(results.find((result) => result.status === "rejected").reason.code, "CAPACITY_CONFLICT");
    for (const entry of allocations) {
      assert.equal((await admin.query("SELECT revision FROM imulab_private.allocations WHERE id = $1", [entry.id])).rows[0].revision, 2);
    }
  });

  await suite.test("concurrent identical target requests with distinct keys share one group even with different leg candidates", async () => {
    const allocations = [allocation(), allocation(), allocation(), allocation()];
    await allocate(allocations);
    const first = group(allocations.slice(0, 2));
    const second = group(allocations.slice(2), { targetOperationId: first.targetOperationId });
    const results = await Promise.all([
      reserve(first), reserve(second, { principalId: "principal-b", fenceIds: ["principal-b"] }),
    ]);
    assert.deepEqual(results[0], results[1]);
    assert.equal((await admin.query("SELECT count(*)::integer AS total FROM imulab_private.reservation_groups WHERE target_operation_id = $1", [first.targetOperationId])).rows[0].total, 1);
  });

  await suite.test("failure after reserving both legs rolls back group, legs, revisions, audit, receipt and outbox", async () => {
    const allocations = [allocation(), allocation()];
    await allocate(allocations);
    const reservation = group(allocations);
    const before = await counts();
    await assert.rejects(repository.withTransaction(groupContext(reservation), async (tx) => {
      await tx.reserve(reservation);
      await tx.enqueue({ id: randomUUID(), intent: { kind: "synthetic" } });
      throw new Error("deliberate synthetic rollback");
    }), { code: "STORAGE_UNAVAILABLE" });
    assert.deepEqual(await counts(), before);
    assert.equal((await reserve(reservation)).legs.length, 2);
  });

  await suite.test("expired allocation rejects new holds; expired unresolved groups retain holds and canonical state", async () => {
    const expired = allocation({ validFrom: "2020-01-01T00:00:00Z", validUntil: "2020-01-02T00:00:00Z" });
    await allocate([expired]);
    await assert.rejects(reserve(group([expired])), { code: "CAPACITY_CONFLICT" });
    const future = allocation({ validFrom: new Date(Date.now() + 60000).toISOString() });
    await allocate([future]);
    await assert.rejects(reserve(group([future])), { code: "CAPACITY_CONFLICT" });
    const current = allocation();
    await allocate([current]);
    await assert.rejects(reserve(group([current], { expiresAt: "2020-01-01T00:00:00Z" })), { code: "INVALID_RESERVATION" });
    const reservation = group([current]);
    const saved = await reserve(reservation);
    await admin.query("UPDATE imulab_private.reservation_groups SET expires_at = '2020-01-01', resolution = 'reconciliation_required', revision = 2 WHERE id = $1", [saved.reservationId]);
    const replay = await reserve(reservation);
    assert.equal(replay.status, "reserved");
    assert.equal(replay.resolution, "reconciliation_required");
    assert.equal(replay.revision, 2);
    assert.equal(replay.expiresAt, "2020-01-01T00:00:00.000Z");
    await assert.rejects(reserve(group([current])), { code: "CAPACITY_CONFLICT" });
  });

  await suite.test("restart preserves complete reservation header, distinct legs, source references and target replay", async () => {
    const allocations = [allocation(), allocation()];
    await allocate(allocations);
    const reservation = group(allocations);
    const before = await reserve(reservation);
    await database.restart();
    const restarted = createRepository({ pool: database.pool(), refreshContext: async (input) => input, authorize: async () => true });
    const after = await restarted.withTransaction(groupContext(reservation), (tx) => tx.reserve(reservation));
    assert.deepEqual(after, before);
  });
});

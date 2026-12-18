import { createHash, randomUUID, randomInt } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { EventCollision, RepositoryError, fail, safeDatabaseError } from "./errors.mjs";
import { assertJson, findColumns, requireText, tableFor, validateRecord } from "./records.mjs";
import { reservationMethods } from "./reservations.mjs";

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  }
  return value;
}

export function fingerprint(value) {
  assertJson(value);
  return createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");
}

function validateContext(context) {
  for (const key of ["environment", "principalId", "operation", "key", "operationId"]) requireText(context?.[key]);
  if (!["human", "service"].includes(context.actorKind) || !/^[a-f0-9]{64}$/.test(context.fingerprint) ||
      !Array.isArray(context.fenceIds) || context.fenceIds.length === 0) fail("INVALID_CONTEXT");
  context.fenceIds.forEach(requireText);
  for (const lock of context.records ?? []) { tableFor(lock.collection); requireText(lock.id); }
  (context.allocationIds ?? []).forEach(requireText);
  (context.reservationTargetIds ?? []).forEach(requireText);
}

const receiptValues = (context) => [context.environment, context.actorKind, context.principalId, context.operation, context.key];
const receiptSql = `SELECT id, fingerprint, result FROM imulab_private.operations
  WHERE environment = $1 AND actor_kind = $2 AND principal_id = $3 AND operation = $4 AND key = $5`;

export function createRepository({ pool, refreshContext, authorize, beforeCommit }) {
  if (!pool || typeof refreshContext !== "function" || typeof authorize !== "function") fail("AUTHORITY_BINDING_REQUIRED");
  if (beforeCommit !== undefined && typeof beforeCommit !== "function") fail("AUTHORITY_BINDING_REQUIRED");

  async function run(input, work, reconcileOnly = false, operationOverride = {}) {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const context = { ...structuredClone(await refreshContext(input, { attempt })), ...operationOverride };
      validateContext(context);
      const client = await pool.connect().catch(() => { fail("STORAGE_UNAVAILABLE"); });
      let committing = false;
      let broken = false;
      let active = true;
      const transactionState = { collision: null };
      const check = async (action, resource = null) => {
        if (!active) fail("TRANSACTION_CLOSED");
        if (transactionState.collision) throw transactionState.collision;
        if (await authorize(client, context, { action, resource }) !== true) fail("ACCESS_DENIED");
        if (!active) fail("TRANSACTION_CLOSED");
      };
      try {
        await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
        await client.query("SET LOCAL statement_timeout = '5s'");
        await client.query("SET LOCAL lock_timeout = '3s'");
        await client.query("SET LOCAL idle_in_transaction_session_timeout = '10s'");
        await client.query(`SELECT set_config('imulab.environment', $1, true),
          set_config('imulab.principal_id', $2, true), set_config('imulab.actor_kind', $3, true)`,
        [context.environment, context.principalId, context.actorKind]);
        const role = await client.query(`SELECT rolsuper, rolbypassrls,
          pg_has_role(oid, (SELECT nspowner FROM pg_namespace WHERE nspname = 'imulab_private'), 'MEMBER') AS owns_schema
          FROM pg_roles WHERE rolname = current_user`);
        if (role.rowCount !== 1 || Object.values(role.rows[0]).some(Boolean)) fail("UNSAFE_RUNTIME_ROLE");
        for (const id of [...new Set(context.fenceIds)].sort()) {
          const locked = await client.query("UPDATE imulab_private.fences SET revision = revision WHERE environment = $1 AND id = $2 RETURNING revision, enabled", [context.environment, id]);
          if (locked.rowCount !== 1 || !locked.rows[0].enabled) fail("ACCESS_DENIED");
        }
        await check("begin");
        for (const id of [...new Set(context.reservationTargetIds ?? [])].sort()) {
          await client.query(`INSERT INTO imulab_private.reservation_targets(environment, id) VALUES ($1, $2)
            ON CONFLICT (environment, id) DO UPDATE SET revision = imulab_private.reservation_targets.revision`,
          [context.environment, id]);
        }
        const locks = [
          ...(context.records ?? []).map((record) => ({ ...record, table: tableFor(record.collection) })),
          ...(context.allocationIds ?? []).map((id) => ({ id, table: "imulab_private.allocations" })),
        ].sort((left, right) => `${left.table}:${left.id}`.localeCompare(`${right.table}:${right.id}`, "en"));
        for (const lock of locks) {
          await client.query(`SELECT id FROM ${lock.table} WHERE environment = $1 AND id = $2 FOR UPDATE`, [context.environment, lock.id]);
        }
        const receipt = (await client.query(receiptSql, receiptValues(context))).rows[0];
        if (receipt && receipt.fingerprint !== context.fingerprint) fail("IDEMPOTENCY_CONFLICT");
        if (receipt || reconcileOnly) {
          await check("replay");
          active = false;
          await client.query("ROLLBACK");
          return reconcileOnly ? (receipt ? { state: "committed", result: receipt.result } : { state: "not_found" }) : receipt.result;
        }
        const tx = makeTransaction(client, context, check, transactionState);
        const result = await work(tx);
        if (transactionState.collision) throw transactionState.collision;
        assertJson(result);
        await check("commit");
        await client.query(`INSERT INTO imulab_private.operations
          (environment, actor_kind, principal_id, operation, key, id, fingerprint, result)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [...receiptValues(context), context.operationId, context.fingerprint, JSON.stringify(result)]);
        await client.query(`INSERT INTO imulab_private.audit (environment, id, operation_id, actor_kind, principal_id, action)
          VALUES ($1, $2, $3, $4, $5, $6)`,
        [context.environment, randomUUID(), context.operationId, context.actorKind, context.principalId, context.operation]);
        if (beforeCommit && await beforeCommit(client, context) !== true) fail("ACCESS_DENIED");
        active = false;
        committing = true;
        await client.query("COMMIT");
        return result;
      } catch (error) {
        active = false;
        if (transactionState.collision && !committing) error = transactionState.collision;
        const retryable = ["40001", "40P01"].includes(error?.code);
        const rejectedCommit = /^23[0-9A-Z]{3}$/.test(error?.code ?? "") && error.severity === "ERROR";
        if (committing && !retryable && !rejectedCommit) {
          broken = true;
          throw new RepositoryError("COMMIT_OUTCOME_UNKNOWN");
        }
        let rolledBack = true;
        await client.query("ROLLBACK").catch(() => { rolledBack = false; broken = true; });
        if (!rolledBack) fail("STORAGE_UNAVAILABLE");
        if (!retryable || attempt === 3) throw safeDatabaseError(error);
      } finally { client.release(broken); }
      await delay(randomInt(5, 26) * attempt);
    }
  }

  return Object.freeze({
    async withTransaction(context, work) {
      try { return await run(context, work); }
      catch (error) {
        if (!(error instanceof EventCollision)) throw error;
        const digest = fingerprint(error.receipt);
        await run(context, (tx) => tx.retainEventCollision(error.receipt), false, {
          operation: "retain_lab_event_collision", key: digest, fingerprint: digest, operationId: randomUUID(),
          records: [], allocationIds: [], reservationTargetIds: [],
        });
        throw new RepositoryError("EVENT_CONFLICT");
      }
    },
    reconcile: (context) => run(context, null, true),
  });
}

function makeTransaction(client, context, check, transactionState) {
  const environment = context.environment;
  const requireLock = (collection, id) => {
    if (!(context.records ?? []).some((lock) => lock.collection === collection && lock.id === id)) fail("AGGREGATE_LOCK_REQUIRED");
  };
  return Object.freeze({
    async read(collection, id) {
      await check("read", { collection, id });
      const result = await client.query(`SELECT revision, data FROM ${tableFor(collection)} WHERE environment = $1 AND id = $2`, [environment, requireText(id)]);
      return result.rows[0] ?? null;
    },
    // Bounded lookup by indexed columns only. Rows are the raw records; policy and callers still decide what is shown.
    // `owner_client_id` on marker_results joins the owning sample, so a marker can only be found through its athlete.
    async find(collection, criteria) {
      const table = tableFor(collection);
      const name = table.split(".")[1];
      const allowed = findColumns[name] ?? [];
      const entries = Object.entries(criteria ?? {});
      if (!entries.length || entries.length > 3) fail("INVALID_INPUT");
      const values = [environment];
      const where = ["t.environment = $1"];
      let join = "";
      for (const [column, value] of entries) {
        values.push(requireText(value));
        if (column === "owner_client_id" && name === "marker_results") {
          join = " JOIN imulab_private.samples s ON s.environment = t.environment AND s.id = t.sample_id";
          where.push(`s.client_id = $${values.length}`);
          continue;
        }
        if (!allowed.includes(column)) fail("INVALID_INPUT");
        where.push(`t.${column} = $${values.length}`);
      }
      await check("find", { collection, criteria: { ...criteria } });
      const result = await client.query(`SELECT t.revision, t.data FROM ${table} t${join} WHERE ${where.join(" AND ")} ORDER BY t.id LIMIT 201`, values);
      if (result.rows.length > 200) fail("RESULT_TOO_LARGE");
      return result.rows;
    },
    async history(collection, id) {
      await check("history", { collection, id });
      const result = await client.query(`SELECT revision, data FROM imulab_private.record_history
        WHERE environment = $1 AND collection = $2 AND id = $3 ORDER BY revision`,
      [environment, tableFor(collection).split(".")[1], requireText(id)]);
      return result.rows;
    },
    async insert(collection, record) {
      validateRecord(record);
      await check("insert", { collection, id: record.id });
      const result = await client.query(`INSERT INTO ${tableFor(collection)}(environment, id, revision, data)
        VALUES ($1, $2, $3, $4) RETURNING revision, data`,
      [environment, record.id, record.revision ?? 1, JSON.stringify(record)]);
      return result.rows[0];
    },
    async update(collection, record, expectedRevision) {
      validateRecord(record);
      requireLock(collection, record.id);
      if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1) fail("INVALID_REVISION");
      await check("update", { collection, id: record.id });
      const data = { ...record, revision: expectedRevision + 1 };
      const result = await client.query(`UPDATE ${tableFor(collection)} SET revision = revision + 1, data = $4
        WHERE environment = $1 AND id = $2 AND revision = $3 RETURNING revision, data`,
      [environment, record.id, expectedRevision, JSON.stringify(data)]);
      if (result.rowCount !== 1) fail("STALE_REVISION");
      return result.rows[0];
    },
    async bindSubject({ issuer, externalSubject, subjectId }) {
      await check("bind_subject", { subjectId });
      await client.query(`INSERT INTO imulab_private.subject_mappings(environment, issuer, external_subject, subject_id)
        VALUES ($1, $2, $3, $4)`, [environment, requireText(issuer), requireText(externalSubject), requireText(subjectId)]);
    },
    async acceptEvent({ integrationId, labId, operation, externalEventId, requestFingerprint }) {
      const identity = [environment, integrationId, labId, operation, externalEventId].map(requireText);
      if (!/^[a-f0-9]{64}$/.test(requestFingerprint)) fail("INVALID_INPUT");
      await check("accept_event", { integrationId, labId, operation, externalEventId });
      const result = await client.query(`INSERT INTO imulab_private.inbox
        (environment, integration_id, lab_id, operation, external_event_id, fingerprint)
        VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING RETURNING external_event_id`,
      [...identity, requestFingerprint]);
      if (result.rowCount) return { duplicate: false };
      const existing = await client.query(`SELECT fingerprint FROM imulab_private.inbox
        WHERE environment = $1 AND integration_id = $2 AND lab_id = $3 AND operation = $4 AND external_event_id = $5`, identity);
      if (existing.rows[0]?.fingerprint !== requestFingerprint) {
        transactionState.collision = new EventCollision({ environment, integrationId, labId, operation, externalEventId,
          originalFingerprint: existing.rows[0].fingerprint, incomingFingerprint: requestFingerprint });
        throw transactionState.collision;
      }
      return { duplicate: true };
    },
    async retainEventCollision(receipt) {
      if (receipt.environment !== environment || context.operation !== "retain_lab_event_collision") fail("ACCESS_DENIED");
      const identity = [environment, receipt.integrationId, receipt.labId, receipt.operation, receipt.externalEventId].map(requireText);
      await check("retain_event_collision", { integrationId: receipt.integrationId, labId: receipt.labId, operation: receipt.operation, externalEventId: receipt.externalEventId });
      await client.query(`INSERT INTO imulab_private.inbox_collisions
        (environment, integration_id, lab_id, operation, external_event_id, original_fingerprint, incoming_fingerprint, operation_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT DO NOTHING`,
      [...identity, receipt.originalFingerprint, receipt.incomingFingerprint, context.operationId]);
      return { retained: true };
    },
    ...reservationMethods(client, context, check),
    async enqueue({ id, intent }) {
      assertJson(intent);
      await check("enqueue", { id });
      await client.query(`INSERT INTO imulab_private.outbox(environment, id, operation_id, intent) VALUES ($1, $2, $3, $4)`,
      [environment, requireText(id), context.operationId, JSON.stringify(intent)]);
    },
    async claim({ id, workerId, leaseSeconds = 30 }) {
      await check("claim", { id });
      if (!Number.isInteger(leaseSeconds) || leaseSeconds < 1 || leaseSeconds > 60) fail("INVALID_LEASE");
      const result = await client.query(`UPDATE imulab_private.outbox SET
        state = CASE WHEN state = 'dispatch_started' THEN 'reconciliation_required' ELSE 'claimed' END,
        fence = fence + 1, worker_id = $3, lease_until = clock_timestamp() + $4 * interval '1 second'
        WHERE environment = $1 AND id = $2 AND
          (state = 'pending' OR (state IN ('claimed', 'dispatch_started') AND lease_until <= clock_timestamp()))
        RETURNING id, state, fence, worker_id, lease_until`, [environment, requireText(id), requireText(workerId), leaseSeconds]);
      return result.rows[0] ? { ...result.rows[0], lease_until: result.rows[0].lease_until.toISOString() } : null;
    },
    async admit({ id, workerId, fence }) {
      await check("dispatch_started", { id });
      const result = await client.query(`UPDATE imulab_private.outbox SET state = 'dispatch_started'
        WHERE environment = $1 AND id = $2 AND worker_id = $3 AND fence = $4
          AND state = 'claimed' AND lease_until > clock_timestamp() RETURNING id`, [environment, id, workerId, fence]);
      if (!result.rowCount) fail("STALE_WORKER");
    },
    async complete({ id, workerId, fence }) {
      await check("publication", { id });
      const result = await client.query(`UPDATE imulab_private.outbox SET state = 'completed'
        WHERE environment = $1 AND id = $2 AND worker_id = $3 AND fence = $4
          AND state = 'dispatch_started' AND lease_until > clock_timestamp() RETURNING id`, [environment, id, workerId, fence]);
      if (!result.rowCount) fail("STALE_WORKER");
    },
  });
}

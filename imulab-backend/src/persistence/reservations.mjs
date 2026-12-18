import { fail } from "./errors.mjs";
import { requireText } from "./records.mjs";

function requireQuantity(value) {
  if (!Number.isSafeInteger(value) || value < 1 || value > 2147483647) fail("INVALID_RESERVATION");
  return value;
}

function requireInstant(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(value) ||
      !Number.isFinite(Date.parse(value))) fail("INVALID_RESERVATION");
  return value;
}

async function projectGroup(client, group) {
  const legs = await client.query(`SELECT id AS "legId", entitlement_id AS "entitlementId", quantity,
    source_reference AS "sourceReference" FROM imulab_private.reservation_legs
    WHERE environment = $1 AND reservation_id = $2 ORDER BY id`, [group.environment, group.id]);
  return {
    reservationId: group.id, environment: group.environment, targetOperationId: group.target_operation_id,
    clientId: group.client_id, benefitCode: group.benefit_code, requiredQuantity: group.required_quantity,
    status: group.status, resolution: group.resolution, expiresAt: group.expires_at.toISOString(),
    revision: group.revision, legs: legs.rows,
  };
}

export function reservationMethods(client, context, check) {
  const environment = context.environment;
  return {
    async allocate({ id, issuanceKey, beneficiaryId, benefit, quantity, sourceReference, validFrom, validUntil }) {
      requireQuantity(quantity);
      requireInstant(validFrom);
      requireInstant(validUntil);
      if (Date.parse(validFrom) >= Date.parse(validUntil)) fail("INVALID_RESERVATION");
      await check("allocate", { id, beneficiaryId });
      await client.query(`INSERT INTO imulab_private.allocations
        (environment, id, issuance_key, beneficiary_id, benefit, quantity, source_reference, valid_from, valid_until)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [environment, requireText(id), requireText(issuanceKey), requireText(beneficiaryId), requireText(benefit),
        quantity, requireText(sourceReference), validFrom, validUntil]);
    },
    async reserve({ reservationId, targetOperationId, clientId, benefitCode, requiredQuantity, expiresAt, legs }) {
      [reservationId, targetOperationId, clientId, benefitCode].forEach(requireText);
      requireQuantity(requiredQuantity);
      requireInstant(expiresAt);
      if (!Array.isArray(legs) || !legs.length) fail("INVALID_RESERVATION");
      for (const leg of legs) {
        [leg.legId, leg.entitlementId, leg.sourceReference].forEach(requireText);
        requireQuantity(leg.quantity);
      }
      if (new Set(legs.map((leg) => leg.legId)).size !== legs.length ||
          new Set(legs.map((leg) => leg.entitlementId)).size !== legs.length ||
          legs.reduce((total, leg) => total + BigInt(leg.quantity), 0n) !== BigInt(requiredQuantity)) fail("INVALID_RESERVATION");
      if (!(context.reservationTargetIds ?? []).includes(targetOperationId) ||
          legs.some((leg) => !(context.allocationIds ?? []).includes(leg.entitlementId))) fail("AGGREGATE_LOCK_REQUIRED");
      await check("reserve", { targetOperationId, clientId, benefitCode });
      const existing = (await client.query(`SELECT * FROM imulab_private.reservation_groups
        WHERE environment = $1 AND target_operation_id = $2 FOR UPDATE`, [environment, targetOperationId])).rows[0];
      if (existing) {
        if (existing.client_id !== clientId || existing.benefit_code !== benefitCode || existing.required_quantity !== requiredQuantity) {
          fail("IDEMPOTENCY_CONFLICT", "TARGET_RESERVATION_CONFLICT");
        }
        await check("reservation_replay", { reservationId: existing.id, targetOperationId, clientId, benefitCode });
        return projectGroup(client, existing);
      }
      const time = await client.query("SELECT $1::timestamptz > clock_timestamp() AS valid", [expiresAt]);
      if (!time.rows[0].valid) fail("INVALID_RESERVATION");
      for (const leg of [...legs].sort((left, right) => left.entitlementId.localeCompare(right.entitlementId, "en"))) {
        await check("reserve_allocation", { entitlementId: leg.entitlementId, clientId, benefitCode });
        const allocation = (await client.query(`SELECT allocation.*,
          allocation.valid_from <= clock_timestamp() AND clock_timestamp() < allocation.valid_until AS valid,
          quantity - coalesce((SELECT sum(leg.quantity) FROM imulab_private.reservation_legs AS leg
            JOIN imulab_private.reservation_groups AS reservation
              ON reservation.environment = leg.environment AND reservation.id = leg.reservation_id
            WHERE leg.environment = $1 AND leg.entitlement_id = $2 AND reservation.status IN ('reserved', 'consumed')), 0) AS remaining
          FROM imulab_private.allocations AS allocation WHERE environment = $1 AND id = $2`, [environment, leg.entitlementId])).rows[0];
        if (!allocation || allocation.beneficiary_id !== clientId || allocation.benefit !== benefitCode ||
            allocation.source_reference !== leg.sourceReference) fail("ALLOCATION_NOT_FOUND");
        if (!allocation.valid || Number(allocation.remaining) < leg.quantity) fail("CAPACITY_CONFLICT");
      }
      const inserted = await client.query(`INSERT INTO imulab_private.reservation_groups
        (environment, id, target_operation_id, client_id, benefit_code, required_quantity, expires_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [environment, reservationId, targetOperationId, clientId, benefitCode, requiredQuantity, expiresAt]);
      for (const leg of legs) {
        await client.query(`INSERT INTO imulab_private.reservation_legs
          (environment, id, reservation_id, entitlement_id, client_id, benefit_code, source_reference, quantity)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [environment, leg.legId, reservationId, leg.entitlementId, clientId, benefitCode, leg.sourceReference, leg.quantity]);
        await client.query("UPDATE imulab_private.allocations SET revision = revision + 1 WHERE environment = $1 AND id = $2", [environment, leg.entitlementId]);
      }
      return projectGroup(client, inserted.rows[0]);
    },
  };
}

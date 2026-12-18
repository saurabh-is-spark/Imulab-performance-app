import { createRepository } from "../persistence/repository.mjs";
import { SUBJECT_RECORD_ID } from "../persistence/records.mjs";
import { sessionDeadline } from "./sessionClock.mjs";
import { createAuthorityRequest, deny, epoch, unavailable } from "./sessionAuthorityPrivate.mjs";
import { sessionTransitions } from "./sessionLifecycle.mjs";

export function createSessionAuthority(configuration = {}) {
  const { policy } = configuration;
  if (typeof policy !== "function") throw unavailable();
  const execute = createAuthorityRequest(configuration);
  return Object.freeze({
    async withTransaction(request, operation, work) {
      if (typeof work !== "function") throw unavailable();
      return execute(request, async runtime => {
        const { binding, states, credential, current, mapping, prepare, validateTime, wait, remaining, live } = runtime;
        const boundedPool = runtime.pool;
        let authorizedActor;
        const authorize = async (client, context, event) => {
          const entry = states.get(client);
          const claims = await credential(client);
          if (context.environment !== binding.environment || await mapping(client, claims) !== context.principalId) deny();
          const fence = (await client.query("SELECT enabled FROM imulab_private.fences WHERE environment=$1 AND id=$2",
            [binding.environment, `identity:${context.principalId}`])).rows[0];
          if (fence?.enabled !== true) deny();
          const parameters = [binding.environment, binding.issuer, claims.subject, context.principalId, claims.sessionId];
          const principal = (await client.query(`SELECT role, client_id, partner_id, enabled FROM imulab_private.identity_principals
            WHERE environment=$1 AND issuer=$2 AND external_subject=$3 AND subject_id=$4`, parameters.slice(0, 4))).rows[0];
          const session = (await client.query(`SELECT subject_id, revoked_at,
            floor(extract(epoch FROM provider_created_at)*1000)::bigint::text AS started_ms,
            floor(extract(epoch FROM last_activity_at)*1000)::bigint::text AS activity_ms
            FROM imulab_private.identity_sessions WHERE environment=$1 AND issuer=$2 AND session_id=$3`,
          [binding.environment, binding.issuer, claims.sessionId])).rows[0];
          if (!principal || principal.enabled !== true || !session || session.revoked_at !== null ||
              session.subject_id !== context.principalId || epoch(session.started_ms) !== claims.startedAtMs) deny();
          const activityMs = epoch(session.activity_ms);
          const deadline = sessionDeadline({ startedAtMs: claims.startedAtMs, lastActivityAtMs: activityMs, tokenExpiresAtMs: claims.expiresAtMs });
          entry.deadline = Math.min(entry.deadline ?? deadline, deadline);
          const capabilities = (await client.query(`SELECT capability FROM imulab_private.identity_capabilities
            WHERE environment=$1 AND subject_id=$2 ORDER BY capability`, [binding.environment, context.principalId])).rows.map(row => row.capability);
          const assignments = (await client.query(`SELECT capability, resource_id FROM imulab_private.identity_assignments
            WHERE environment=$1 AND subject_id=$2 ORDER BY capability, resource_id`, [binding.environment, context.principalId])).rows;
          await current(claims, event.phase === "final" ? "final-commit" : event.action);
          const nowMs = await entry.clock.assertBefore(entry.deadline);
          validateTime(claims, nowMs);
          if (activityMs > nowMs) throw unavailable();
          const actor = Object.freeze({ subjectId: context.principalId, sessionId: claims.sessionId, role: principal.role,
            authenticatedAt: new Date(claims.startedAtMs).toISOString(), expiresAt: new Date(entry.deadline).toISOString(),
            ...(principal.client_id ? { clientId: principal.client_id } : {}), ...(principal.partner_id ? { partnerId: principal.partner_id } : {}),
            assurance: claims.assurance, capabilities: Object.freeze(capabilities),
            assignments: Object.freeze(assignments.map(row => Object.freeze({ ...row }))) });
          if (await wait(() => policy({ actor, event, client, context }), remaining()) !== true) deny("ACCESS_DENIED");
          validateTime(claims, await entry.clock.assertBefore(entry.deadline));
          authorizedActor = actor;
          return { claims, nowMs };
        };

        try {
          const keys = ["operation", "key", "operationId", "fingerprint", "fenceIds", "records", "allocationIds", "reservationTargetIds"];
          if (!operation || Object.keys(operation).some(key => !keys.includes(key))) throw unavailable();
          runtime.assertPrivate(operation);
          const safeOperation = structuredClone(operation);
          const repository = createRepository({
            pool: boundedPool,
            async refreshContext(input, details) {
              authorizedActor = undefined;
              runtime.setAttempt(details.attempt);
              const principalId = await prepare();
              const records = (safeOperation.records ?? []).map(entry => entry?.id === SUBJECT_RECORD_ID ? { ...entry, id: principalId } : entry);
              return { ...safeOperation, records, environment: binding.environment, actorKind: "human", principalId,
                fenceIds: [...(safeOperation.fenceIds ?? []), `identity:${principalId}`] };
            },
            async authorize(client, context, event) { await authorize(client, context, event); return true; },
            async beforeCommit(client, context) {
              const { claims } = await authorize(client, context, { action: "commit", phase: "final" });
              const entry = states.get(client);
              const acceptedAtMs = await entry.clock.assertBefore(entry.deadline);
              const result = await client.query(`UPDATE imulab_private.identity_sessions SET last_activity_at=$4
                WHERE environment=$1 AND issuer=$2 AND session_id=$3 AND subject_id=$5 AND revoked_at IS NULL RETURNING session_id`,
              [binding.environment, binding.issuer, claims.sessionId, new Date(acceptedAtMs).toISOString(), context.principalId]);
              if (result.rowCount !== 1) deny();
              validateTime(claims, await entry.clock.assertBefore(entry.deadline));
              live();
              return true;
            },
          });
          return await wait(() => repository.withTransaction(null, async transaction => {
            const result = await work(transaction, authorizedActor);
            runtime.assertPrivate(result);
            return result;
          }), remaining());
        } catch (error) {
          if (runtime.canSettle(error)) await sessionTransitions(runtime).settle();
          throw error;
        }
      });
    },
  });
}

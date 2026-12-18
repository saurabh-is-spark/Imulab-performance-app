import { randomUUID } from "node:crypto";
import { createRepository } from "../persistence/repository.mjs";
import { RepositoryError } from "../persistence/errors.mjs";
import { bindSessionPool } from "./sessionRuntime.mjs";

const unavailable = () => Object.assign(new RepositoryError("DEPENDENCY_UNAVAILABLE"), { status: 503 });
const deny = () => Object.assign(new RepositoryError("ACCESS_DENIED"), { status: 403 });
const operationKeys = ["operation", "key", "operationId", "fingerprint", "records"];
const identifier = /^[a-z][a-z0-9_-]{0,63}$/;

/**
 * Transactions on behalf of a verified integration, never a person. The caller has already verified the
 * integration's credential; this binds the work to a service principal, its own fence and its own policy,
 * through the same repository as every other write. A service actor can never satisfy a human policy, because
 * the actor carries `kind: "service"` and no subject, session or capabilities list.
 */
export function createServiceAuthority({ pool, source, runtimeRole, connectionUser, budgets, policies } = {}) {
  if (!policies || typeof policies !== "object" || Array.isArray(policies) ||
      !Object.entries(policies).every(([operation, policy]) => /^[a-z][a-z0-9_.:-]{0,63}$/.test(operation) && typeof policy === "function") ||
      !Number.isInteger(budgets?.requestMs) || budgets.requestMs <= 0) throw unavailable();
  const scopedPolicies = Object.freeze({ ...policies });
  const binding = Object.freeze({ ...source });
  const connection = bindSessionPool({ pool, source: binding, role: runtimeRole, connectionUser, budgets });

  return Object.freeze({
    async withTransaction({ actor, signal } = {}, operation, work) {
      if (actor?.kind !== "service" || !identifier.test(actor.serviceId ?? "") || !identifier.test(actor.integrationId ?? "") ||
          !identifier.test(actor.labId ?? "") || !/^[a-z][a-z0-9_.:-]{0,63}$/.test(actor.capability ?? "")) throw deny();
      if (!operation || Object.keys(operation).some(key => !operationKeys.includes(key)) ||
          !Object.hasOwn(scopedPolicies, operation.operation) || typeof work !== "function") throw deny();
      const frozenActor = Object.freeze({ kind: "service", serviceId: actor.serviceId, capability: actor.capability,
        integrationId: actor.integrationId, labId: actor.labId });
      const principalId = `integration:${frozenActor.integrationId}`;
      const policy = scopedPolicies[operation.operation];
      const safeOperation = structuredClone(operation);
      const repository = createRepository({
        pool: connection,
        async refreshContext() {
          return { ...safeOperation, operationId: safeOperation.operationId ?? randomUUID(), environment: binding.environment,
            actorKind: "service", principalId, fenceIds: [principalId], records: safeOperation.records ?? [] };
        },
        async authorize(client, context, event) {
          if (context.environment !== binding.environment || context.principalId !== principalId) throw deny();
          if (await policy({ actor: frozenActor, event, context, client }) !== true) throw deny();
          return true;
        },
      });
      const deadline = new Promise((_, reject) => {
        if (signal?.aborted) reject(unavailable());
        signal?.addEventListener("abort", () => reject(unavailable()), { once: true });
      });
      deadline.catch(() => {});
      return Promise.race([deadline, repository.withTransaction(null, transaction => work(transaction, frozenActor))]);
    },
  });
}

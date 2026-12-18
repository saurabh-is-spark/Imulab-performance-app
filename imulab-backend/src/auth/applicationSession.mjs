import { randomUUID } from "node:crypto";
import { createSessionRuntime } from "./sessionRuntime.mjs";
import { fingerprint } from "../persistence/repository.mjs";
import { RepositoryError } from "../persistence/errors.mjs";
import { createOwnProfilePolicies } from "./profilePolicy.mjs";
import { createApplicationProfile } from "./applicationProfile.mjs";
import { createOwnBloodPolicies } from "./bloodPolicy.mjs";
import { createApplicationBlood } from "./applicationBlood.mjs";
import { createOwnOrderPolicies } from "./orderPolicy.mjs";
import { createApplicationOrders } from "./applicationOrders.mjs";

function ownSessionPolicy({ actor, event, context }) {
  if (context.operation !== "session.read" || context.principalId !== actor.subjectId || context.records.length !== 0) return false;
  if (["begin", "commit"].includes(event.action)) return true;
  return event.action === "read" && event.resource.collection === "users" && event.resource.id === actor.subjectId;
}

export function createApplicationSession(input, dependencies = {}) {
  const { profile: profileConfiguration, blood: bloodConfiguration, orders: orderConfiguration, ...configuration } = input ?? {};
  // Ordering needs the profile (date of birth and sex), the laboratory's service authority and a configured sender.
  if (!input || Object.hasOwn(configuration, "policies") ||
      profileConfiguration !== undefined && (typeof profileConfiguration?.collection !== "string" || Object.keys(profileConfiguration).length !== 1) ||
      bloodConfiguration !== undefined && bloodConfiguration !== true ||
      orderConfiguration !== undefined && (!profileConfiguration || typeof orderConfiguration?.authority?.withTransaction !== "function" ||
        typeof orderConfiguration.sender?.send !== "function" || typeof orderConfiguration.sender.labIds !== "function" ||
        Object.keys(orderConfiguration).some(name => !["authority", "sender", "catalog"].includes(name)) ||
        orderConfiguration.catalog !== undefined && configuration.source?.mode !== "local-test") ||
      Object.keys(dependencies).some(name => name !== "transport") ||
      Object.keys(dependencies).length && configuration.source?.mode !== "local-test") {
    throw new RepositoryError("AUTHENTICATION_UNAVAILABLE");
  }
  const policies = { "session.read": ownSessionPolicy,
    ...(profileConfiguration ? createOwnProfilePolicies({ collection: profileConfiguration.collection }) : {}),
    ...(bloodConfiguration ? createOwnBloodPolicies() : {}),
    ...(orderConfiguration ? createOwnOrderPolicies({ profileCollection: profileConfiguration.collection, labIds: orderConfiguration.sender.labIds() }) : {}) };
  const runtime = createSessionRuntime({ ...configuration, policies }, dependencies);
  const environment = configuration.source.environment;
  const request = input => ({ token: input.token, signal: input.signal, environment });
  const read = input => runtime.withTransaction(request(input), {
    operation: "session.read", key: randomUUID(), operationId: randomUUID(),
    fingerprint: fingerprint({ operation: "session.read" }), records: [],
  }, async (transaction, actor) => {
    const row = await transaction.read("users", actor.subjectId);
    if (!row) throw new RepositoryError("INVALID_CREDENTIAL");
    const displayName = typeof row.data.displayName === "string" ? row.data.displayName
      : typeof row.data.name === "string" ? row.data.name : "";
    return { user: { id: actor.subjectId, role: actor.role, displayName, capabilities: [...actor.capabilities] },
      expiresAt: actor.expiresAt };
  });
  const profile = profileConfiguration
    ? createApplicationProfile({ runtime, collection: profileConfiguration.collection, environment }) : undefined;
  const blood = bloodConfiguration ? createApplicationBlood({ runtime, environment }) : undefined;
  const orders = orderConfiguration ? createApplicationOrders({ runtime, authority: orderConfiguration.authority, sender: orderConfiguration.sender,
    environment, profileCollection: profileConfiguration.collection, ...(orderConfiguration.catalog ? { catalog: orderConfiguration.catalog } : {}) }) : undefined;
  return Object.freeze({ read, ...(profile ? { profile } : {}), ...(blood ? { blood } : {}), ...(orders ? { orders } : {}),
    async activate(input) { await runtime.activate(request(input)); return read(input); },
    logout: input => runtime.logout(request(input)),
  });
}

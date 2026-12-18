import { repositoryCollections } from "../persistence/records.mjs";

const reads = Object.freeze(["begin", "replay", "read", "commit"]);
const writes = Object.freeze(["begin", "replay", "read", "insert", "update", "commit"]);

function ownRecord(resource, collection, actor) {
  return resource?.collection === collection && resource.id === actor.subjectId;
}

function policyFor({ operation, capability, actions, collection }) {
  return ({ actor, event, context }) => {
    if (context.operation !== operation || context.principalId !== actor.subjectId) return false;
    if (actor.role !== "client" || !actor.capabilities.includes(capability) || !actions.includes(event.action)) return false;
    const records = context.records;
    if (!Array.isArray(records) || records.length > 1 || records.length === 1 && !ownRecord(records[0], collection, actor)) return false;
    if (operation === "profile.save" && records.length === 0 && event.action === "update") return false;
    return event.resource === null || event.resource === undefined || ownRecord(event.resource, collection, actor);
  };
}

/**
 * Deny-by-default policies for an athlete's own profile record. The record id is the authenticated
 * subject id, never a request value. Capabilities are re-read from SQL on every repository check, so a
 * revoked capability or session denies the next read, replay and commit. Nothing here grants history,
 * cross-athlete, coach, partner, admin or service access.
 * `collection` must be a repository collection; CORE-08 uses `athleteProfiles` (migration 0004).
 */
export function createOwnProfilePolicies({ collection } = {}) {
  if (!Object.hasOwn(repositoryCollections, collection)) throw new TypeError("Invalid profile policy configuration.");
  return Object.freeze({
    "profile.read": policyFor({ operation: "profile.read", capability: "profile.read", actions: reads, collection }),
    "profile.save": policyFor({ operation: "profile.save", capability: "profile.write", actions: writes, collection }),
  });
}

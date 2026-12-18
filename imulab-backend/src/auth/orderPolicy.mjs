import { LAB_IDENTIFIER } from "../lab/labs.mjs";

/**
 * LAB-06 session policies: an athlete may place an order for themself and list their own orders.
 * Placing reads only the athlete's own user and profile records, searches only their own orders and inserts
 * one order record for one of the configured laboratories; it never updates anything and never touches
 * another athlete's records. Sending the order to the laboratory is not the athlete's act and is not allowed
 * here; see createLabOrderDispatchPolicy.
 */
export function createOwnOrderPolicies({ profileCollection, labIds } = {}) {
  if (typeof profileCollection !== "string" || !profileCollection ||
      !Array.isArray(labIds) || labIds.length === 0 || labIds.some(labId => !LAB_IDENTIFIER.test(labId ?? ""))) throw new TypeError("Invalid order policy configuration.");
  const prefixes = Object.freeze(labIds.map(labId => `order:${labId}:`));
  const guard = (operation, allowed) => ({ actor, event, context }) => {
    if (!actor || actor.role !== "client" || !actor.capabilities?.includes("blood.order") ||
        context?.operation !== operation || context.principalId !== actor.subjectId || (context.records ?? []).length !== 0) return false;
    const { action, resource } = event;
    if (["begin", "commit", "replay"].includes(action)) return true;
    return allowed(action, resource ?? {}, actor);
  };
  const ownOrders = (criteria, actor) => criteria?.client_id === actor.subjectId && Object.keys(criteria).every(key => ["client_id", "id"].includes(key));
  return Object.freeze({
    "lab.order.place": guard("lab.order.place", (action, resource, actor) => {
      if (action === "read") return ["users", profileCollection].includes(resource.collection) && resource.id === actor.subjectId;
      if (action === "find") return resource.collection === "orders" && ownOrders(resource.criteria, actor);
      if (action === "insert") return resource.collection === "orders" && typeof resource.id === "string" && prefixes.some(prefix => resource.id.startsWith(prefix));
      return false;
    }),
    "lab.order.list": guard("lab.order.list", (action, resource, actor) => action === "find" && resource.collection === "orders" && ownOrders(resource.criteria, actor)),
  });
}

/**
 * LAB-06 service policy: the order dispatcher runs as the laboratory integration's own service principal,
 * behind the `integration:<lab>` fence that also gates inbound callbacks. It may read and update order
 * records that name its own laboratory and record what it sent and what came back; nothing else.
 */
export function createLabOrderDispatchPolicy({ labId } = {}) {
  if (!LAB_IDENTIFIER.test(labId ?? "")) throw new TypeError("Invalid lab identifier.");
  const ownOrder = id => typeof id === "string" && id.startsWith(`order:${labId}:`);
  const ownRaw = id => typeof id === "string" && id.startsWith(`raw:${labId}:order:`);
  return Object.freeze({
    "lab.order.dispatch": ({ actor, event, context }) => {
      if (actor?.kind !== "service" || actor.capability !== "lab.order" || actor.labId !== labId ||
          context?.principalId !== `integration:${actor.integrationId}` || context.operation !== "lab.order.dispatch") return false;
      const { action, resource } = event;
      if (["begin", "commit", "replay"].includes(action)) return true;
      if (action === "read" || action === "update") return resource?.collection === "orders" && ownOrder(resource.id);
      if (action === "insert") return resource?.collection === "rawPayloads" && ownRaw(resource.id);
      return false;
    },
  });
}

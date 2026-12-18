const labIdentifier = /^[a-z][a-z0-9_-]{0,63}$/;

/**
 * Deny-by-default policy for laboratory ingestion by a verified integration service.
 * Every write it allows is confined to records whose identifier names the integration's own lab, so one
 * laboratory's callbacks can never touch another laboratory's orders, samples or observations.
 */
export function createLabIngestPolicies({ labId } = {}) {
  if (!labIdentifier.test(labId ?? "")) throw new TypeError("Invalid lab identifier.");
  const prefix = `:${labId}:`;
  const ownRecord = (collection, id) => typeof id === "string" && id.includes(prefix) &&
    ["samples", "markerResults", "rawPayloads", "labQuarantine"].includes(collection);
  const policy = (operation) => ({ actor, event, context }) => {
    if (actor?.kind !== "service" || actor.capability !== "lab.ingest" || actor.labId !== labId ||
        context?.principalId !== `integration:${actor.integrationId}`) return false;
    const { action, resource } = event;
    // The repository records a same-identity, different-content delivery in its own follow-up transaction.
    if (context.operation === "retain_lab_event_collision") {
      return ["begin", "commit"].includes(action) || action === "retain_event_collision" && resource?.labId === labId && resource.integrationId === actor.integrationId;
    }
    if (context.operation !== operation) return false;
    if (["begin", "commit", "replay"].includes(action)) return true;
    if (action === "accept_event") return resource?.labId === labId && resource.integrationId === actor.integrationId;
    if (action === "find") {
      if (!["orders", "samples", "patients"].includes(resource?.collection)) return false;
      const criteria = resource.criteria ?? {};
      return criteria.lab_id === labId || (resource.collection === "patients" && typeof criteria.id === "string");
    }
    if (action === "read") return ["samples", "orders", "patients"].includes(resource?.collection) && typeof resource.id === "string";
    if (action === "insert") return ownRecord(resource?.collection, resource?.id);
    if (action === "update") return resource?.collection === "samples" && ownRecord("samples", resource?.id);
    return false;
  };
  return Object.freeze({ "lab.ingest.results": policy("lab.ingest.results"), "lab.ingest.status": policy("lab.ingest.status") });
}

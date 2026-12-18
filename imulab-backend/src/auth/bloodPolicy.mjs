/**
 * An athlete may read their own blood results. Ownership is verified at the data: every search is scoped to the
 * authenticated subject's own `client_id`, and markers are reachable only through a sample that subject owns.
 * Nothing here grants coach, reviewer or export access; those need their own grants under the frozen contract.
 */
export function createOwnBloodPolicies() {
  const policy = (operation) => ({ actor, event, context }) => {
    if (!actor || actor.role !== "client" || !actor.capabilities?.includes("blood.read") ||
        context?.operation !== operation || context.principalId !== actor.subjectId) return false;
    const { action, resource } = event;
    if (["begin", "commit", "replay"].includes(action)) return true;
    if (action !== "find") return false;
    const criteria = resource?.criteria ?? {};
    if (resource?.collection === "samples") {
      return criteria.client_id === actor.subjectId && Object.keys(criteria).every(key => ["client_id", "id"].includes(key));
    }
    if (resource?.collection === "markerResults") {
      return criteria.owner_client_id === actor.subjectId && Object.keys(criteria).every(key => ["owner_client_id", "sample_id"].includes(key));
    }
    return false;
  };
  return Object.freeze({ "blood.list": policy("blood.list"), "blood.read": policy("blood.read") });
}

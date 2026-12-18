/**
 * The laboratories this server knows how to talk to. One row per laboratory: its identifier (used in record
 * identifiers, fences and policies), the integration principal it runs as, and the prefix of the environment
 * variables that carry its secrets. Adding a laboratory is one row here, an order transport in
 * `orderTransport.mjs`, a results adapter in `adapters/` and catalogue entries that name it. Nothing in the
 * order flow, policies or configuration readers names a laboratory directly.
 */
export const LAB_IDENTIFIER = /^[a-z][a-z0-9_-]{0,63}$/;
const ENV_PREFIX = /^[A-Z][A-Z0-9_]{1,31}$/;

export const KNOWN_LABS = Object.freeze([
  Object.freeze({ labId: "alderley", integrationId: "alderley", envPrefix: "ALDERLEY" }),
]);

/** Validates a laboratory table, so a test-only laboratory is held to the same shape as a real one. */
export function assertLabTable(labs) {
  if (!Array.isArray(labs) || labs.length === 0) throw new TypeError("Laboratory table must be a non-empty array.");
  // Identifier, integration principal and variable prefix are each unique: two rows sharing an integration would
  // share one fence and one audit principal, and two sharing a prefix would read the same address, key and namespace (QA F1, F2).
  const seen = { labId: new Set(), integrationId: new Set(), envPrefix: new Set() };
  for (const lab of labs) {
    if (!LAB_IDENTIFIER.test(lab?.labId ?? "") || !LAB_IDENTIFIER.test(lab?.integrationId ?? "") || !ENV_PREFIX.test(lab?.envPrefix ?? "") ||
        seen.labId.has(lab.labId) || seen.integrationId.has(lab.integrationId) || seen.envPrefix.has(lab.envPrefix)) {
      throw new TypeError("Invalid laboratory table.");
    }
    seen.labId.add(lab.labId); seen.integrationId.add(lab.integrationId); seen.envPrefix.add(lab.envPrefix);
  }
  return labs;
}

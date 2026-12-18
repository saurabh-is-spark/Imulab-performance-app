import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { fingerprint } from "../persistence/repository.mjs";
import { RepositoryError } from "../persistence/errors.mjs";
import { ingestResults, ingestStatus, sampleRecordId, deliveryIdentity } from "../lab/ingest.mjs";
import { getLabAdapter } from "../lab/adapters/registry.mjs";

export const SECRET_HEADER = "x-lab-webhook-secret";
// Outcomes that belong to one sample and will not change on retry; anything else fails the whole body.
const perSampleCodes = new Set(["INVALID_INPUT", "VALIDATION_FAILED", "EVENT_CONFLICT", "IDEMPOTENCY_CONFLICT", "UNIQUE_CONFLICT", "REFERENCE_CONFLICT", "INVALID_RECORD"]);
const digest = value => createHash("sha256").update(String(value)).digest();

function remoteAddress(req) {
  const address = String(req.socket?.remoteAddress ?? "");
  return address.startsWith("::ffff:") ? address.slice(7) : address;
}

/** Verifies the laboratory's credential before any body is read. Both checks are constant-shape; neither reveals which failed. */
export function verifyLabCredential(req, integration) {
  const names = [];
  for (let index = 0; index < (req.rawHeaders?.length ?? 0); index += 2) names.push(req.rawHeaders[index].toLowerCase());
  if (names.filter(name => name === SECRET_HEADER).length !== 1) return false;
  const presented = req.headers[SECRET_HEADER];
  if (typeof presented !== "string" || presented.length > 1024 || !timingSafeEqual(digest(presented), digest(integration.secret))) return false;
  if (integration.allowedIps.length && !integration.allowedIps.includes(remoteAddress(req))) return false;
  return true;
}

/**
 * Service-side lab ingestion: verified integration credential, the lab's own adapter for parsing, and one
 * service transaction per delivery. The response names decisions only; it never echoes results or patient data.
 */
export function createLabIngress({ authority, integrations, now = () => new Date() } = {}) {
  if (typeof authority?.withTransaction !== "function" || !integrations || typeof integrations !== "object") throw new TypeError("Invalid lab ingress configuration.");
  const actorFor = integration => ({ kind: "service", serviceId: "lab-ingress", capability: "lab.ingest", integrationId: integration.integrationId, labId: integration.labId });

  async function run(kind, { labId, req, body, signal }) {
    const adapter = getLabAdapter(labId);
    if (!adapter) throw Object.assign(new RepositoryError("NOT_FOUND"), { status: 404 });
    const integration = integrations[labId];
    if (!integration) throw Object.assign(new RepositoryError("CAPABILITY_UNAVAILABLE"), { status: 503 });
    if (!verifyLabCredential(req, integration)) throw Object.assign(new RepositoryError("UNAUTHENTICATED"), { status: 401 });
    const batches = kind === "results" ? adapter.parseResults(body) : adapter.parseStatus(body);
    if (!Array.isArray(batches) || !batches.length || batches.length > 50) throw Object.assign(new RepositoryError("VALIDATION_FAILED"), { status: 400 });
    const receivedAt = now().toISOString();
    const decisions = [];
    // Each sample commits in its own transaction. A body with several samples is answered per sample (QA F1):
    // a sample that cannot be accepted is reported as rejected while the others stand, so the vendor's retry
    // replays the committed ones and the acknowledgement is always about the whole body. A failure that the
    // vendor should retry (storage, conflict, switched-off integration) still fails the whole request.
    for (const ingest of batches) {
      let externalSampleId = null;
      try {
        externalSampleId = kind === "results" ? deliveryIdentity(ingest).externalSampleId : String(ingest.externalSampleId ?? "").trim();
        const key = `${kind}:${fingerprint({ externalSampleId, payload: ingest.rawPayload ?? null })}`;
        const operation = { operation: `lab.ingest.${kind}`, key, operationId: randomUUID(), fingerprint: fingerprint({ kind, externalSampleId, payload: ingest.rawPayload ?? null }),
          records: [{ collection: "samples", id: sampleRecordId(labId, externalSampleId) }] };
        const decision = await authority.withTransaction({ actor: actorFor(integration), signal }, operation,
          tx => (kind === "results" ? ingestResults : ingestStatus)(tx, { labId, integrationId: integration.integrationId, ingest, receivedAt }));
        decisions.push({ externalSampleId, ...decision });
      } catch (error) {
        const code = error instanceof RepositoryError ? error.code : "DEPENDENCY_UNAVAILABLE";
        if (batches.length === 1 || !perSampleCodes.has(code)) throw error;
        decisions.push({ externalSampleId, decision: "rejected", code });
      }
    }
    return { accepted: true, labId, receivedAt, decisions };
  }

  return Object.freeze({
    results: input => run("results", input),
    status: input => run("status", input),
    verify: (req, labId) => Boolean(integrations[labId]) && verifyLabCredential(req, integrations[labId]),
  });
}

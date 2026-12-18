import { randomUUID } from "node:crypto";
import { fingerprint } from "../persistence/repository.mjs";
import { RepositoryError } from "../persistence/errors.mjs";
import { panelFromRecords } from "../lab/project.mjs";

/**
 * An athlete's own blood results over the session runtime. The route's client identifier must be the
 * authenticated subject; anything else is a concealed not-found. Panels are returned outside the transaction
 * receipt, so stored receipts hold counts and identifiers, never results. Not-found is decided after the
 * transaction, because the session authority only passes its own allowlisted error codes through.
 */
export function createApplicationBlood({ runtime, environment }) {
  if (typeof runtime?.withTransaction !== "function" || typeof environment !== "string") throw new RepositoryError("AUTHENTICATION_UNAVAILABLE");
  const request = input => ({ token: input.token, signal: input.signal, environment });
  const operation = (name, extra) => ({ operation: name, key: randomUUID(), operationId: randomUUID(), fingerprint: fingerprint({ operation: name, ...extra }), records: [] });
  const owned = (actor, clientId) => typeof clientId === "string" && actor.subjectId === clientId;
  const panelId = value => typeof value === "string" && /^[A-Za-z0-9:._-]{1,160}$/.test(value);

  async function panelsFor(tx, actor, sampleRows) {
    const panels = [];
    for (const sample of sampleRows) {
      if (!sample.data.currentObservationIds?.length) continue;
      const markers = await tx.find("markerResults", { sample_id: sample.data.id, owner_client_id: actor.subjectId });
      panels.push(panelFromRecords(sample, markers));
    }
    return panels.sort((left, right) => right.date.localeCompare(left.date) || left.id.localeCompare(right.id, "en"));
  }

  return Object.freeze({
    async list(input) {
      let panels = null;
      const receipt = await runtime.withTransaction(request(input), operation("blood.list", { clientId: input.clientId }), async (tx, actor) => {
        if (!owned(actor, input.clientId)) return { found: false };
        panels = await panelsFor(tx, actor, await tx.find("samples", { client_id: actor.subjectId }));
        return { found: true, count: panels.length };
      });
      if (!receipt.found || panels === null) throw new RepositoryError("NOT_FOUND");
      return panels;
    },
    async read(input) {
      let panel = null;
      const receipt = await runtime.withTransaction(request(input), operation("blood.read", { clientId: input.clientId, panelId: input.panelId }), async (tx, actor) => {
        if (!owned(actor, input.clientId) || !panelId(input.panelId)) return { found: false };
        const panels = await panelsFor(tx, actor, await tx.find("samples", { client_id: actor.subjectId, id: input.panelId }));
        if (!panels.length) return { found: false };
        panel = panels[0];
        return { found: true };
      });
      if (!receipt.found || panel === null) throw new RepositoryError("NOT_FOUND");
      return panel;
    },
  });
}

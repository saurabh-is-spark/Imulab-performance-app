import { RequestBodyError } from "../http.mjs";
import { createRequestValidator } from "./requestValidation.mjs";
import { ORDERABLE_PANELS } from "../lab/orderCatalog.mjs";
import { LAB_IDENTIFIER } from "../lab/labs.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

const shapeFor = panels => createRequestValidator({
  type: "object",
  fields: {
    panel: { type: "enum", values: [...panels] },
    idempotencyKey: { type: "string", minLength: 36, maxLength: 36 },
    sampleTakenAt: { type: "string", minLength: 20, maxLength: 20, optional: true },
  },
});
const defaultShape = shapeFor(ORDERABLE_PANELS);

/** The panel names of a catalogue whose entries each name a known laboratory; anything else is not a catalogue. */
export function orderablePanels(catalog) {
  if (!catalog || typeof catalog !== "object") throw new TypeError("Invalid order catalogue.");
  const panels = Object.keys(catalog);
  if (panels.length === 0 || panels.some(name => catalog[name]?.panelName !== name || !LAB_IDENTIFIER.test(catalog[name].labId ?? "") ||
      typeof catalog[name].testPanelCode !== "string")) throw new TypeError("Invalid order catalogue.");
  return Object.freeze(panels);
}

/**
 * Validates a parsed order body: `{ panel, idempotencyKey, sampleTakenAt? }`. The idempotency key is a UUID
 * the client chooses for one order; a retry with the same key returns the first outcome, a new order needs a
 * new key. `sampleTakenAt` is the planned collection instant in UTC, within thirty days either side of now;
 * when absent the caller uses the current time. The athlete is never read from the body. `panels` narrows
 * the orderable names to a caller-supplied catalogue; the default is the shipped catalogue.
 */
export function validateOrderPlace(body, { now = () => Date.now(), panels } = {}) {
  (panels ? shapeFor(panels) : defaultShape)(body);
  if (!UUID.test(body.idempotencyKey)) throw new RequestBodyError("invalid");
  if (body.sampleTakenAt !== undefined) {
    const time = Date.parse(body.sampleTakenAt);
    if (!INSTANT.test(body.sampleTakenAt) || !Number.isFinite(time) || Math.abs(time - now()) > WINDOW_MS) throw new RequestBodyError("invalid");
  }
  return { panel: body.panel, idempotencyKey: body.idempotencyKey.toLowerCase(), sampleTakenAt: body.sampleTakenAt ?? null };
}

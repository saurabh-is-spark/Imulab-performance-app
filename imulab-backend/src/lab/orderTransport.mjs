import { randomBytes } from "node:crypto";
import { isPlaceholderSecret } from "./ids.mjs";
import { assertLabTable, KNOWN_LABS, LAB_IDENTIFIER } from "./labs.mjs";

const SAMPLE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const samplePrefix = /^[A-Z][A-Z0-9]{2,11}$/;
export const SAMPLE_ID = /^[A-Z][A-Z0-9]{2,11}-[A-Z2-9]{12}$/;

/**
 * Outbound order configuration for each laboratory in the table, from the server environment only. Nothing
 * here is defaulted: without an HTTPS order address, a real API key and a recorded sample-ID prefix, ordering
 * for that laboratory is unavailable rather than guessed, and a partial set is a configuration error. The
 * prefix is the record of IMULAB's chosen namespace (vendor answer 2, 2 November 2026): it marks every sample
 * this server mints for that laboratory, so a test namespace can never be confused with a live one. Keys are
 * held in the sender's closure and never written to a record or a response.
 * Each laboratory reads `<PREFIX>_ORDERS_URL`, `<PREFIX>_API_KEY` and `<PREFIX>_SAMPLE_PREFIX`.
 */
export function readLabOrderConfig(environment = process.env, labs = KNOWN_LABS) {
  const config = {};
  for (const lab of assertLabTable(labs)) {
    const names = { url: `${lab.envPrefix}_ORDERS_URL`, key: `${lab.envPrefix}_API_KEY`, prefix: `${lab.envPrefix}_SAMPLE_PREFIX` };
    const ordersUrl = String(environment[names.url] ?? "").trim();
    const apiKey = String(environment[names.key] ?? "").trim();
    const prefix = String(environment[names.prefix] ?? "").trim();
    if (!ordersUrl && !apiKey && !prefix) continue;
    let url;
    try { url = new URL(ordersUrl); } catch { throw new TypeError(`${names.url} must be an absolute https URL.`); }
    if (url.protocol !== "https:" || url.username || url.password || url.hash) throw new TypeError(`${names.url} must be an absolute https URL.`);
    if (isPlaceholderSecret(apiKey) || apiKey.length < 16 || apiKey.length > 512 || /\s/.test(apiKey)) throw new TypeError(`${names.key} is missing or a placeholder.`);
    if (!samplePrefix.test(prefix)) throw new TypeError(`${names.prefix} must be 3 to 12 upper-case letters or digits.`);
    config[lab.labId] = Object.freeze({ labId: lab.labId, integrationId: lab.integrationId, ordersUrl: url.href, apiKey, samplePrefix: prefix });
  }
  return Object.freeze(config);
}

/** A fresh sample identifier in the configured namespace: prefix, hyphen, twelve unambiguous characters. */
export function mintSampleId(prefix) {
  if (!samplePrefix.test(prefix)) throw new TypeError("Invalid sample prefix.");
  let suffix = "";
  for (const byte of randomBytes(12)) suffix += SAMPLE_ALPHABET[byte % SAMPLE_ALPHABET.length];
  return `${prefix}-${suffix}`;
}

function ukDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  if (!match) throw new TypeError("Date of birth must be YYYY-MM-DD.");
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/**
 * Alderley's order: the seven fields of the integration pack (IT-INT-001 v1.0 page 6, examples/01-order.json).
 * Every value comes from a validated record; nothing is defaulted or invented here. DOB is DD/MM/YYYY as the
 * pack shows, Gender is the laboratory's M or F, sampleTaken is an explicit UTC instant.
 */
export function orderPayload({ externalSampleId, testPanelCode, patient, sampleTakenAt }) {
  if (!SAMPLE_ID.test(externalSampleId ?? "")) throw new TypeError("Invalid sample identifier.");
  if (typeof testPanelCode !== "string" || !/^[A-Z0-9+]{1,500}$/.test(testPanelCode)) throw new TypeError("Invalid test panel code.");
  if (!["M", "F"].includes(patient?.sex)) throw new TypeError("Patient sex must be M or F for this laboratory.");
  for (const name of ["firstName", "lastName"]) {
    if (typeof patient[name] !== "string" || !/^[\p{L}][\p{L}' -]{0,79}$/u.test(patient[name])) throw new TypeError(`Invalid patient ${name}.`);
  }
  if (typeof sampleTakenAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(sampleTakenAt) || !Number.isFinite(Date.parse(sampleTakenAt))) {
    throw new TypeError("sampleTaken must be a UTC instant.");
  }
  return { sampleID: externalSampleId, testPanel: testPanelCode, firstName: patient.firstName, lastName: patient.lastName,
    Gender: patient.sex, DOB: ukDate(patient.dateOfBirth), sampleTaken: sampleTakenAt };
}

function vendorMessage(body) {
  const message = body && typeof body === "object" && typeof body.message === "string" ? body.message : "";
  return message.replace(/[^\x20-\x7E]/g, "").slice(0, 200);
}

/**
 * Alderley's answers, classified the way the vendor documented them (answer 5, 2 November 2026):
 * 201 created; 409 means a sample with this identifier already exists (the caller decides what that proves);
 * 400, 405, 406, 415 and 422 reject this order and will not change on retry; 401, 403 and 404 say our key or
 * address is wrong, which is a configuration fault to fix, not a verdict on the order (QA F4); everything
 * else (408, 429, 5xx) is retryable and says nothing about whether the order arrived.
 * The API key travels only in `x-api-key` (answer 1).
 */
const ALDERLEY_REJECTING = new Set([400, 405, 406, 415, 422]);
const ALDERLEY_CONFIGURATION = new Set([401, 403, 404]);
export const alderleyOrderTransport = Object.freeze({
  payload: orderPayload,
  request: (lab, payload) => ({ url: lab.ordersUrl, headers: { "content-type": "application/json", accept: "application/json", "x-api-key": lab.apiKey }, body: JSON.stringify(payload) }),
  classify(status, body) {
    const message = vendorMessage(body);
    if (status === 201) return { outcome: "accepted", status, message, vendorSampleId: typeof body?.sampleID === "string" ? body.sampleID.slice(0, 64) : null };
    if (status === 409) return { outcome: "duplicate", status, message };
    if (ALDERLEY_REJECTING.has(status)) return { outcome: "rejected", status, message };
    if (ALDERLEY_CONFIGURATION.has(status)) return { outcome: "retry", status, message: "The laboratory refused our credentials or address. An operator must check the order configuration." };
    return { outcome: "retry", status, message: status >= 400 && status < 500 ? "The laboratory could not take the order right now." : message };
  },
});

/** One order transport per laboratory: how to build its order, address and authenticate the request, and read its answer. */
export const ORDER_TRANSPORTS = Object.freeze({ alderley: alderleyOrderTransport });

const OUTCOMES = new Set(["accepted", "duplicate", "rejected", "retry"]);
/**
 * Whatever a transport returns, only a bounded answer leaves the sender: a known outcome, an integer status or
 * null, a short printable message and a short identifier. A transport cannot put the vendor's body, or the
 * patient details echoed in it, into a record or the athlete's response (QA F3).
 */
function boundedAnswer(answer, status) {
  if (!OUTCOMES.has(answer?.outcome)) return { outcome: "retry", status, message: "The laboratory's answer could not be read." };
  const text = typeof answer.message === "string" ? answer.message.replace(/[^\x20-\x7E]/g, "").slice(0, 200) : "";
  const bounded = { outcome: answer.outcome, status: Number.isInteger(answer.status) ? answer.status : status, message: text };
  if (answer.outcome === "accepted") bounded.vendorSampleId = typeof answer.vendorSampleId === "string" ? answer.vendorSampleId.replace(/[^\x20-\x7E]/g, "").slice(0, 64) : null;
  return bounded;
}
function validTransport(transport) {
  return typeof transport?.payload === "function" && typeof transport.request === "function" && typeof transport.classify === "function";
}

/**
 * Sends one order to one laboratory and returns the classified answer: `accepted`, `duplicate`, `rejected`
 * or `retry` (timeout, network and unknown statuses say nothing about whether the order arrived). Every
 * configured laboratory must have a transport; a laboratory without one cannot be configured at all.
 */
export function createOrderSender({ config, fetchImpl = globalThis.fetch, timeoutMs = 8000, transports = ORDER_TRANSPORTS } = {}) {
  if (!config || typeof config !== "object" || typeof fetchImpl !== "function" ||
      !Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60000 || !transports || typeof transports !== "object") throw new TypeError("Invalid order sender configuration.");
  const labs = Object.freeze({ ...config });
  for (const [labId, lab] of Object.entries(labs)) {
    if (!LAB_IDENTIFIER.test(labId) || lab?.labId !== labId || !LAB_IDENTIFIER.test(lab.integrationId ?? "") || !validTransport(transports[labId])) {
      throw new TypeError(`No order transport for laboratory "${labId}".`);
    }
  }
  return Object.freeze({
    labIds: () => Object.keys(labs),
    configured: labId => Object.hasOwn(labs, labId),
    samplePrefix: labId => labs[labId]?.samplePrefix ?? null,
    integrationId: labId => labs[labId]?.integrationId ?? null,
    payload(labId, order) {
      if (!Object.hasOwn(labs, labId)) throw new TypeError("Laboratory ordering is not configured.");
      return transports[labId].payload(order);
    },
    async send(labId, payload, { signal } = {}) {
      const lab = labs[labId];
      if (!lab) return { outcome: "retry", status: null, message: "Laboratory ordering is not configured." };
      const transport = transports[labId];
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = () => controller.abort();
      signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const { url, headers, body } = transport.request(lab, payload);
        const response = await fetchImpl(url, { method: "POST", redirect: "error", signal: controller.signal, headers, body });
        const status = Number(response.status);
        let answerBody = null;
        try { answerBody = JSON.parse((await response.text()).slice(0, 4096)); } catch { answerBody = null; }
        return boundedAnswer(transport.classify(status, answerBody), status);
      } catch {
        // The failure text could name the host or the request; neither belongs in a record. The class is enough.
        return { outcome: "retry", status: null, message: controller.signal.aborted ? "The laboratory did not answer in time." : "The laboratory could not be reached." };
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
      }
    },
  });
}

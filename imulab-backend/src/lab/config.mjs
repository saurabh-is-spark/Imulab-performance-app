import { isPlaceholderSecret } from "./ids.mjs";
import { assertLabTable, KNOWN_LABS } from "./labs.mjs";

const ipv4 = /^(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

/**
 * Callback authentication for each laboratory, from the server environment only. Alderley leaves the method
 * to the customer (vendor answer 4, 2 November 2026); IMULAB requires a shared secret header and, where
 * configured, the vendor's sending address. A laboratory with no valid configuration is unavailable, never open.
 * Each laboratory in the table reads `<PREFIX>_WEBHOOK_SECRET` and `<PREFIX>_CALLBACK_IPS`.
 */
export function readLabIntegrations(environment = process.env, labs = KNOWN_LABS) {
  const integrations = {};
  for (const lab of assertLabTable(labs)) {
    const secret = String(environment[`${lab.envPrefix}_WEBHOOK_SECRET`] ?? "").trim();
    const allowedIps = String(environment[`${lab.envPrefix}_CALLBACK_IPS`] ?? "").split(",").map(entry => entry.trim()).filter(Boolean);
    if (allowedIps.some(entry => !ipv4.test(entry))) throw new TypeError(`${lab.envPrefix}_CALLBACK_IPS must list IPv4 addresses.`);
    const configured = !isPlaceholderSecret(secret) && secret.length >= 32 && secret.length <= 512;
    if (configured) integrations[lab.labId] = Object.freeze({ labId: lab.labId, integrationId: lab.integrationId, secret, allowedIps: Object.freeze(allowedIps) });
  }
  return Object.freeze(integrations);
}

/**
 * CORE-06: every route the application server will answer, classified. Anything not listed is not found.
 *
 * - public: no credential; only health.
 * - protected: a verified session and a registered policy for the operation; the handler then checks the resource.
 * - service: a verified integration credential, never a user credential.
 * - unavailable: a route the prototype or client knows, whose runtime is not accepted yet. It answers
 *   503 CAPABILITY_UNAVAILABLE for everyone, so a client can tell "not built" from "not allowed", and no
 *   prototype handler can be reached through it. Each names the ticket that will replace it.
 */
export const routeTable = Object.freeze([
  { pattern: "/health", methods: ["GET"], kind: "public", handler: "session", group: "health" },
  { pattern: "/auth/session", methods: ["GET", "POST"], kind: "protected", handler: "session", group: "auth" },
  { pattern: "/auth/logout", methods: ["POST"], kind: "protected", handler: "session", group: "auth" },
  { pattern: "/profile", methods: ["GET", "PUT"], kind: "protected", handler: "profile", group: "standard" },
  { pattern: "/clients/:clientId/panels", methods: ["GET"], kind: "protected", handler: "blood", group: "standard" },
  { pattern: "/clients/:clientId/panels/:panelId", methods: ["GET"], kind: "protected", handler: "blood", group: "standard" },
  { pattern: "/clients/:clientId/orders", methods: ["GET", "POST"], kind: "protected", handler: "orders", group: "standard" },
  { pattern: "/integrations/:labId/webhooks/results", methods: ["POST"], kind: "service", handler: "lab", group: "standard" },
  { pattern: "/integrations/:labId/webhooks/status", methods: ["POST"], kind: "service", handler: "lab", group: "standard" },
  // Known to the client or the prototype, not accepted as runtime. Classified so they cannot be reached by accident.
  { pattern: "/auth/login", methods: ["POST"], kind: "unavailable", ticket: "CORE-05" },
  { pattern: "/users", methods: ["GET"], kind: "unavailable", ticket: "CORE-11" },
  { pattern: "/users/by-email", methods: ["GET"], kind: "unavailable", ticket: "CORE-11" },
  { pattern: "/panels", methods: ["GET"], kind: "unavailable", ticket: "CORE-06" },
  { pattern: "/panels/:panelId", methods: ["GET"], kind: "unavailable", ticket: "CORE-06" },
  // The prototype minted a panel on order. Ordering is truthful at /clients/:clientId/orders (LAB-06); this stays closed.
  { pattern: "/clients/:clientId/panels", methods: ["POST"], kind: "unavailable", ticket: "LAB-06" },
  { pattern: "/clients/:clientId/panels/:panelId/share", methods: ["POST"], kind: "unavailable", ticket: "COACH-03" },
  { pattern: "/clients/:clientId/care-plans", methods: ["GET"], kind: "unavailable", ticket: "COACH-05" },
  { pattern: "/clients/:clientId/care-plans/:planId/response", methods: ["POST"], kind: "unavailable", ticket: "COACH-05" },
  { pattern: "/clients/:clientId/care-plans/:planId/purchase", methods: ["POST"], kind: "unavailable", ticket: "COM-03" },
  { pattern: "/clients/:clientId/product-orders", methods: ["GET"], kind: "unavailable", ticket: "COM-07" },
  { pattern: "/clients/:clientId/partners/:partnerId/consent", methods: ["GET", "PUT", "POST"], kind: "unavailable", ticket: "COACH-03" },
  { pattern: "/clients/:clientId/partners/:partnerId/consent/revoke", methods: ["POST"], kind: "unavailable", ticket: "COACH-03" },
  { pattern: "/clients/:clientId/audit-events", methods: ["GET"], kind: "unavailable", ticket: "CORE-11" },
  { pattern: "/clients/:clientId/ai/summary", methods: ["POST"], kind: "unavailable", ticket: "CORE-12" },
  { pattern: "/clients/:clientId/ai/recommendations", methods: ["POST"], kind: "unavailable", ticket: "CORE-12" },
  { pattern: "/clients/:clientId/ai/qa", methods: ["POST"], kind: "unavailable", ticket: "CORE-12" },
  { pattern: "/clients/:clientId/wearables", methods: ["GET"], kind: "unavailable", ticket: "WEAR-05" },
  { pattern: "/clients/:clientId/wearables/sync-status", methods: ["GET"], kind: "unavailable", ticket: "WEAR-05" },
  { pattern: "/clients/:clientId/wearables/:provider/connect", methods: ["POST"], kind: "unavailable", ticket: "WEAR-02" },
  { pattern: "/clients/:clientId/wearables/:provider/disconnect", methods: ["POST"], kind: "unavailable", ticket: "WEAR-06" },
  { pattern: "/clients/:clientId/wearables/garmin/cycle", methods: ["GET"], kind: "unavailable", ticket: "WEAR-05" },
  { pattern: "/clients/:clientId/wearables/garmin/oauth/start", methods: ["POST"], kind: "unavailable", ticket: "WEAR-02" },
  { pattern: "/clients/:clientId/wearables/garmin/oauth/complete", methods: ["POST"], kind: "unavailable", ticket: "WEAR-02" },
  { pattern: "/clients/link-partner", methods: ["POST"], kind: "unavailable", ticket: "COACH-03" },
  { pattern: "/catalog/products", methods: ["GET"], kind: "unavailable", ticket: "COM-02" },
  { pattern: "/wearables/flags", methods: ["GET"], kind: "unavailable", ticket: "WEAR-05" },
  { pattern: "/wearables/providers", methods: ["GET"], kind: "unavailable", ticket: "WEAR-05" },
  { pattern: "/admin/wearables/clients", methods: ["GET"], kind: "unavailable", ticket: "CORE-11" },
  { pattern: "/partners/:partnerId/clients", methods: ["GET"], kind: "unavailable", ticket: "COACH-04" },
  { pattern: "/partners/:partnerId/metrics", methods: ["GET"], kind: "unavailable", ticket: "COACH-04" },
  { pattern: "/partners/:partnerId/coach-workspace", methods: ["GET"], kind: "unavailable", ticket: "COACH-06" },
  { pattern: "/partners/:partnerId/panels/:panelId", methods: ["GET"], kind: "unavailable", ticket: "COACH-04" },
  { pattern: "/partners/:partnerId/clients/:clientId/panels", methods: ["GET"], kind: "unavailable", ticket: "COACH-04" },
  { pattern: "/partners/:partnerId/clients/:clientId/care-plans", methods: ["GET"], kind: "unavailable", ticket: "COACH-05" },
  { pattern: "/partners/:partnerId/clients/:clientId/care-plans/auto-draft", methods: ["POST"], kind: "unavailable", ticket: "COACH-05" },
  { pattern: "/partners/:partnerId/clients/:clientId/product-orders", methods: ["GET"], kind: "unavailable", ticket: "COM-07" },
  { pattern: "/partners/:partnerId/clients/:clientId/audit-events", methods: ["GET"], kind: "unavailable", ticket: "CORE-11" },
  { pattern: "/integrations/:labId/reconcile", methods: ["POST"], kind: "unavailable", ticket: "LAB-05" },
  { pattern: "/integrations/garmin/oauth/callback", methods: ["GET"], kind: "unavailable", ticket: "WEAR-02" },
  { pattern: "/integrations/garmin/webhooks/ping", methods: ["POST"], kind: "unavailable", ticket: "WEAR-03" },
  { pattern: "/integrations/garmin/webhooks/push", methods: ["POST"], kind: "unavailable", ticket: "WEAR-03" },
]);

const segment = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function compile(pattern) {
  return pattern.split("/").slice(1).map(part => (part.startsWith(":") ? { name: part.slice(1) } : { literal: part }));
}
const compiled = routeTable.map(entry => ({ entry, parts: compile(entry.pattern) }));

/**
 * Matches a request. Literal segments win over parameters at the same position, so "/integrations/garmin/..."
 * is never read as a lab named garmin. Returns the entries for the path and the one for the method.
 */
export function matchRoute(method, pathname) {
  if (typeof pathname !== "string" || !pathname.startsWith("/") || pathname.length > 512) return { found: false };
  const parts = pathname === "/" ? [""] : pathname.slice(1).split("/");
  if (parts.some(part => part === "" || part === "." || part === ".." || !segment.test(part))) return { found: false };
  const candidates = [];
  for (const { entry, parts: shape } of compiled) {
    if (shape.length !== parts.length) continue;
    const params = {};
    let literals = 0;
    let ok = true;
    for (let index = 0; index < shape.length; index += 1) {
      if (shape[index].literal !== undefined) {
        if (shape[index].literal !== parts[index]) { ok = false; break; }
        literals += 1;
      } else params[shape[index].name] = parts[index];
    }
    if (ok) candidates.push({ entry, params, literals });
  }
  if (!candidates.length) return { found: false };
  const best = Math.max(...candidates.map(candidate => candidate.literals));
  const chosen = candidates.filter(candidate => candidate.literals === best);
  const allowed = [...new Set(chosen.flatMap(candidate => candidate.entry.methods))].sort();
  const match = chosen.find(candidate => candidate.entry.methods.includes(method));
  if (match) return { found: true, entry: match.entry, params: match.params, allowed };
  // When every route at this path is unavailable, "not built" is the whole answer; a method list would say nothing true.
  const unavailableOnly = chosen.every(candidate => candidate.entry.kind === "unavailable");
  return { found: true, entry: null, params: {}, allowed, unavailableOnly };
}

/**
 * Admission bucket for a request. Anything that will be refused (unknown path, wrong method, unavailable route)
 * takes the refused bucket: bounded, but separate from sign-in so probing cannot lock athletes out (QA F4).
 */
export const admissionGroup = (method, pathname) => {
  const match = matchRoute(method, pathname);
  return match.found && match.entry && match.entry.kind !== "unavailable" ? match.entry.group ?? "standard" : "refused";
};

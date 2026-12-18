import http from "node:http";
import { createApplicationSession } from "./auth/applicationSession.mjs";
import { createServiceAuthority } from "./auth/serviceAuthority.mjs";
import { createLabIngress } from "./auth/labIngress.mjs";
import { createLabIngestPolicies } from "./auth/labPolicy.mjs";
import { createLabOrderDispatchPolicy } from "./auth/orderPolicy.mjs";
import { createOrderSender } from "./lab/orderTransport.mjs";
import { createLabOrderRoutes } from "./handlers/labOrderRoutes.mjs";
import { createSessionRoutes } from "./handlers/sessionHandlers.mjs";
import { createProfileRoutes } from "./handlers/profileHandlers.mjs";
import { createBloodRoutes } from "./handlers/bloodHandlers.mjs";
import { createLabIngressRoutes } from "./handlers/labIngressHandlers.mjs";
import { createRequestAdmission, createRequestHandler, handleClientError, requestId, sendJson } from "./http.mjs";
import { readAllowedOrigins } from "./env.mjs";
import { matchRoute, admissionGroup } from "./routes/table.mjs";

function refuse(req, res, status, code, message, allowed) {
  res.shouldKeepAlive = false;
  res.setHeader("Connection", "close");
  res.setHeader("Cache-Control", "no-store");
  if (allowed) res.setHeader("Allow", allowed.join(", "));
  sendJson(res, status, { error: { code, message, requestId: requestId(req), retryable: false } });
}

/**
 * The reviewed application server. Every request is matched against the classified route table first:
 * unknown paths are not found, wrong methods are refused, unavailable capabilities are refused for everyone,
 * and only then does a protected or service handler run. Handlers never see an unclassified request.
 */
/**
 * Service policies are keyed by operation name, and every laboratory contributes the same operation names, so
 * they are composed per laboratory: the policy that answers is the one for the acting principal's laboratory,
 * and an actor whose laboratory contributed nothing is refused. Without this, a second laboratory's policies
 * would silently replace the first's.
 */
function policiesByLaboratory(entries) {
  const byOperation = new Map();
  for (const { labId, policies } of entries) {
    for (const [name, policy] of Object.entries(policies)) {
      if (!byOperation.has(name)) byOperation.set(name, new Map());
      byOperation.get(name).set(labId, policy);
    }
  }
  return Object.fromEntries([...byOperation].map(([name, labs]) => [name, input => { const policy = labs.get(input?.actor?.labId); return policy ? policy(input) : false; }]));
}

export function createApplicationServer({ session, allowedOrigins = [] } = {}, dependencies = {}) {
  const { blood: bloodEnabled, lab, ...sessionConfiguration } = session ?? {};
  const origins = readAllowedOrigins({ IMULAB_RUNTIME_MODE: "production", IMULAB_ALLOWED_ORIGINS: JSON.stringify(allowedOrigins) });
  const budgets = sessionConfiguration.budgets;
  // Laboratory work runs as the integration's service principal: inbound callbacks (LAB-04) and outbound orders (LAB-06)
  // share one authority and one fence per laboratory. A substitute transport for the vendor is accepted only in local tests.
  const integrations = lab?.integrations && Object.keys(lab.integrations).length ? lab.integrations : null;
  const orderConfig = lab?.orders?.config && Object.keys(lab.orders.config).length ? lab.orders.config : null;
  if ((lab?.orders?.fetchImpl !== undefined || lab?.orders?.transports !== undefined || lab?.orders?.catalog !== undefined) && sessionConfiguration.source?.mode !== "local-test") {
    throw new TypeError("A substitute order transport is only accepted in local tests.");
  }
  let authority;
  if (integrations || orderConfig) {
    const policies = policiesByLaboratory([
      ...Object.values(integrations ?? {}).map(integration => ({ labId: integration.labId, policies: createLabIngestPolicies({ labId: integration.labId }) })),
      ...Object.values(orderConfig ?? {}).map(entry => ({ labId: entry.labId, policies: createLabOrderDispatchPolicy({ labId: entry.labId }) }))]);
    authority = createServiceAuthority({ pool: sessionConfiguration.pool, source: sessionConfiguration.source, runtimeRole: sessionConfiguration.runtimeRole,
      connectionUser: sessionConfiguration.connectionUser, budgets, policies });
  }
  // The vendor gets at most half the request budget, so a slow laboratory leaves a visible pending order instead of a failed request.
  const orders = orderConfig ? { authority, sender: createOrderSender({ config: orderConfig, timeoutMs: Math.max(1, Math.min(8000, Math.floor(budgets.requestMs / 2))),
    ...(lab.orders.fetchImpl ? { fetchImpl: lab.orders.fetchImpl } : {}), ...(lab.orders.transports ? { transports: lab.orders.transports } : {}) }),
    ...(lab.orders.catalog ? { catalog: lab.orders.catalog } : {}) } : undefined;
  const application = createApplicationSession({ ...sessionConfiguration, ...(bloodEnabled ? { blood: true } : {}), ...(orders ? { orders } : {}) }, dependencies);
  const handlers = {
    session: createSessionRoutes(application, budgets),
    profile: application.profile ? createProfileRoutes(application.profile, budgets) : undefined,
    blood: application.blood ? createBloodRoutes(application.blood, budgets) : undefined,
    orders: application.orders ? createLabOrderRoutes(application.orders, budgets) : undefined,
    lab: integrations ? createLabIngressRoutes(createLabIngress({ authority, integrations }), budgets) : undefined,
  };

  const routes = async (req, res) => {
    const raw = typeof req.url === "string" ? req.url : "";
    const queryAt = raw.indexOf("?");
    const pathname = queryAt === -1 ? raw : raw.slice(0, queryAt);
    const match = matchRoute(req.method, pathname);
    if (!match.found) return refuse(req, res, 404, "NOT_FOUND", "Route not found.");
    if (!match.entry && match.unavailableOnly) return refuse(req, res, 503, "CAPABILITY_UNAVAILABLE", "This capability is not available.");
    if (!match.entry) return refuse(req, res, 405, "METHOD_NOT_ALLOWED", "Method not allowed.", match.allowed);
    const { entry, params } = match;
    if (entry.kind === "unavailable") return refuse(req, res, 503, "CAPABILITY_UNAVAILABLE", "This capability is not available.");
    const handler = handlers[entry.handler];
    if (!handler) return refuse(req, res, 503, "CAPABILITY_UNAVAILABLE", "This capability is not available.");
    if (entry.handler === "session" || entry.handler === "profile") return handler(req, res);
    if (entry.handler === "blood" || entry.handler === "orders") return handler(req, res, { ...params, query: queryAt !== -1 });
    if (entry.handler === "lab") return handler(req, res, { labId: params.labId, kind: pathname.endsWith("/results") ? "results" : "status" });
    return refuse(req, res, 404, "NOT_FOUND", "Route not found.");
  };
  const classify = req => admissionGroup(req.method, typeof req.url === "string" ? req.url.split("?")[0] : "");
  const handler = createRequestHandler(routes, origins, { admission: createRequestAdmission(), classifyRequest: classify });
  const server = http.createServer({ maxHeaderSize: 20480 }, (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    return handler(req, res);
  });
  server.headersTimeout = 5000;
  server.requestTimeout = 15000;
  server.keepAliveTimeout = 5000;
  server.on("clientError", handleClientError);
  return server;
}

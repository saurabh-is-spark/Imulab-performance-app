import { handleAuthLogin, handleGetUserByEmail, handleGetUsersByRole } from "./handlers/authHandlers.mjs";
import {
  handleGarminOAuthBrowserCallback,
  handleGarminOAuthComplete,
  handleGarminOAuthStart,
} from "./handlers/garminAuthHandlers.mjs";
import {
  handleGarminPingWebhook,
  handleGarminPushWebhook,
} from "./handlers/garminWebhookHandlers.mjs";
import {
  handleLabReconcile,
  handleLabResultsWebhook,
  handleLabStatusWebhook,
} from "./handlers/labWebhookHandlers.mjs";
import { handleCreatePanelForClient } from "./handlers/labOrderHandlers.mjs";
import {
  handleGetAllPanels,
  handleGetCarePlans,
  handleGetCatalog,
  handleGetClientPanel,
  handleGetClientPanels,
  handleGetConsent,
  handleGetPanelById,
  handleGetPartnerClientPanels,
  handleGetPartnerClients,
  handleGetPartnerCoachWorkspace,
  handleGetPartnerMetrics,
  handleGetPartnerPanel,
  handleGetProductOrders,
} from "./handlers/panelHandlers.mjs";
import {
  handleGetAdminWearableClients,
  handleGetClientWearables,
  handleGetGarminCycleSummary,
  handleGetWearableFlags,
  handleGetWearableProviders,
  handleGetWearableSyncStatuses,
} from "./handlers/wearableHandlers.mjs";
import {
  pathParts, readJsonBody as readBoundedJsonBody, RequestBodyError,
  sendCorsNoContent, sendError as sendHttpError, sendJson, sendRequestError,
} from "./http.mjs";
import { getDailyOrWeeklySummary, getRecommendations, getQaAnswer } from "./claudeClient.mjs";

function notFound(res) {
  sendHttpError(res, 404, "Route not found.");
}

function methodNotAllowed(res) {
  sendHttpError(res, 405, "Method not allowed.");
}

// Capacity groups use the router's own path normalization, never caller identity.
export function classifyRequestAdmission(req) {
  const { parts } = pathParts(req.url || "/");
  const method = (req.method || "GET").toUpperCase();
  if (method === "GET" && parts.length === 1 && parts[0] === "health") return "health";
  if (method === "POST") {
    if (parts.length === 2 && parts[0] === "auth" && parts[1] === "login") return "auth";
    if (parts.length === 4 && parts[0] === "clients" && parts[2] === "ai" &&
        ["summary", "recommendations", "qa"].includes(parts[3])) return "expensive";
    if (parts.length === 3 && parts[0] === "integrations" && parts[2] === "reconcile") return "expensive";
    if (parts.length === 3 && parts[0] === "clients" && parts[2] === "panels") return "expensive";
  }
  return "standard";
}

export async function routeRequest(req, res) {
  // Legacy domain catches must preserve the original bounded transport failure.
  let bodyFailure;
  const readJsonBody = async (request) => {
    try {
      return await readBoundedJsonBody(request);
    } catch (error) {
      if (error instanceof RequestBodyError) bodyFailure = error;
      throw error;
    }
  };
  const sendError = (response, status, message) => bodyFailure
    ? sendRequestError(req, response, bodyFailure)
    : sendHttpError(response, status, message);
  const { parts, url } = pathParts(req.url || "/");
  const method = (req.method || "GET").toUpperCase();

  if (method === "OPTIONS") {
    sendCorsNoContent(res);
    return;
  }

  if (method === "GET" && parts.length === 1 && parts[0] === "health") {
    sendJson(res, 200, { ok: true, service: "imulab-backend" });
    return;
  }

  if (parts.length === 2 && parts[0] === "auth" && parts[1] === "login") {
    if (method !== "POST") return methodNotAllowed(res);
    return handleAuthLogin({ req, res, readJsonBody, sendJson, sendError });
  }

  if (parts.length === 2 && parts[0] === "users" && parts[1] === "by-email") {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetUserByEmail({ res, url, sendJson });
  }

  if (parts.length === 1 && parts[0] === "users") {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetUsersByRole({ res, url, sendJson });
  }

  if (parts.length === 1 && parts[0] === "panels") {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetAllPanels({ res, url, sendJson });
  }

  if (parts.length === 2 && parts[0] === "panels") {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetPanelById({ res, panelId: parts[1], sendJson });
  }

  if (parts.length === 2 && parts[0] === "catalog" && parts[1] === "products") {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetCatalog({ res, sendJson });
  }

  if (parts.length === 2 && parts[0] === "wearables" && parts[1] === "flags") {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetWearableFlags({ res, sendJson });
  }

  if (parts.length === 2 && parts[0] === "wearables" && parts[1] === "providers") {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetWearableProviders({ res, sendJson });
  }

  if (
    parts.length === 3 &&
    parts[0] === "admin" &&
    parts[1] === "wearables" &&
    parts[2] === "clients"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetAdminWearableClients({ res, sendJson });
  }

  if (
    parts.length === 3 &&
    parts[0] === "clients" &&
    parts[2] === "panels"
  ) {
    if (method === "GET") return handleGetClientPanels({ res, clientId: parts[1], sendJson });
    if (method === "POST") {
      return handleCreatePanelForClient({
        req,
        res,
        clientId: parts[1],
        readJsonBody,
        sendJson,
        sendError,
      });
    }
    return methodNotAllowed(res);
  }

  if (
    parts.length === 4 &&
    parts[0] === "clients" &&
    parts[2] === "panels"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetClientPanel({
      res,
      clientId: parts[1],
      panelId: parts[3],
      sendJson,
    });
  }

  if (
    parts.length === 3 &&
    parts[0] === "clients" &&
    parts[2] === "care-plans"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetCarePlans({ res, sendJson });
  }

  if (
    parts.length === 3 &&
    parts[0] === "clients" &&
    parts[2] === "product-orders"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetProductOrders({ res, sendJson });
  }

  if (
    parts.length === 5 &&
    parts[0] === "clients" &&
    parts[2] === "partners" &&
    parts[4] === "consent"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetConsent({
      res,
      clientId: parts[1],
      partnerId: parts[3],
      sendJson,
    });
  }

  if (
    parts.length === 3 &&
    parts[0] === "partners" &&
    parts[2] === "clients"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetPartnerClients({ res, partnerId: parts[1], sendJson });
  }

  if (
    parts.length === 3 &&
    parts[0] === "partners" &&
    parts[2] === "metrics"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetPartnerMetrics({ res, partnerId: parts[1], sendJson });
  }

  if (
    parts.length === 3 &&
    parts[0] === "partners" &&
    parts[2] === "coach-workspace"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetPartnerCoachWorkspace({ res, partnerId: parts[1], sendJson });
  }

  if (
    parts.length === 5 &&
    parts[0] === "partners" &&
    parts[2] === "clients" &&
    parts[4] === "panels"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetPartnerClientPanels({
      res,
      partnerId: parts[1],
      clientId: parts[3],
      sendJson,
    });
  }

  if (
    parts.length === 5 &&
    parts[0] === "partners" &&
    parts[2] === "clients" &&
    parts[4] === "care-plans"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetCarePlans({ res, sendJson });
  }

  if (
    parts.length === 5 &&
    parts[0] === "partners" &&
    parts[2] === "clients" &&
    parts[4] === "product-orders"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetProductOrders({ res, sendJson });
  }

  if (
    parts.length === 4 &&
    parts[0] === "partners" &&
    parts[2] === "panels"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetPartnerPanel({
      res,
      partnerId: parts[1],
      panelId: parts[3],
      sendJson,
    });
  }

  if (
    parts.length === 4 &&
    parts[0] === "integrations" &&
    parts[2] === "webhooks" &&
    parts[3] === "results"
  ) {
    if (method !== "POST") return methodNotAllowed(res);
    return handleLabResultsWebhook({
      req,
      res,
      labId: parts[1],
      readJsonBody,
      sendJson,
      sendError,
    });
  }

  if (
    parts.length === 4 &&
    parts[0] === "integrations" &&
    parts[2] === "webhooks" &&
    parts[3] === "status"
  ) {
    if (method !== "POST") return methodNotAllowed(res);
    return handleLabStatusWebhook({
      req,
      res,
      labId: parts[1],
      readJsonBody,
      sendJson,
      sendError,
    });
  }

  if (
    parts.length === 3 &&
    parts[0] === "integrations" &&
    parts[2] === "reconcile"
  ) {
    if (method !== "POST") return methodNotAllowed(res);
    return handleLabReconcile({
      req,
      res,
      labId: parts[1],
      readJsonBody,
      sendJson,
      sendError,
    });
  }

  if (
    parts.length === 4 &&
    parts[0] === "clients" &&
    parts[2] === "ai" &&
    parts[3] === "summary"
  ) {
    if (method !== "POST") return methodNotAllowed(res);
    try {
      const body = await readJsonBody(req);
      const { period, metrics } = body || {};
      const summary = await getDailyOrWeeklySummary({
        period,
        clientId: parts[1],
        metrics,
      });
      return sendJson(res, 200, { summary });
    } catch (error) {
      return sendRequestError(req, res, error);
    }
  }

  if (
    parts.length === 4 &&
    parts[0] === "clients" &&
    parts[2] === "ai" &&
    parts[3] === "recommendations"
  ) {
    if (method !== "POST") return methodNotAllowed(res);
    try {
      const body = await readJsonBody(req);
      const { period, metrics } = body || {};
      const recommendations = await getRecommendations({
        period,
        clientId: parts[1],
        metrics,
      });
      return sendJson(res, 200, { recommendations });
    } catch (error) {
      return sendRequestError(req, res, error);
    }
  }

  if (
    parts.length === 4 &&
    parts[0] === "clients" &&
    parts[2] === "ai" &&
    parts[3] === "qa"
  ) {
    if (method !== "POST") return methodNotAllowed(res);
    try {
      const body = await readJsonBody(req);
      const { metrics, question } = body || {};
      const answer = await getQaAnswer({
        clientId: parts[1],
        metrics,
        question,
      });
      return sendJson(res, 200, { answer });
    } catch (error) {
      return sendRequestError(req, res, error);
    }
  }

  if (
    parts.length === 6 &&
    parts[0] === "clients" &&
    parts[2] === "wearables" &&
    parts[3] === "garmin" &&
    parts[4] === "oauth" &&
    parts[5] === "start"
  ) {
    if (method !== "POST") return methodNotAllowed(res);
    return handleGarminOAuthStart({
      req,
      res,
      clientId: parts[1],
      readJsonBody,
      sendJson,
      sendError,
    });
  }

  if (
    parts.length === 6 &&
    parts[0] === "clients" &&
    parts[2] === "wearables" &&
    parts[3] === "garmin" &&
    parts[4] === "oauth" &&
    parts[5] === "complete"
  ) {
    if (method !== "POST") return methodNotAllowed(res);
    return handleGarminOAuthComplete({
      req,
      res,
      clientId: parts[1],
      readJsonBody,
      sendJson,
      sendError,
    });
  }

  if (
    parts.length === 4 &&
    parts[0] === "integrations" &&
    parts[1] === "garmin" &&
    parts[2] === "oauth" &&
    parts[3] === "callback"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGarminOAuthBrowserCallback({ req, res, sendError });
  }

  if (
    parts.length === 4 &&
    parts[0] === "integrations" &&
    parts[1] === "garmin" &&
    parts[2] === "webhooks" &&
    parts[3] === "ping"
  ) {
    if (method !== "POST") return methodNotAllowed(res);
    return handleGarminPingWebhook({ req, res, readJsonBody, sendJson, sendError });
  }

  if (
    parts.length === 4 &&
    parts[0] === "integrations" &&
    parts[1] === "garmin" &&
    parts[2] === "webhooks" &&
    parts[3] === "push"
  ) {
    if (method !== "POST") return methodNotAllowed(res);
    return handleGarminPushWebhook({ req, res, readJsonBody, sendJson, sendError });
  }

  if (
    parts.length === 5 &&
    parts[0] === "clients" &&
    parts[2] === "wearables" &&
    parts[3] === "garmin" &&
    parts[4] === "cycle"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetGarminCycleSummary({ res, clientId: parts[1], sendJson });
  }

  if (
    parts.length === 4 &&
    parts[0] === "clients" &&
    parts[2] === "wearables" &&
    parts[3] === "sync-status"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetWearableSyncStatuses({ res, clientId: parts[1], sendJson });
  }

  if (
    parts.length === 3 &&
    parts[0] === "clients" &&
    parts[2] === "wearables"
  ) {
    if (method !== "GET") return methodNotAllowed(res);
    return handleGetClientWearables({ res, clientId: parts[1], sendJson });
  }

  return notFound(res);
}

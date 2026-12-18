import { findConsent, findUserById, getStore } from "../lab/db.mjs";
import {
  getPanelBySampleId,
  getPanelForClient,
  listPanelsForClient,
} from "../lab/mapToPanel.mjs";

function isConsentActive(consent) {
  if (!consent) return false;
  if (consent.revokedAt) return false;
  if (consent.expiresAt && new Date(consent.expiresAt).getTime() <= Date.now()) return false;
  return true;
}

function markerAllowedByScope(marker, scope) {
  if (!scope || scope.mode === "none") return false;
  if (scope.mode === "full_panel") return true;
  if (scope.mode === "systems") {
    const systems = new Set((scope.systems ?? []).map((entry) => String(entry).toLowerCase()));
    return systems.has(String(marker.system || "").toLowerCase());
  }
  const markerIds = new Set((scope.markerIds ?? []).map((entry) => String(entry).toLowerCase()));
  const markerNames = new Set((scope.markerNames ?? []).map((entry) => String(entry).toLowerCase()));
  const markerKeys = new Set((scope.markerKeys ?? []).map((entry) => String(entry).toLowerCase()));
  return (
    markerIds.has(String(marker.id).toLowerCase()) ||
    markerNames.has(String(marker.name).toLowerCase()) ||
    markerKeys.has(String(marker.key || "").toLowerCase())
  );
}

function filterPanelByScope(panel, scope) {
  if (!scope || scope.mode === "none") {
    return { ...panel, markers: [] };
  }
  return {
    ...panel,
    markers: panel.markers.filter((marker) => markerAllowedByScope(marker, scope)),
  };
}

export function handleGetClientPanels({ res, clientId, sendJson }) {
  sendJson(res, 200, listPanelsForClient(clientId));
}

export function handleGetClientPanel({ res, clientId, panelId, sendJson }) {
  sendJson(res, 200, getPanelForClient(panelId, clientId));
}

export function handleGetPanelById({ res, panelId, sendJson }) {
  sendJson(res, 200, getPanelBySampleId(panelId));
}

export function handleGetAllPanels({ res, url, sendJson }) {
  const clientId = url.searchParams.get("clientId");
  if (clientId) {
    sendJson(res, 200, listPanelsForClient(clientId));
    return;
  }
  const panels = getStore().samples.flatMap((sample) => {
    const panel = getPanelBySampleId(sample.id);
    return panel ? [panel] : [];
  });
  sendJson(res, 200, panels);
}

export function handleGetPartnerClientPanels({ res, partnerId, clientId, sendJson }) {
  const consent = findConsent(clientId, partnerId);
  if (!isConsentActive(consent) || consent.scope?.mode === "none") {
    sendJson(res, 200, []);
    return;
  }
  const panels = listPanelsForClient(clientId).map((panel) => filterPanelByScope(panel, consent.scope));
  sendJson(res, 200, panels.filter((panel) => panel.markers.length > 0));
}

export function handleGetPartnerPanel({ res, partnerId, panelId, sendJson }) {
  const panel = getPanelBySampleId(panelId);
  if (!panel) {
    sendJson(res, 200, null);
    return;
  }
  const consent = findConsent(panel.clientId, partnerId);
  if (!isConsentActive(consent) || consent.scope?.mode === "none") {
    sendJson(res, 200, null);
    return;
  }
  sendJson(res, 200, filterPanelByScope(panel, consent.scope));
}

export function handleGetPartnerClients({ res, sendJson }) {
  // Re-enable only behind trusted actor/resource policy, with an allowlisted DTO.
  sendJson(res, 403, { error: "User lookup is unavailable." });
}

export function handleGetPartnerMetrics({ res, partnerId, sendJson }) {
  const clientIds = getStore()
    .users.filter((user) => user.role === "client" && user.linkedPartnerId === partnerId)
    .map((user) => user.id);
  const panels = clientIds.flatMap((clientId) => listPanelsForClient(clientId));
  sendJson(res, 200, {
    clientCount: clientIds.length,
    totalPanels: panels.length,
    totalRevenue: 0,
    commissionEarned: 0,
  });
}

export function handleGetConsent({ res, clientId, partnerId, sendJson }) {
  sendJson(res, 200, findConsent(clientId, partnerId));
}

export function handleGetCarePlans({ res, sendJson }) {
  sendJson(res, 200, []);
}

export function handleGetCatalog({ res, sendJson }) {
  sendJson(res, 200, []);
}

export function handleGetProductOrders({ res, sendJson }) {
  sendJson(res, 200, []);
}

export function handleGetPartnerCoachWorkspace({ res, partnerId, sendJson }) {
  const partner = findUserById(partnerId);
  if (!partner || partner.role !== "partner") {
    sendJson(res, 200, null);
    return;
  }

  const now = new Date().toISOString();
  const slug = String(partner.name || "partner")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "partner";

  sendJson(res, 200, {
    profile: {
      partnerId,
      displayName: partner.name,
      roleTitle: "Performance Coach",
      companyName: "IMULAB",
      bio: "",
      photoUrl: "",
      specialties: [],
      socialLinks: {},
    },
    directoryProfile: {
      partnerId,
      slug,
      displayName: partner.name,
      roleTitle: "Performance Coach",
      headline: partner.name,
      bio: "",
      photoUrl: "",
      searchableLocations: [],
      specialties: [],
      consultationModes: ["online"],
      socialLinks: {},
      appProfilePath: `/partners/${partnerId}`,
      status: "draft",
      targetSite: "next_website_build",
      payloadVersion: 1,
      sourceProfileUpdatedAt: now,
    },
    subscription: {
      partnerId,
      planId: "starter",
      status: "active",
      startedAt: now,
    },
    plans: [],
    capabilities: {
      ownSupplementSuppliers: false,
      sellOnlineCoachingPlans: false,
      customCheckoutBranding: false,
      advancedClientAutomation: false,
    },
  });
}

export function handleLinkPartner({ req: _req, res, sendJson }) {
  sendJson(res, 200, false);
}

export function clientExists(clientId) {
  const user = findUserById(clientId);
  return Boolean(user && user.role === "client");
}

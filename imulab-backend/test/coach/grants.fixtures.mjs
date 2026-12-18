export const fixtureStage = "SUPERSEDED_DRAFT_NOT_DRIVER_INPUT";

export const clock = {
  before: "2026-09-17T12:00:00.000Z",
  now: "2026-09-18T12:00:00.000Z",
  after: "2026-09-19T12:00:00.000Z",
};

export const resources = ["blood", "wearable", "plan", "mental"];

export const actors = {
  athleteA: { subjectId: "fixture-subject-athlete-a", clientId: "fixture-athlete-a", role: "client", capabilities: [] },
  athleteB: { subjectId: "fixture-subject-athlete-b", clientId: "fixture-athlete-b", role: "client", capabilities: [] },
  coachA: { subjectId: "fixture-coach-a", role: "partner", capabilities: ["coach"] },
  coachB: { subjectId: "fixture-coach-b", role: "partner", capabilities: ["coach"] },
  expert: { subjectId: "fixture-expert", role: "partner", capabilities: ["expert"] },
  rosterAdmin: { subjectId: "fixture-admin", role: "admin", capabilities: ["roster:assign"] },
  anonymous: null,
};

const requestedRelationship = {
  id: "fixture-relationship",
  athleteId: actors.athleteA.clientId,
  recipientId: actors.coachA.subjectId,
  state: "request",
  version: 1,
  requestedBy: actors.coachA.subjectId,
  requestedAt: clock.before,
};

const approvedRelationship = {
  ...requestedRelationship,
  state: "approved",
  version: 2,
  decidedBy: actors.athleteA.subjectId,
  decidedAt: clock.before,
};

export const relationships = {
  requested: requestedRelationship,
  approved: approvedRelationship,
  rejected: { ...approvedRelationship, state: "rejected" },
  revoked: {
    ...approvedRelationship,
    state: "revoked",
    version: 3,
    revokedBy: actors.athleteA.subjectId,
    revokedAt: clock.now,
  },
  expiresNow: { ...approvedRelationship, expiresAt: clock.now },
};

function grant(id, resource, scope, overrides = {}) {
  return {
    id: `fixture-grant-${id}`,
    relationshipId: approvedRelationship.id,
    athleteId: actors.athleteA.clientId,
    recipientId: actors.coachA.subjectId,
    state: "approved",
    version: 1,
    action: "read",
    resource,
    scope,
    approvedBy: actors.athleteA.subjectId,
    approvedAt: clock.before,
    expiresAt: clock.after,
    ...overrides,
  };
}

export const panels = {
  panelA: {
    id: "fixture-panel-a",
    athleteId: actors.athleteA.clientId,
    markers: [
      { id: "fixture-ferritin-a", key: "ferritin", system: "iron" },
      { id: "fixture-haemoglobin-a", key: "haemoglobin", system: "blood_count" },
      { id: "fixture-b12-total-a", key: "b12_total", system: "vitamins" },
      { id: "fixture-b12-active-a", key: "b12_active", system: "vitamins" },
      { id: "fixture-unknown-a", key: "unknown" },
    ],
  },
  panelA2: {
    id: "fixture-panel-a2",
    athleteId: actors.athleteA.clientId,
    markers: [{ id: "fixture-ferritin-a2", key: "ferritin", system: "iron" }],
  },
  panelB: {
    id: "fixture-panel-b",
    athleteId: actors.athleteB.clientId,
    markers: [{ id: "fixture-ferritin-b", key: "ferritin", system: "iron" }],
  },
};

export const grants = {
  blood: grant("blood", "blood", { mode: "full_panel" }),
  wearable: grant("wearable", "wearable", { metricKeys: ["sleep_duration"] }),
  plan: grant("plan", "plan", { planIds: ["fixture-plan-a"] }),
  mental: grant("mental", "mental", { fields: ["programme_completion"] }),
  bloodPanel: grant("blood-panel", "blood", { mode: "full_panel", panelId: panels.panelA.id }),
  bloodMarkers: grant("blood-markers", "blood", { mode: "markers", markerIds: ["fixture-ferritin-a"] }),
  bloodKeys: grant("blood-keys", "blood", { mode: "markers", markerKeys: ["b12_total"] }),
  bloodSystems: grant("blood-systems", "blood", { mode: "systems", systems: ["iron"] }),
  bloodPanelMarkers: grant("blood-panel-markers", "blood", {
    mode: "markers", panelId: panels.panelA.id, markerKeys: ["ferritin"],
  }),
  bloodEmptyMarkers: grant("blood-empty-markers", "blood", { mode: "markers", markerIds: [] }),
  bloodEmptySystems: grant("blood-empty-systems", "blood", { mode: "systems", systems: [] }),
  bloodUnknownSystem: grant("blood-unknown-system", "blood", { mode: "systems", systems: ["unknown"] }),
  bloodAmbiguousName: grant("blood-ambiguous-name", "blood", { mode: "markers", markerNames: ["B12"] }),
  bloodNone: grant("blood-none", "blood", { mode: "none" }),
  bloodExpiresNow: grant("blood-expires-now", "blood", { mode: "full_panel" }, { expiresAt: clock.now }),
  bloodFuture: grant("blood-future", "blood", { mode: "full_panel" }, { approvedAt: clock.after }),
  bloodInvalidExpiry: grant("blood-invalid-expiry", "blood", { mode: "full_panel" }, { expiresAt: "invalid" }),
  bloodRevoked: grant("blood-revoked", "blood", { mode: "full_panel" }, {
    state: "revoked", version: 2, revokedBy: actors.athleteA.subjectId, revokedAt: clock.now,
  }),
};

const bloodResource = { kind: "blood", athleteId: actors.athleteA.clientId, panelId: panels.panelA.id };

function read(id, overrides, allowed, reason, selected = []) {
  return {
    id,
    at: clock.now,
    actor: "coachA",
    relationship: "approved",
    grantRefs: [],
    action: "read",
    resource: bloodResource,
    ...overrides,
    expected: { decision: allowed ? "allow" : "deny", reason, selected },
  };
}

const resourceRequests = {
  blood: bloodResource,
  wearable: { kind: "wearable", athleteId: actors.athleteA.clientId, metricKeys: ["sleep_duration", "hrv", "cycle"] },
  plan: { kind: "plan", athleteId: actors.athleteA.clientId, planId: "fixture-plan-a", includeEvidence: true },
  mental: { kind: "mental", athleteId: actors.athleteA.clientId, fields: ["programme_completion", "raw_check_in"] },
};

const allowedSelections = {
  blood: panels.panelA.markers.map((marker) => marker.id),
  wearable: ["sleep_duration"],
  plan: ["fixture-plan-a"],
  mental: ["programme_completion"],
};

export const readCases = [
  ...resources.flatMap((grantedResource) => resources.map((requestedResource) => read(
    `independent-${grantedResource}-to-${requestedResource}`,
    { grantRefs: [grantedResource], resource: resourceRequests[requestedResource] },
    grantedResource === requestedResource,
    grantedResource === requestedResource ? "selected-scope-only" : "missing-resource-grant",
    grantedResource === requestedResource ? allowedSelections[requestedResource] : [],
  ))),
  ...resources.map((resource) => read(`roster-only-${resource}`, {
    relationship: null, context: { rosterMember: true }, resource: resourceRequests[resource],
  }, false, "missing-relationship-and-grant")),
  ...resources.map((resource) => read(`booking-only-${resource}`, {
    actor: "expert", relationship: null,
    context: { booking: "confirmed", entitlement: "paid" }, resource: resourceRequests[resource],
  }, false, "booking-is-not-data-consent")),
  ...["requested", "rejected", "revoked", "expiresNow"].map((relationship) => read(
    `relationship-${relationship}`, { relationship, grantRefs: ["blood"] }, false, "inactive-relationship",
  )),
  read("approved-relationship-only", {}, false, "missing-resource-grant"),
  ...["anonymous", "coachB", "expert", "athleteB", "rosterAdmin"].map((actor) => read(
    `wrong-actor-${actor}`, { actor, grantRefs: ["blood"] }, false, "actor-not-authorized-recipient",
  )),
  read("forged-body-actor", {
    actor: "coachB", grantRefs: ["blood"], context: { claimedActorId: actors.coachA.subjectId },
  }, false, "ignore-body-actor"),
  read("different-athlete", {
    grantRefs: ["blood"], resource: { kind: "blood", athleteId: actors.athleteB.clientId, panelId: panels.panelB.id },
  }, false, "athlete-mismatch"),
  read("marker-ids", { grantRefs: ["bloodMarkers"] }, true, "selected-markers", ["fixture-ferritin-a"]),
  read("marker-id-does-not-follow-name", {
    grantRefs: ["bloodMarkers"], resource: { ...bloodResource, panelId: panels.panelA2.id },
  }, false, "marker-id-mismatch"),
  read("distinct-b12-analytes", { grantRefs: ["bloodKeys"] }, true, "canonical-key-only", ["fixture-b12-total-a"]),
  read("system-filter", { grantRefs: ["bloodSystems"] }, true, "canonical-system-only", ["fixture-ferritin-a"]),
  read("panel-full", { grantRefs: ["bloodPanel"] }, true, "selected-panel-only", allowedSelections.blood),
  read("panel-markers", { grantRefs: ["bloodPanelMarkers"] }, true, "panel-and-marker-intersection", ["fixture-ferritin-a"]),
  ...["bloodPanel", "bloodPanelMarkers"].map((grantRef) => read(`other-panel-${grantRef}`, {
    grantRefs: [grantRef], resource: { ...bloodResource, panelId: panels.panelA2.id },
  }, false, "panel-mismatch")),
  ...["bloodEmptyMarkers", "bloodEmptySystems", "bloodUnknownSystem", "bloodAmbiguousName", "bloodNone"].map((grantRef) => read(
    `unresolved-scope-${grantRef}`, { grantRefs: [grantRef] }, false, "no-resolved-markers",
  )),
  read("expiry-before-boundary", { at: "2026-09-18T11:59:59.999Z", grantRefs: ["bloodExpiresNow"] }, true, "not-yet-expired", allowedSelections.blood),
  read("expiry-at-boundary", { grantRefs: ["bloodExpiresNow"] }, false, "expired"),
  read("expiry-after-boundary", { at: clock.after, grantRefs: ["bloodExpiresNow"] }, false, "expired"),
  read("future-grant", { grantRefs: ["bloodFuture"] }, false, "not-yet-approved"),
  read("invalid-expiry", { grantRefs: ["bloodInvalidExpiry"] }, false, "invalid-validity"),
  read("revoked-blood", { grantRefs: ["bloodRevoked", "plan"] }, false, "revoked"),
  read("plan-survives-blood-revoke", { grantRefs: ["bloodRevoked", "plan"], resource: resourceRequests.plan }, true, "plan-without-blood-evidence", ["fixture-plan-a"]),
  read("plan-survives-blood-expiry", { grantRefs: ["bloodExpiresNow", "plan"], resource: resourceRequests.plan }, true, "plan-without-blood-evidence", ["fixture-plan-a"]),
  read("none-does-not-grant-plan", { grantRefs: ["bloodNone"], resource: resourceRequests.plan }, false, "missing-resource-grant"),
  read("ungranted-plan-id", { grantRefs: ["plan"], resource: { ...resourceRequests.plan, planId: "fixture-plan-other" } }, false, "plan-mismatch"),
  read("read-is-not-plan-edit", { action: "edit", grantRefs: ["plan"], resource: resourceRequests.plan }, false, "action-not-granted"),
  ...["list", "direct", "global", "export", "ai-context", "aggregate"].map((surface) => read(
    `revoked-surface-${surface}`, { grantRefs: ["bloodRevoked"], context: { surface } }, false, "revoked-on-every-read",
  )),
  ...resources.map((resource) => read(`relationship-revoke-${resource}`, {
    relationship: "revoked", grantRefs: resources, resource: resourceRequests[resource],
  }, false, "relationship-revoked")),
];

function mutation(id, actor, relationship, command, expected, overrides = {}) {
  return { id, at: clock.now, actor, relationship, command, expected, ...overrides };
}

export const mutationCases = [
  mutation("athlete-requests", "athleteA", null, "request", { decision: "allow", state: "request", grantRefs: [] }),
  mutation("coach-requests", "coachA", null, "request", { decision: "allow", state: "request", grantRefs: [] }),
  mutation("owner-approves", "athleteA", "requested", "approve", { decision: "allow", state: "approved", grantRefs: [] }),
  mutation("owner-rejects", "athleteA", "requested", "reject", { decision: "allow", state: "rejected", grantRefs: [] }),
  mutation("owner-revokes", "athleteA", "approved", "revoke", { decision: "allow", state: "revoked", grantRefs: [] }),
  mutation("recipient-relinquishes", "coachA", "approved", "revoke", { decision: "allow", state: "revoked", grantRefs: [] }),
  ...["coachA", "coachB", "expert", "athleteB", "rosterAdmin", "anonymous"].map((actor) => mutation(
    `cannot-self-approve-${actor}`, actor, "requested", "approve", { decision: "deny", state: "request", grantRefs: [] },
  )),
  ...resources.map((resource) => mutation(`owner-grants-${resource}`, "athleteA", "approved", "grant", {
    decision: "allow", state: "approved", grantRefs: [resource],
  }, { resource })),
  ...resources.map((resource) => mutation(`coach-cannot-grant-${resource}`, "coachA", "approved", "grant", {
    decision: "deny", state: "approved", grantRefs: [],
  }, { resource })),
  ...["rejected", "revoked"].map((relationship) => mutation(`terminal-${relationship}`, "athleteA", relationship, "approve", {
    decision: "deny", state: relationships[relationship].state, grantRefs: [],
  })),
  mutation("stale-grant-version", "athleteA", "approved", "grant", {
    decision: "conflict", state: "approved", grantRefs: [],
  }, { expectedVersion: 1 }),
  mutation("repeat-revoke", "athleteA", "revoked", "revoke", {
    decision: "idempotent", state: "revoked", grantRefs: [], auditEventsAdded: 0,
  }, { idempotencyKey: "fixture-revoke-once", repeat: true }),
  mutation("replayed-approval-after-revoke", "athleteA", "revoked", "approve", {
    decision: "deny", state: "revoked", grantRefs: [],
  }, { idempotencyKey: "fixture-old-approval", expectedVersion: 1 }),
];

export const revokeSequence = {
  actor: "coachA",
  athleteId: actors.athleteA.clientId,
  steps: [
    { event: "read", grantVersion: 1, expectedVisibleMarkerIds: ["fixture-ferritin-a"] },
    { event: "athlete-revokes", grantVersion: 2, expectedVisibleMarkerIds: [] },
    { event: "stale-inflight-response", grantVersion: 1, expectedVisibleMarkerIds: [] },
    { event: "reopen-cached-screen", grantVersion: 1, expectedVisibleMarkerIds: [] },
    { event: "new-export", grantVersion: 2, expectedVisibleMarkerIds: [] },
  ],
};

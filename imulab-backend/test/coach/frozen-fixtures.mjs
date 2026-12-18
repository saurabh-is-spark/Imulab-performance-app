import { readFileSync } from "node:fs";
import { materialize } from "../../../docs/technical-lead/sprint/checks/validate-contract-fixtures.mjs";

const sprintRoot = new URL("../../../docs/technical-lead/sprint/", import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, sprintRoot), "utf8"));
const original = read("contract-fixtures.json");
const supplemental = read("contract-review-cases.json");

export const contractVersion = "1.0.0";
export const fixtureSchemaVersion = "fixture-input-v1";
export const freezeCommit = "8b85aeac9c4516fd1c5d944c69f2667056fc67fb";
export const dispatchCommit = "ce3fffd13306cd62dfb4e91d4fdcf7548250bc3d";
export const scopes = ["blood", "wearables", "plans", "mental"];

export const sharedCaseIds = [
  ...original.policyCases.map((entry) => entry.id),
  "accepted-plan-immutable", "reassessment-on-new-result", "idempotency-replay-after-revoke",
  "authorized-exact-observation", "session-missing", "session-forged", "session-expired",
  "session-revoked", "session-wrong-authority", "session-wrong-audience", "session-wrong-environment",
  "session-exact-expiry", "service-on-human-route", "privilege-downgrade", "cross-athlete-concealed",
  "missing-selector", "unknown-selector", "read-is-not-export", "relationship-revoke",
  "narrowing-supersedes", "legacy-ambiguous-marker-name", "mental-profile-explicit-selection",
  "mental-content-only-cannot-select-profile", "revoke-wins-protected-write",
  "revoke-before-outbox-dispatch", "revoke-after-external-dispatch",
  "completed-replay-old-revision", "new-key-old-revision", "stale-plan-content-response",
  "revoked-derived-plan-rationale", "limited-export-panel-narrative",
  "dispatch-revoke-between-read-and-admission", "dispatch-revoke-between-admission-and-send",
  "mental-grant-complete-positive", "grant-omitted-expiresAt", "sharing-stop-all-matching",
  "sharing-revoke-one-keeps-overlap", "explicit-null-expiry-approved", "relationship-omitted-expiry",
  "relationship-exact-expiry", "grant-validFrom-before", "grant-validFrom-exact",
  "legacy-exact-observation-positive", "plan-response-positive",
  "plan-response-same-content-stale-lifecycle", "plan-response-revoke-first", "plan-response-response-first",
];

const sharedById = new Map([
  ...original.policyCases, ...original.transitionCases, ...supplemental.cases,
].map((entry) => [entry.id, entry]));

export const sharedCoachCases = sharedCaseIds.map((id) => {
  const entry = sharedById.get(id);
  if (!entry) throw new Error(`Missing frozen COACH fixture: ${id}`);
  return structuredClone(entry);
});

const domainSetup = structuredClone(supplemental.setups.sharing);
for (const actorRef of ["athlete-b", "coach-b"]) {
  domainSetup.sessions[actorRef] = {
    ...structuredClone(domainSetup.sessions["coach-a"]),
    sessionId: `session-${actorRef}`,
    subjectId: domainSetup.actors[actorRef].subjectId,
  };
}
domainSetup.actors["expert-a"].capabilities = scopes.map((scope) => `${scope}.read.granted`);
domainSetup.resources["plan-safe-a"] = {
  type: "plans", planId: "plan-safe-a", clientId: "client-a", revision: 1,
  contentVersionId: "plan-safe-a-content-1", contentVersion: 1, status: "sent",
  authorSubjectId: "subject-coach-a", evidenceResourceRefs: [],
  sentAt: "2026-09-18T09:05:00Z", rationale: "Synthetic plan without private evidence", reviewState: "approved",
};
domainSetup.resources["mental-check-in-a"] = {
  type: "check_in", id: "check-in-a", clientId: "client-a", revision: 1,
};
domainSetup.rosterProjections = [{ clientId: "client-a", partnerId: "partner-a" }];
domainSetup.bookingProjections = [{
  bookingId: "coach-fixture-booking", clientId: "client-a", granteeSubjectId: "subject-expert-a", status: "confirmed",
}];

const templateGrant = domainSetup.grants[0];
const selectors = {
  blood: structuredClone(templateGrant.selector),
  wearables: { kind: "wearables", metricCategories: ["hrv"] },
  plans: { kind: "plans", planIds: ["plan-safe-a"] },
  mental: { kind: "mental", resourceType: "profile", resourceIds: ["mental-profile-a"], fields: ["progress_summary"] },
};

export const domainGrants = Object.fromEntries(scopes.map((scope) => [scope, {
  ...structuredClone(templateGrant),
  grantId: `coach-fixture-${scope}`,
  scope,
  selector: selectors[scope],
  actions: ["read"],
  approvedBy: "subject-athlete-a",
  approvedAt: "2026-09-18T09:02:00Z",
  approvalReceiptId: `fixture-approval-coach-${scope}`,
}]));

const planSendSetup = structuredClone(domainSetup);
planSendSetup.resources["plan-safe-a"].status = "draft";
planSendSetup.resources["plan-safe-a"].sentAt = null;
planSendSetup.enabledCapabilities = ["plans.send"];
planSendSetup.planReviewApproval = "fixture-approved-content-version-plan-safe-a-content-1";

export const setups = {
  ...structuredClone(supplemental.setups), "coach-domain": domainSetup, "coach-plan-send": planSendSetup,
};

const resourceRefs = { blood: "blood-a", wearables: "wearable-a", plans: "plan-safe-a", mental: "mental-a" };
const requestFor = (scope, actorRef = "coach-a") => ({
  actorRef, sessionRef: actorRef, action: `${scope}.read`, resourceRef: resourceRefs[scope],
  ...(scope === "mental" ? { fields: ["progress_summary"] } : {}),
});
const planSendRequest = {
  ...requestFor("plans"), action: "plans.send", expectedRevision: 1,
  contentVersionId: "plan-safe-a-content-1", idempotencyKey: "coach-fixture-safe-plan-send",
};
const replaceGrants = (records) => ({ op: "replaceCollection", collection: "grants", records: structuredClone(records) });
const patchRelationship = (changes) => ({
  op: "patchRecord", collection: "relationships", idField: "relationshipId", id: "relationship-a-coach", changes,
});

function specification(id, request, setupEdits, expected, extra = {}) {
  const requestedScope = request.action.split(".")[0];
  return {
    id: `coach-${id}`, setupRef: "coach-domain", request, setupEdits, expected,
    fixtureKind: "materialized-input-specification", execution: "BLOCKED_DRIVER_BINDING",
    ...(expected.httpStatus >= 400 ? { positiveControlCaseId: `coach-independent-${requestedScope}-to-${requestedScope}` } : {}),
    boundary: "authorization", ...extra,
  };
}

const denied = { httpStatus: 404, code: "NOT_FOUND", protectedFieldsExposed: false };
const projections = {
  blood: { observationIds: ["observation-b12-total-1"], reviewTextExposed: false },
  wearables: { metricCategories: ["hrv"], cycleExposed: false },
  plans: { planIds: ["plan-safe-a"], evidenceExposed: false },
  mental: { fields: ["progress_summary"], rawCheckInsExposed: false },
};

export const independentCases = scopes.flatMap((grantedScope) => scopes.map((requestedScope) => specification(
  `independent-${grantedScope}-to-${requestedScope}`,
  requestFor(requestedScope),
  [replaceGrants([domainGrants[grantedScope]])],
  grantedScope === requestedScope ? { httpStatus: 200, ...projections[requestedScope] } : denied,
  { coverage: { grantedScope, requestedScope } },
)));

export const relationshipCases = [
  ...scopes.flatMap((scope) => [
    specification(`roster-only-${scope}`, requestFor(scope), [
      replaceGrants([]), { op: "replaceCollection", collection: "relationships", records: [] },
    ], denied),
    specification(`booking-only-${scope}`, requestFor(scope, "expert-a"), [
      replaceGrants([]), { op: "replaceCollection", collection: "relationships", records: [] },
    ], denied),
    specification(`approved-without-grant-${scope}`, requestFor(scope), [replaceGrants([])], denied),
    ...["requested", "rejected", "revoked"].map((status) => specification(
      `relationship-${status}-${scope}`, requestFor(scope), [
        replaceGrants([domainGrants[scope]]),
        patchRelationship({
          status, revision: 2,
          approvedBy: status === "revoked" ? "subject-athlete-a" : null,
          approvedAt: status === "revoked" ? "2026-09-18T09:00:00Z" : null,
          revokedBy: status === "revoked" ? "subject-athlete-a" : null,
          revokedAt: status === "revoked" ? "2026-09-18T09:09:00Z" : null,
        }),
      ], denied,
    )),
  ]),
];

export const actorCases = [
  specification("other-coach", requestFor("blood", "coach-b"), [replaceGrants([domainGrants.blood])], denied),
  specification("other-athlete", requestFor("blood", "athlete-b"), [replaceGrants([domainGrants.blood])], denied),
  specification("other-expert", requestFor("blood", "expert-a"), [replaceGrants([domainGrants.blood])], denied),
  specification("roster-admin-no-health-capability", requestFor("blood", "admin-no-review"), [], {
    httpStatus: 403, code: "FORBIDDEN", resourceLookup: false,
  }),
  specification("second-coach-own-grant", {
    actorRef: "coach-b", sessionRef: "coach-b", action: "blood.read", resourceRef: "blood-b",
  }, [], { httpStatus: 200, observationIds: ["observation-b-1"] }),
];

export const selectorCases = [
  specification("observation-does-not-follow-analyte", requestFor("blood"), [replaceGrants([domainGrants.blood]), {
    op: "replaceRequestResource", resource: { ...domainSetup.resources["blood-a"], observationId: "observation-b12-total-other" },
  }], denied),
  specification("blood-other-panel", requestFor("blood"), [replaceGrants([domainGrants.blood]), {
    op: "replaceRequestResource", resource: { ...domainSetup.resources["blood-a"], panelId: "panel-a-other" },
  }], denied),
  specification("mental-summary-not-check-in", {
    ...requestFor("mental"), resourceRef: "mental-check-in-a", fields: ["responses", "note"],
  }, [replaceGrants([domainGrants.mental])], denied),
  specification("wearable-hrv-not-cycle", requestFor("wearables"), [replaceGrants([domainGrants.wearables]), {
    op: "replaceRequestResource", resource: { ...domainSetup.resources["wearable-a"], metricCategory: "cycle" },
  }], denied),
  specification("plans-other-plan", requestFor("plans"), [replaceGrants([domainGrants.plans]), {
    op: "replaceRequestResource", resource: { ...domainSetup.resources["plan-safe-a"], planId: "plan-safe-other" },
  }], denied),
  specification("plans-send-approved", planSendRequest, [replaceGrants([{
    ...structuredClone(domainGrants.plans),
    actions: ["read", "send"],
    approvedBy: "subject-athlete-a",
    approvedAt: "2026-09-18T09:03:00Z",
    approvalReceiptId: "fixture-approval-coach-plans-send",
  }])], {
    httpStatus: 200, status: "sent", revision: 2, contentVersionId: "plan-safe-a-content-1", contentChanged: false,
  }, { setupRef: "coach-plan-send" }),
  specification("read-does-not-send", planSendRequest, [replaceGrants([domainGrants.plans])], denied, {
    setupRef: "coach-plan-send", positiveControlCaseId: "coach-plans-send-approved",
  }),
];

export const domainCases = [...independentCases, ...relationshipCases, ...actorCases, ...selectorCases];
export const coachCases = [...sharedCoachCases, ...domainCases];

export function prepareCoachCase(caseId) {
  const specificationCase = coachCases.find((entry) => entry.id === caseId);
  if (!specificationCase) throw new Error(`Unknown COACH case: ${caseId}`);
  const { state, request } = materialize(specificationCase, setups);
  const clock = specificationCase.input?.clock ?? specificationCase.now ?? state.now;
  state.now = clock;
  const sessionRef = request?.sessionRef ?? null;
  return {
    contractVersion, fixtureSchemaVersion,
    execution: "BLOCKED_DRIVER_BINDING",
    reset: { caseId, setup: state, clock },
    issueCredential: { sessionRef, variant: sessionRef ? state.sessions[sessionRef].verificationFixture : "missing" },
    requestIntent: request,
    specification: structuredClone(specificationCase),
    requestBinding: "TL_ROUTE_ADAPTER_REQUIRED",
  };
}

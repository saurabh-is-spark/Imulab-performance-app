import type { MentalGrantV1, MentalRelationshipV1 } from "../../../imulab-client/lib/mentalPerformanceTypes.ts";
import type { ExpertContentVersionV1 } from "../../../imulab-client/lib/expertSessionTypes.ts";
import { checkIn, profile, programme, pendingProgramme, summaryGrant } from "./fixtures.ts";

export const subjectMappings = [
  { clientId: profile.athleteId, subjectId: "fixture-subject-athlete-001" },
  { clientId: "fixture-athlete-002", subjectId: "fixture-subject-athlete-002" },
];

export const relationshipV1: MentalRelationshipV1 = {
  relationshipId: "fixture-relationship-001",
  clientId: profile.athleteId,
  granteeSubjectId: summaryGrant.granteeSubjectId,
  kind: "expert",
  status: "approved",
  revision: 1,
  requestedBy: summaryGrant.granteeSubjectId,
  requestedAt: "2026-09-18T09:00:00.000Z",
  approvedBy: subjectMappings[0].subjectId,
  approvedAt: summaryGrant.approvedAt,
  revokedBy: null,
  revokedAt: null,
  expiresAt: summaryGrant.validUntil,
};

export const summaryGrantV1: MentalGrantV1 = {
  grantId: summaryGrant.id,
  clientId: summaryGrant.athleteId,
  granteeSubjectId: summaryGrant.granteeSubjectId,
  scope: "mental",
  selector: { kind: "mental", resourceType: "profile", resourceIds: [profile.id], fields: ["progress_summary"] },
  actions: ["read"],
  status: "active",
  revision: summaryGrant.revision,
  approvedBy: subjectMappings[0].subjectId,
  approvedAt: summaryGrant.approvedAt,
  validFrom: summaryGrant.validFrom,
  expiresAt: summaryGrant.validUntil,
  revokedAt: null,
  relationshipId: relationshipV1.relationshipId,
};

export const detailGrantV1: MentalGrantV1 = {
  ...summaryGrantV1,
  grantId: "fixture-grant-exact-check-in-001",
  selector: { kind: "mental", resourceType: "check_in", resourceIds: [checkIn.id], fields: ["responses", "note"] },
  approvedAt: "2026-09-18T10:05:00.000Z",
  validFrom: "2026-09-18T10:05:00.000Z",
};

export const noExpiryGrantV1: MentalGrantV1 = {
  ...summaryGrantV1, grantId: "fixture-grant-no-expiry-001", expiresAt: null,
  approvedAt: "2026-09-18T10:06:00.000Z", validFrom: "2026-09-18T10:06:00.000Z",
};

export const noExpiryReceipt = {
  receiptId: "fixture-no-expiry-approval", grantId: noExpiryGrantV1.grantId,
  clientId: noExpiryGrantV1.clientId, approvedBy: subjectMappings[0].subjectId,
  approvedAt: noExpiryGrantV1.approvedAt, selector: noExpiryGrantV1.selector,
  actions: noExpiryGrantV1.actions, expiresAt: null, verificationScope: "synthetic",
};

export const approvalReceipts = [
  { receiptId: "fixture-summary-approval", grantId: summaryGrantV1.grantId, approvedBy: subjectMappings[0].subjectId, approvedAt: summaryGrantV1.approvedAt, selector: summaryGrantV1.selector, actions: summaryGrantV1.actions, explicitlyNoExpiry: false, verificationScope: "synthetic" },
  { receiptId: "fixture-detail-approval", grantId: detailGrantV1.grantId, approvedBy: subjectMappings[0].subjectId, approvedAt: detailGrantV1.approvedAt, selector: detailGrantV1.selector, actions: detailGrantV1.actions, explicitlyNoExpiry: false, verificationScope: "synthetic" },
];

export const grantMigrationCases = [
  { id: "summary-exact-profile", legacyGrantId: summaryGrant.id, targetGrantId: summaryGrantV1.grantId, decision: "mapped" },
  { id: "profile-detail-without-exact-approval", legacyScope: "mental.check_in_detail", approvedCheckInIds: [], decision: "reapproval_required" },
  { id: "missing-approver-mapping", approvedByAthleteId: "fixture-unmapped-client", decision: "reapproval_required" },
] as const;

type GrantCase = {
  id: string;
  at: string;
  grant: MentalGrantV1;
  relationship: MentalRelationshipV1 | null;
  subjectId: string;
  clientId: string;
  capability: string;
  action: "read" | "export" | "ai_context";
  resourceType: "profile" | "check_in";
  resourceId: string;
  fields: string[];
  nullExpiryReceipt: typeof noExpiryReceipt | null;
  expected: number;
};

function grantCase(id: string, changes: Partial<Omit<GrantCase, "id">>): GrantCase {
  return {
    id, at: "2026-09-18T10:10:00.000Z", grant: summaryGrantV1, relationship: relationshipV1,
    subjectId: summaryGrantV1.granteeSubjectId, clientId: profile.athleteId,
    capability: "mental.read.granted", action: "read", resourceType: "profile", resourceId: profile.id,
    fields: ["progress_summary"], nullExpiryReceipt: null, expected: 404, ...changes,
  };
}

export const grantCasesV1: GrantCase[] = [
  grantCase("approved-exact-summary", { expected: 200 }),
  grantCase("missing-relationship-booking-cannot-substitute", { relationship: null }),
  grantCase("requested-relationship", { relationship: { ...relationshipV1, status: "requested", approvedAt: null, approvedBy: null } }),
  grantCase("revoked-relationship", { relationship: { ...relationshipV1, status: "revoked", revokedAt: "2026-09-18T10:10:00.000Z" } }),
  grantCase("wrong-binding", { relationship: { ...relationshipV1, relationshipId: "fixture-relationship-other" } }),
  grantCase("relationship-expiry", { relationship: { ...relationshipV1, expiresAt: "2026-09-18T10:10:00.000Z" } }),
  grantCase("missing-capability", { capability: "", expected: 403 }),
  grantCase("other-client", { clientId: "fixture-athlete-002" }),
  grantCase("other-grantee", { subjectId: "fixture-subject-expert-002" }),
  grantCase("pending-grant", { grant: { ...summaryGrantV1, status: "pending", approvedAt: null, approvedBy: null } }),
  grantCase("revoked-grant", { grant: { ...summaryGrantV1, status: "revoked", revokedAt: "2026-09-18T10:10:00.000Z" } }),
  grantCase("before-validFrom", { grant: { ...summaryGrantV1, validFrom: "2026-09-18T10:10:01.000Z" } }),
  grantCase("exact-validFrom", { grant: { ...summaryGrantV1, validFrom: "2026-09-18T10:10:00.000Z" }, expected: 200 }),
  grantCase("before-approval", { grant: { ...summaryGrantV1, approvedAt: "2026-09-18T10:10:01.000Z" } }),
  grantCase("exact-approval", { grant: { ...summaryGrantV1, approvedAt: "2026-09-18T10:10:00.000Z" }, expected: 200 }),
  grantCase("expiry-boundary", { at: summaryGrant.validUntil }),
  grantCase("null-expiry-without-receipt", { grant: { ...summaryGrantV1, expiresAt: null } }),
  grantCase("explicit-null-expiry", { grant: noExpiryGrantV1, nullExpiryReceipt: noExpiryReceipt, expected: 200 }),
  grantCase("wrong-null-expiry-receipt", { grant: noExpiryGrantV1, nullExpiryReceipt: { ...noExpiryReceipt, grantId: "fixture-other-grant" } }),
  grantCase("athlete-id-is-not-approval-subject", { grant: { ...summaryGrantV1, approvedBy: profile.athleteId } }),
  grantCase("unknown-field", { fields: ["privateNote"] }),
  grantCase("read-is-not-export", { capability: "mental.export.granted", action: "export" }),
  grantCase("read-is-not-ai", { capability: "mental.ai_context.granted", action: "ai_context" }),
  grantCase("exact-check-in", { grant: detailGrantV1, resourceType: "check_in", resourceId: checkIn.id, fields: ["responses", "note"], expected: 200 }),
  grantCase("unselected-check-in", { grant: detailGrantV1, resourceType: "check_in", resourceId: "fixture-check-in-002", fields: ["responses"] }),
  grantCase("summary-excludes-check-in", { resourceType: "check_in", resourceId: checkIn.id, fields: ["responses"] }),
];

export const contentVersionsV1: ExpertContentVersionV1[] = [programme, pendingProgramme].map((entry) => ({
  contentId: entry.content.id,
  version: entry.content.version,
  status: entry.content.review.state === "approved" ? "approved" : "draft",
  expertId: entry.expertId,
  title: entry.title,
  contentRef: entry.content.artifactReference,
  rightsRef: entry.content.review.state === "approved" ? entry.content.review.rightsReference : null,
  approvalScope: "synthetic",
  approvedBy: entry.content.review.state === "approved" ? entry.content.review.reviewerSubjectId : null,
  approvedAt: entry.content.review.state === "approved" ? entry.content.review.approvedAt : null,
}));

export const approvedLiveContent: ExpertContentVersionV1[] = [];

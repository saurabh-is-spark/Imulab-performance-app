import { readFileSync } from "node:fs";
import { fixed, budgets, providerBudgets, caSha256 } from "./binding-policy.mjs";

export const syntheticSource = Object.freeze({ commit: "a".repeat(40), filesSha256: "b".repeat(64), dependenciesSha256: "c".repeat(64),
  nodeSha256: "d".repeat(64), nodeVersion: process.version });
export function approvalFixture() {
  return { schemaVersion: "core-application-binding-direct-approval-v1", scope: "TEMPORARY_STAGING_DB_BOOTSTRAP_ONLY",
    runId: "11111111-1111-4111-8111-111111111111", issuedAtMs: Date.now() - 1000, expiresAtMs: Date.now() + 600000,
    source: { ...syntheticSource }, configuration: { fixed: { ...fixed }, budgets: { ...budgets }, providerBudgets: { ...providerBudgets },
      caPem: readFileSync(new URL("./supabase-prod-ca-2021.crt", import.meta.url), "utf8"), caSha256, publishableKey: "sb_publishable_SYNTHETIC_BINDING_ONLY" },
    mapping: { approvalId: "22222222-2222-4222-8222-222222222222", requestId: "33333333-3333-4333-8333-333333333333",
      approvedBy: "synthetic-local-approval", subjectId: fixed.subjectId, externalSubject: fixed.externalSubject, clientId: fixed.subjectId, partnerId: null, role: "client" },
    acknowledgements: { providerLoggingUnverified: true, retainSyntheticHistory: true, temporaryLogin: true, terminateRunOwnedSessions: true } };
}

export const metadata = Object.freeze({
  ticket: "WEAR-02",
  contractVersion: "1.0.0",
  fixtureSchema: "fixture-input-v1",
  freezeCommit: "8b85aeac9c4516fd1c5d944c69f2667056fc67fb",
  dispatchCommit: "ce3fffd",
  scope: "PROVIDER_NEUTRAL_SPECIFICATION_ONLY",
  syntheticOnly: true,
  vendorApproved: false,
  runtimeAcceptance: "NOT_RUN",
  protocol: null,
  blockers: ["CORE-04", "CORE-06", "TL-03", "approved Garmin access/specifications", "TL-reviewed adapter binding"],
});

export const secretSentinels = Object.freeze([
  "SYNTHETIC_AUTHORIZATION_ARTIFACT",
  "SYNTHETIC_ACCESS_SECRET",
  "SYNTHETIC_REFRESH_SECRET",
  "SYNTHETIC_CLIENT_SECRET",
]);

const now = "2026-09-21T10:00:00.000Z";
const redirectUri = "https://client.example.invalid/wearable-return";

const retainedSummary = {
  schemaVersion: "1",
  summaryId: "synthetic-summary-a",
  clientId: "client-a",
  revision: 7,
  provider: "fixture-cloud",
  sourceRecordId: "synthetic-source-a",
  sourceRevision: "vendor-z2",
  sourceRevisionMissingReason: null,
  metric: "hrv",
  method: "rmssd",
  value: 50,
  unit: "ms",
  period: { startAt: "2026-09-20T22:00:00.000Z", endAt: "2026-09-21T06:00:00.000Z", timeZone: "Europe/London" },
  observedAt: "2026-09-21T06:00:00.000Z",
  observedAtMissingReason: null,
  receivedAt: "2026-09-21T06:30:00.000Z",
  availability: "available",
  missingReason: null,
  manual: false,
  consentScope: "wearables.hrv",
  provenance: { kind: "synthetic", containsSynthetic: true },
};

function setup(provider, availability, linked = false) {
  return {
    clock: now,
    environment: "synthetic-test",
    actors: {
      owner: { subjectId: "subject-a", clientId: "client-a", role: "client", capabilities: ["wearables.connect.self"] },
      otherOwner: { subjectId: "subject-b", clientId: "client-b", role: "client", capabilities: ["wearables.connect.self"] },
    },
    sessions: {
      owner: { sessionId: "session-a", subjectId: "subject-a", environment: "synthetic-test", status: "active" },
      otherOwner: { sessionId: "session-b", subjectId: "subject-b", environment: "synthetic-test", status: "active" },
    },
    resources: { client: { clientId: "client-a", provider } },
    providerConfigurations: [{
      provider, availability, approvedInputsRef: availability === "supported" ? "synthetic-spec-reference-only" : null,
      registeredRedirectUris: [redirectUri], permissionSetRefs: ["synthetic-permission-set"],
    }],
    authorizationFences: [{ subjectId: "subject-a", revision: 1 }],
    authorizationIntents: [{
      intentId: "intent-a", subjectId: "subject-a", sessionId: "session-a", clientId: "client-a",
      environment: "synthetic-test", provider, redirectUri, stateRef: "synthetic-state-a",
      status: "pending", createdAt: "2026-09-21T09:55:00.000Z", expiresAt: "2026-09-21T10:05:00.000Z",
      approvedInputsRef: "synthetic-spec-reference-only", requestedPermissionRef: "synthetic-permission-set",
    }],
    accountLinks: linked ? [{
      linkId: "link-a", clientId: "client-a", subjectId: "subject-a", environment: "synthetic-test", provider,
      externalSubjectRef: "synthetic-provider-subject-a", revision: 3, authorization: "verified",
      ingestion: "unverified", freshness: "unknown", credentialRef: "synthetic-vault-reference-v1",
      activePermissionRef: "synthetic-permission-set", revokedAt: null,
    }] : [],
    credentialRecords: linked ? [{
      credentialRef: "synthetic-vault-reference-v1", provider, clientId: "client-a", status: "usable",
      secretMaterial: "NOT_INCLUDED", lifetimePolicyRef: "synthetic-lifetime-policy",
    }] : [],
    summaries: linked ? [retainedSummary] : [],
    operations: [],
    defaultRequest: { actorRef: "owner", sessionRef: "owner", resourceRef: "client" },
  };
}

export const setups = {
  held: setup("garmin", "unavailable"),
  pending: setup("fixture-cloud", "supported"),
  linked: setup("fixture-cloud", "supported", true),
};

const matchedIdentityReceipt = {
  behavior: "reply",
  provider: "fixture-cloud",
  environment: "synthetic-test",
  externalSubjectRef: "synthetic-provider-subject-a",
  permissionSetRef: "synthetic-permission-set",
  credentialBinding: { externalSubjectRef: "synthetic-provider-subject-a", provider: "fixture-cloud", environment: "synthetic-test" },
  secretMaterialRefs: ["synthetic-access-secret-ref", "synthetic-refresh-secret-ref"],
};

export const providerDoubles = {
  "matched-identity-and-secret-custody-receipt": matchedIdentityReceipt,
  "different-subject-receipt": {
    ...matchedIdentityReceipt,
    credentialBinding: { ...matchedIdentityReceipt.credentialBinding, externalSubjectRef: "synthetic-provider-subject-b" },
  },
  "missing-required-permission-receipt": { ...matchedIdentityReceipt, permissionSetRef: "synthetic-other-permission-set" },
  "matched-renewal-receipt": { ...matchedIdentityReceipt, replacesCredentialRef: "synthetic-vault-reference-v1", nextCredentialRef: "synthetic-vault-reference-v2" },
  "authorization-rejected": { behavior: "authorization_rejected", retryAuthorizationAutomatically: false },
  "dependency-unavailable-before-send": { behavior: "dependency_unavailable", phase: "before_admission" },
  "outcome-unknown": { behavior: "outcome_unknown", phase: "after_admission", safeReplaySpecificationRef: null },
  "rejected-with-sensitive-payload": { behavior: "authorization_rejected", sensitiveDiagnostic: secretSentinels },
};

const zeroEffects = {
  intentCreates: 0, intentClaims: 0, accountLinkWrites: 0, credentialWrites: 0,
  dispatchAdmissions: 0, providerInvocations: 0, successfulSyncWrites: 0,
  measurementWrites: 0, liveMetricPublications: 0, automaticRetries: 0,
};

function expectation(outcome, changes = {}) {
  return {
    outcome,
    httpStatus: null,
    errorCode: null,
    authorization: "not_connected",
    ingestion: "unverified",
    freshness: "unknown",
    lastSuccessfulSyncAt: null,
    publicMetrics: [],
    retainSummaryHistory: true,
    publicSecretValues: [],
    logSecretValues: [],
    ...changes,
    effects: { ...zeroEffects, ...changes.effects },
  };
}

function scenario(id, operation, options = {}) {
  const { setupRef = "pending", expected = expectation("rejected"), ...details } = options;
  return {
    id, setupRef, operation, execution: "BLOCKED_DRIVER_BINDING", syntheticOnly: true,
    request: { actorRef: "owner", sessionRef: "owner", resourceRef: "client" },
    credentialVariant: "valid",
    input: {},
    setupEdits: [],
    schedule: [],
    controlRef: "complete-verified-fixture",
    expected,
    ...details,
  };
}

function intentPatch(changes) {
  return { op: "patchRecord", collection: "authorizationIntents", idField: "intentId", id: "intent-a", changes };
}

const completeInput = {
  stateRef: "synthetic-state-a", authorizationArtifactRef: secretSentinels[0], redirectUri,
  providerAdapterReceiptRef: "matched-identity-and-secret-custody-receipt",
};

export const scenarios = [
  scenario("garmin-held-before-parsing", "begin", {
    setupRef: "held", controlRef: null, credentialVariant: "missing",
    input: { productionReadyFlag: true, publicRolloutState: "enabled", pullCallbacksFlag: true, malformedBody: true },
    expected: expectation("capability_unavailable", { httpStatus: 503, errorCode: "CAPABILITY_UNAVAILABLE" }),
  }),
  scenario("begin-owned-fixture", "begin", {
    controlRef: null, setupEdits: [{ op: "replaceCollection", collection: "authorizationIntents", records: [] }],
    input: { redirectUri, requestedPermissionRef: "synthetic-permission-set" },
    expected: expectation("intent_pending", { effects: { intentCreates: 1 } }),
  }),
  scenario("begin-redirect-unregistered", "begin", {
    controlRef: "begin-owned-fixture",
    setupEdits: [{ op: "replaceCollection", collection: "authorizationIntents", records: [] }],
    input: { redirectUri: "https://unregistered.example.invalid/return", requestedPermissionRef: "synthetic-permission-set" },
    expected: expectation("redirect_rejected", { httpStatus: 400, errorCode: "VALIDATION_FAILED" }),
  }),
  scenario("complete-verified-fixture", "complete", {
    controlRef: null, input: completeInput,
    expected: expectation("authorization_verified", {
      authorization: "verified", effects: { intentClaims: 1, accountLinkWrites: 1, credentialWrites: 1, dispatchAdmissions: 1, providerInvocations: 1 },
    }),
  }),
  ...["missing", "forged", "expired", "revoked", "wrong_issuer", "wrong_audience", "wrong_environment", "service"].map((variant) =>
    scenario(`credential-${variant}`, "complete", {
      credentialVariant: variant, input: completeInput,
      expected: expectation("unauthenticated", { httpStatus: 401, errorCode: "UNAUTHENTICATED" }),
    })
  ),
  scenario("credential-authority-unavailable", "complete", {
    credentialVariant: "verifier_unavailable", input: completeInput,
    expected: expectation("dependency_unavailable", { httpStatus: 503, errorCode: "DEPENDENCY_UNAVAILABLE" }),
  }),
  scenario("owner-lacks-connect-capability", "complete", {
    setupEdits: [{ op: "patchRecord", collection: "actors", idField: "subjectId", id: "subject-a", changes: { capabilities: [] } }],
    input: completeInput, expected: expectation("forbidden", { httpStatus: 403, errorCode: "FORBIDDEN" }),
  }),
  scenario("other-athlete-cannot-complete", "complete", {
    request: { actorRef: "otherOwner", sessionRef: "otherOwner", resourceRef: "client" },
    input: completeInput, expected: expectation("concealed", { httpStatus: 404, errorCode: "NOT_FOUND" }),
  }),
  ...[
    ["missing-state", { ...completeInput, stateRef: null }],
    ["unknown-state", { ...completeInput, stateRef: "synthetic-unknown-state" }],
    ["redirect-swapped", { ...completeInput, redirectUri: "https://other.example.invalid/return" }],
    ["private-redirect", { ...completeInput, redirectUri: "http://127.0.0.1/return" }],
  ].map(([id, input]) => scenario(id, "complete", {
    input, expected: expectation("intent_rejected", { httpStatus: 400, errorCode: "VALIDATION_FAILED" }),
  })),
  ...[
    ["intent-other-subject", { subjectId: "subject-b" }],
    ["intent-other-client", { clientId: "client-b" }],
    ["intent-other-provider", { provider: "different-fixture-provider" }],
    ["intent-other-environment", { environment: "different-synthetic-test" }],
    ["intent-expired-at-boundary", { expiresAt: now }],
    ["intent-expired-before-boundary", { expiresAt: "2026-09-21T09:59:59.999Z" }],
    ["intent-already-consumed", { status: "consumed" }],
  ].map(([id, changes]) => scenario(id, "complete", {
    input: completeInput, setupEdits: [intentPatch(changes)],
    expected: expectation("intent_rejected", { httpStatus: 400, errorCode: "VALIDATION_FAILED" }),
  })),
  scenario("intent-valid-immediately-before-expiry", "complete", {
    input: completeInput, setupEdits: [intentPatch({ expiresAt: "2026-09-21T10:00:00.001Z" })],
    expected: expectation("authorization_verified", {
      authorization: "verified", effects: { intentClaims: 1, accountLinkWrites: 1, credentialWrites: 1, dispatchAdmissions: 1, providerInvocations: 1 },
    }),
  }),
  scenario("arbitrary-artifact-is-not-provider-evidence", "complete", {
    input: { ...completeInput, providerAdapterReceiptRef: null, claimedExternalSubjectRef: "client-claimed-provider-subject" },
    expected: expectation("unverified_artifact"),
  }),
  scenario("provider-identity-and-credential-binding-disagree", "complete", {
    input: { ...completeInput, providerAdapterReceiptRef: "different-subject-receipt" },
    expected: expectation("provider_identity_rejected", { effects: { intentClaims: 1, dispatchAdmissions: 1, providerInvocations: 1 } }),
  }),
  scenario("provider-identity-already-bound-elsewhere", "complete", {
    input: completeInput,
    setupEdits: [{ op: "replaceCollection", collection: "accountLinks", records: [{
      ...setups.linked.accountLinks[0], linkId: "link-b", clientId: "client-b", subjectId: "subject-b",
    }] }],
    expected: expectation("provider_identity_collision", { effects: { intentClaims: 1, dispatchAdmissions: 1, providerInvocations: 1 } }),
  }),
  scenario("permission-receipt-does-not-cover-intent", "complete", {
    input: { ...completeInput, providerAdapterReceiptRef: "missing-required-permission-receipt" },
    expected: expectation("permission_unverified", { effects: { intentClaims: 1, dispatchAdmissions: 1, providerInvocations: 1 } }),
  }),
  scenario("concurrent-completion-single-claim", "complete", {
    input: completeInput,
    schedule: ["two callers read pending intent", "first intent claim and dispatch admission commit", "second caller loses atomic claim", "first verified result commits"],
    expected: expectation("one_authorization_only", {
      authorization: "verified", effects: { intentClaims: 1, accountLinkWrites: 1, credentialWrites: 1, dispatchAdmissions: 1, providerInvocations: 1 },
    }),
  }),
  scenario("exchange-outcome-unknown-no-blind-replay", "complete", {
    input: { ...completeInput, providerAdapterReceiptRef: "outcome-unknown" },
    schedule: ["intent claim and dispatch admission commit", "synthetic transport outcome becomes unknown", "restart or lease expiry occurs", "reconciliation blocks automatic resend"],
    expected: expectation("reconciliation_required", { effects: { intentClaims: 1, dispatchAdmissions: 1, providerInvocations: 1 } }),
  }),
  scenario("credential-custody-failure-no-connected-response", "complete", {
    input: { ...completeInput, secretCustodyOutcome: "failed" },
    expected: expectation("reconciliation_required", { effects: { intentClaims: 1, dispatchAdmissions: 1, providerInvocations: 1 } }),
  }),
  scenario("refresh-verified-fixture", "refresh", {
    setupRef: "linked", controlRef: null, input: { providerAdapterReceiptRef: "matched-renewal-receipt" },
    expected: expectation("authorization_renewed", {
      authorization: "verified", effects: { accountLinkWrites: 1, credentialWrites: 1, dispatchAdmissions: 1, providerInvocations: 1 },
    }),
  }),
  scenario("refresh-rejected-visible-reauthorization", "refresh", {
    setupRef: "linked", controlRef: "refresh-verified-fixture", input: { providerAdapterReceiptRef: "authorization-rejected" },
    expected: expectation("reauthorization_required", {
      authorization: "reauthorization_required", effects: { accountLinkWrites: 1, credentialWrites: 1, dispatchAdmissions: 1, providerInvocations: 1 },
    }),
  }),
  scenario("refresh-dependency-outage", "refresh", {
    setupRef: "linked", controlRef: "refresh-verified-fixture", input: { providerAdapterReceiptRef: "dependency-unavailable-before-send" },
    expected: expectation("dependency_unavailable", {
      httpStatus: 503, errorCode: "DEPENDENCY_UNAVAILABLE", authorization: "unavailable",
    }),
  }),
  scenario("refresh-outcome-unknown-no-blind-replay", "refresh", {
    setupRef: "linked", controlRef: "refresh-verified-fixture", input: { providerAdapterReceiptRef: "outcome-unknown" },
    expected: expectation("reconciliation_required", { authorization: "unavailable", effects: { dispatchAdmissions: 1, providerInvocations: 1 } }),
  }),
  scenario("refresh-cannot-revive-revoked-link", "refresh", {
    setupRef: "linked", controlRef: "refresh-verified-fixture",
    setupEdits: [{ op: "patchRecord", collection: "accountLinks", idField: "linkId", id: "link-a", changes: { revokedAt: now, authorization: "revoked" } }],
    expected: expectation("revoked", { authorization: "revoked" }),
  }),
  scenario("revoke-before-admission", "refresh", {
    setupRef: "linked", controlRef: "refresh-verified-fixture",
    schedule: ["initial authorization allows refresh at fence 1", "pause before admission", "revoke commits fence 2", "admission rejects old authorization"],
    expected: expectation("revoked", { authorization: "revoked" }),
  }),
  scenario("revoke-after-admission-before-send", "refresh", {
    setupRef: "linked", controlRef: "refresh-verified-fixture",
    schedule: ["dispatch_started commits with fence 1", "pause before network send", "revoke commits fence 2", "one admitted request may reach provider", "result publication rejected"],
    expected: expectation("reconciliation_required", {
      authorization: "revoked", effects: { dispatchAdmissions: 1, providerInvocations: 1 },
    }),
  }),
  scenario("unsafe-error-payload-does-not-leak-secrets", "complete", {
    input: { ...completeInput, providerAdapterReceiptRef: "rejected-with-sensitive-payload", sensitiveResponseMarkers: secretSentinels },
    expected: expectation("safe_provider_failure", { effects: { intentClaims: 1, dispatchAdmissions: 1, providerInvocations: 1 } }),
  }),
  scenario("refresh-preserves-source-and-internal-revisions", "refresh", {
    setupRef: "linked", controlRef: "refresh-verified-fixture", input: { providerAdapterReceiptRef: "matched-renewal-receipt" },
    expected: expectation("authorization_renewed", {
      authorization: "verified", effects: { accountLinkWrites: 1, credentialWrites: 1, dispatchAdmissions: 1, providerInvocations: 1 },
    }),
  }),
];

export const frozenProvenanceReferences = {
  syntheticSummary: retainedSummary,
  syntheticDerivative: {
    summaryId: "synthetic-derivative-a", revision: 1, provider: "garmin", manual: false,
    provenance: {
      kind: "synthetic", containsSynthetic: true,
      derivation: { methodId: "synthetic-aggregate", methodVersion: "fixture-1", inputs: [{ summaryId: "synthetic-summary-a", revision: 7 }] },
    },
  },
  sourceRevisionUnknown: { sourceRevision: null, sourceRevisionMissingReason: "not_supplied" },
  correctionOrderingUnknown: { currentSourceRevision: "vendor-z2", incomingSourceRevision: "vendor-a9", expected: "quarantine_without_replacement" },
};

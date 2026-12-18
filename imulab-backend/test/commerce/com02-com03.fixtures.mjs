export const metadata = {
  contractVersion: "1.0.0",
  fixtureSchemaVersion: "fixture-input-v1",
  freezeCommit: "8b85aeac9c4516fd1c5d944c69f2667056fc67fb",
  dispatchCommit: "ce3fffd",
  tickets: ["COM-02", "COM-03"],
  scope: "fixture_spec_only",
  syntheticOnly: true,
  runtimeExecution: "NOT_RUN",
  parentTicketAcceptance: "NOT_CLAIMED",
  supplierProtocol: null,
  processorProtocol: null,
};

export const approvedRecords = { sis: [], nikeSis: [], clinicalMappings: [], processorContracts: [] };

const now = "2026-09-21T09:30:00Z";
const observedAt = "2026-09-21T09:00:00Z";
const expiresAt = "2026-09-21T10:00:00Z";
const provenance = { kind: "synthetic", containsSynthetic: true };

const products = [
  {
    productId: "fixture-product-a", supplierId: "fixture-supplier", supplierSku: "fixture-sku-a",
    variantId: "fixture-variant-a", catalogueRevision: 1, brand: "Synthetic", provenance,
    evidenceRef: "fixture-catalogue-evidence", clinicalMapping: null, coBrand: null,
    price: { amountMinor: 1200, currency: "GBP", observedAt, expiresAt },
    availability: { status: "in_stock", observedAt },
    subscriptionEligibility: { status: "unavailable", policyVersion: null },
  },
  {
    productId: "fixture-product-b", supplierId: "fixture-supplier", supplierSku: "fixture-sku-b",
    variantId: "fixture-variant-b", catalogueRevision: 1, brand: "Synthetic", provenance,
    evidenceRef: "fixture-catalogue-evidence", clinicalMapping: null, coBrand: null,
    price: { amountMinor: 750, currency: "GBP", observedAt, expiresAt },
    availability: { status: "in_stock", observedAt },
    subscriptionEligibility: { status: "unavailable", policyVersion: null },
  },
];

const quote = {
  quoteId: "fixture-quote-a", clientId: "fixture-client-a", revision: 1,
  planId: "fixture-plan-a", contentVersionId: "fixture-content-a-1", provenance,
  createdAt: now, expiresAt, currency: "GBP", totalMinor: 4650,
  chargePolicyRef: "fixture-charge-policy", adjustments: [],
  lines: [
    { productId: "fixture-product-a", supplierSku: "fixture-sku-a", variantId: "fixture-variant-a", catalogueRevision: 1, quantity: 2, unitAmountMinor: 1200, lineAmountMinor: 2400 },
    { productId: "fixture-product-b", supplierSku: "fixture-sku-b", variantId: "fixture-variant-b", catalogueRevision: 1, quantity: 3, unitAmountMinor: 750, lineAmountMinor: 2250 },
  ],
};

const request = { operation: "checkout.create", quoteId: quote.quoteId, expectedRevision: 1 };
const idempotencyIdentity = {
  environment: "staging", actorKind: "human", principalOrServiceId: "fixture-subject-a",
  operation: "checkout.create", key: "fixture-checkout-key-a",
};
const intent = {
  intentId: "fixture-intent-a", clientId: "fixture-client-a", quoteId: quote.quoteId,
  status: "pending", resolution: "clear", revision: 1, provenance,
  confirmedOrderId: null, paymentEvidenceRef: null,
};
const receipt = {
  identity: idempotencyIdentity, fingerprintVersion: "request-v1", request,
  status: "completed", result: { intentId: intent.intentId, status: "pending" },
};
const historicalOrder = {
  orderId: "fixture-legacy-order", clientId: "fixture-client-a", brand: "ESN", provenance,
  lines: [{ productId: "esn-p2", quantity: 1, unitAmountMinor: 100 }],
};

export const setups = {
  unavailable: {
    environment: "staging", dataMode: "synthetic", now,
    capabilities: { catalogue: "unavailable", checkout: "unavailable" },
    products: [], evidence: [], policies: [], plans: [], quotes: [], intents: [],
    idempotencyReceipts: [], historicalOrders: [historicalOrder], allowedCheckoutOrigins: [],
    authorityBinding: "BLOCKED_CORE_05_06", providerBinding: "UNAVAILABLE",
  },
  synthetic: {
    environment: "staging", dataMode: "synthetic", now,
    capabilities: { catalogue: "synthetic_only", checkout: "synthetic_only" },
    products,
    evidence: [{ evidenceId: "fixture-catalogue-evidence", verificationScope: "synthetic", sourceKind: "test_owned_snapshot" }],
    policies: [{ policyId: "fixture-charge-policy", approvalScope: "synthetic", adjustments: [] }],
    plans: [{ planId: "fixture-plan-a", clientId: "fixture-client-a", contentVersionId: "fixture-content-a-1", revision: 1, status: "accepted", provenance }],
    quotes: [quote], intents: [], idempotencyReceipts: [], historicalOrders: [historicalOrder],
    allowedCheckoutOrigins: ["https://checkout.example.invalid"],
    authorityBinding: "BLOCKED_CORE_05_06", providerBinding: "UNAVAILABLE",
  },
};

const noEffects = {
  intentsCreated: 0, paidOrdersCreated: 0, commissionsCreated: 0,
  entitlementsIssued: 0, externalDispatches: 0, historicalOrderWrites: 0,
};
const failure = (httpStatus, code, reason) => ({
  response: { httpStatus, body: { error: { code, message: "Synthetic boundary rejection", requestId: "fixture-request", retryable: false, details: { reason } } } },
  effects: noEffects,
});
const patchRecord = (collection, idField, id, changes) => ({ op: "patchRecord", collection, idField, id, changes });
const replaceCollection = (collection, records) => ({ op: "replaceCollection", collection, records });
const scenario = (id, ticket, setupRef, requestValue, expected, extras = {}) => ({
  id, ticket, setupRef, request: requestValue, expected,
  execution: "BLOCKED_RUNTIME_DEPENDENCIES", ...extras,
});
const existingIntentEdits = [replaceCollection("intents", [intent]), replaceCollection("idempotencyReceipts", [receipt])];

export const cases = [
  scenario("catalogue-input-unavailable", "COM-02", "unavailable", { operation: "catalogue.list" },
    failure(503, "CAPABILITY_UNAVAILABLE", "SUPPLIER_INPUT_UNAVAILABLE")),
  scenario("checkout-input-unavailable", "COM-03", "unavailable", request,
    failure(503, "CAPABILITY_UNAVAILABLE", "COMMERCIAL_INPUT_UNAVAILABLE")),
  scenario("synthetic-catalogue-projection", "COM-02", "synthetic", { operation: "catalogue.list" },
    { response: { httpStatus: 200, body: { items: products, nextCursor: null } }, effects: noEffects }),
  scenario("genuinely-empty-synthetic-catalogue", "COM-02", "synthetic", { operation: "catalogue.list" },
    { response: { httpStatus: 200, body: { items: [], nextCursor: null } }, effects: noEffects },
    { setupEdits: [replaceCollection("products", [])] }),
  scenario("price-expiry-visible", "COM-02", "synthetic", { operation: "catalogue.inspect", productId: products[0].productId },
    { quoteEligible: false, priceStatus: "stale", observedAt, expiresAt: now, effects: noEffects },
    { setupEdits: [patchRecord("products", "productId", products[0].productId, { price: { ...products[0].price, expiresAt: now } })] }),
  scenario("cobrand-rights-unavailable", "COM-02", "unavailable", { operation: "catalogue.list", requestedBrand: "Nike × SiS" },
    failure(503, "CAPABILITY_UNAVAILABLE", "COBRAND_RIGHTS_UNAVAILABLE")),
  scenario("full-cart-pending-intent", "COM-03", "synthetic", request,
    { quoteSnapshot: quote, intent, effects: { ...noEffects, intentsCreated: 1 } },
    { context: { idempotencyIdentity } }),
  scenario("same-key-replays-intent", "COM-03", "synthetic", request,
    { intent, replay: true, effects: noEffects },
    { setupEdits: existingIntentEdits, context: { idempotencyIdentity } }),
  scenario("same-key-changed-request", "COM-03", "synthetic", { ...request, expectedRevision: 2 },
    failure(409, "IDEMPOTENCY_CONFLICT", "REQUEST_FINGERPRINT_CHANGED"),
    { setupEdits: existingIntentEdits, context: { idempotencyIdentity } }),
  scenario("quote-expired", "COM-03", "synthetic", request,
    failure(409, "REVISION_CONFLICT", "QUOTE_EXPIRED"),
    { setupEdits: [patchRecord("quotes", "quoteId", quote.quoteId, { expiresAt: now })] }),
  scenario("accepted-content-changed", "COM-03", "synthetic", request,
    failure(409, "REVISION_CONFLICT", "QUOTE_CONTENT_MISMATCH"),
    { setupEdits: [patchRecord("plans", "planId", quote.planId, { contentVersionId: "fixture-content-a-2", revision: 2 })] }),
  scenario("quote-owner-inaccessible", "COM-03", "synthetic", request,
    failure(404, "NOT_FOUND", "NOT_FOUND"),
    { setupEdits: [patchRecord("quotes", "quoteId", quote.quoteId, { clientId: "fixture-client-b" })], context: { subjectId: "fixture-subject-a", clientId: "fixture-client-a" } }),
  scenario("client-price-not-authority", "COM-03", "synthetic", { ...request, totalMinor: 1 },
    failure(400, "VALIDATION_FAILED", "UNKNOWN_REQUEST_FIELD")),
  scenario("one-line-unavailable", "COM-03", "synthetic", request,
    failure(409, "REVISION_CONFLICT", "CATALOGUE_ITEM_UNAVAILABLE"),
    { setupEdits: [patchRecord("products", "productId", products[1].productId, { availability: { status: "out_of_stock", observedAt } })] }),
  ...["browser_abandoned", "browser_open_failed", "browser_returned_success"].map((signal) =>
    scenario(signal, "COM-03", "synthetic", { operation: "checkout.observe_client_signal", intentId: intent.intentId, signal },
      { intent, effects: noEffects }, { setupEdits: existingIntentEdits })),
  scenario("dispatch-outcome-unknown", "COM-03", "synthetic", { operation: "checkout.reconcile", intentId: intent.intentId },
    { intent: { ...intent, resolution: "reconciliation_required" }, automaticResends: 0, effects: noEffects },
    {
      setupEdits: existingIntentEdits,
      schedule: ["dispatch_started committed with current authority and fence", "external outcome unknown", "worker lease expires", "reconcile existing intent; do not resend"],
    }),
];

export const handoffCases = [
  { id: "complete-cart", proposed: quote, accepted: true },
  { id: "missing-second-line", proposed: { ...quote, lines: [quote.lines[0]] }, accepted: false },
  { id: "wrong-quantity", proposed: { ...quote, lines: [quote.lines[0], { ...quote.lines[1], quantity: 1 }] }, accepted: false },
  { id: "wrong-variant", proposed: { ...quote, lines: [quote.lines[0], { ...quote.lines[1], variantId: "fixture-other-variant" }] }, accepted: false },
  { id: "wrong-sku", proposed: { ...quote, lines: [quote.lines[0], { ...quote.lines[1], supplierSku: "fixture-other-sku" }] }, accepted: false },
  { id: "wrong-total", proposed: { ...quote, totalMinor: 1 }, accepted: false },
  { id: "wrong-currency", proposed: { ...quote, currency: "EUR" }, accepted: false },
].map((entry) => ({ ...entry, referenceQuoteId: quote.quoteId, execution: "BLOCKED_RUNTIME_DEPENDENCIES", effects: noEffects }));

export const checkoutDestinationCases = [
  { id: "synthetic-https-origin", url: "https://checkout.example.invalid/pay/fixture-intent-a", origins: ["https://checkout.example.invalid"], accepted: true },
  { id: "http", url: "http://checkout.example.invalid/pay", origins: ["https://checkout.example.invalid"], accepted: false },
  { id: "lookalike-host", url: "https://checkout.example.invalid.attacker.invalid/pay", origins: ["https://checkout.example.invalid"], accepted: false },
  { id: "userinfo", url: "https://fixture-user@checkout.example.invalid/pay", origins: ["https://checkout.example.invalid"], accepted: false },
  { id: "relative", url: "/pay", origins: ["https://checkout.example.invalid"], accepted: false },
  { id: "loopback", url: "https://127.0.0.1/pay", origins: ["https://checkout.example.invalid"], accepted: false },
  { id: "unconfigured", url: "https://checkout.example.invalid/pay", origins: [], accepted: false },
].map((entry) => ({ ...entry, execution: "BLOCKED_RUNTIME_DEPENDENCIES", effects: noEffects }));

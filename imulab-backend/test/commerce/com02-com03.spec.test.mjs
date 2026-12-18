import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { materialize } from "../../../docs/technical-lead/sprint/checks/validate-contract-fixtures.mjs";
import * as fixtures from "./com02-com03.fixtures.mjs";

function assertSyntheticQuote(quote, state) {
  assert.equal(quote.provenance.kind, "synthetic");
  assert.equal(quote.provenance.containsSynthetic, true);
  assert.ok(quote.lines.length >= 2, "full-cart control must contain multiple lines");
  assert.equal(new Set(quote.lines.map((line) => line.productId)).size, quote.lines.length);
  for (const line of quote.lines) {
    const product = state.products.find((entry) => entry.productId === line.productId);
    assert.ok(product, "quote product reference");
    for (const field of ["supplierSku", "variantId", "catalogueRevision"]) assert.equal(line[field], product[field]);
    assert.ok(Number.isSafeInteger(line.quantity) && line.quantity > 0);
    assert.equal(line.unitAmountMinor, product.price.amountMinor);
    assert.equal(quote.currency, product.price.currency);
    assert.equal(line.lineAmountMinor, line.quantity * line.unitAmountMinor);
  }
  assert.equal(quote.totalMinor, quote.lines.reduce((total, line) => total + line.lineAmountMinor, 0));
  assert.deepEqual(quote.adjustments, []);
  assert.equal(state.policies.find((policy) => policy.policyId === quote.chargePolicyRef).approvalScope, "synthetic");
  const plan = state.plans.find((entry) => entry.planId === quote.planId);
  assert.equal(plan.clientId, quote.clientId);
  assert.equal(plan.contentVersionId, quote.contentVersionId);
}

function destinationMatchesFixture(destination) {
  try {
    const url = new URL(destination.url);
    return url.protocol === "https:" && !url.username && !url.password && destination.origins.includes(url.origin);
  } catch {
    return false;
  }
}

function assertFixtureIntegrity(bundle) {
  assert.equal(bundle.metadata.contractVersion, "1.0.0");
  assert.equal(bundle.metadata.syntheticOnly, true);
  assert.equal(bundle.metadata.scope, "fixture_spec_only");
  assert.equal(bundle.metadata.runtimeExecution, "NOT_RUN");
  assert.equal(bundle.metadata.parentTicketAcceptance, "NOT_CLAIMED");
  assert.equal(bundle.metadata.supplierProtocol, null);
  assert.equal(bundle.metadata.processorProtocol, null);
  for (const records of Object.values(bundle.approvedRecords)) assert.deepEqual(records, []);
  for (const state of Object.values(bundle.setups)) {
    assert.equal(state.dataMode, "synthetic");
    assert.equal(state.providerBinding, "UNAVAILABLE");
    assert.equal(state.authorityBinding, "BLOCKED_CORE_05_06");
    for (const product of state.products) {
      assert.match(product.productId, /^fixture-/);
      assert.equal(product.brand, "Synthetic");
      assert.equal(product.provenance.kind, "synthetic");
      assert.equal(product.provenance.containsSynthetic, true);
      assert.equal(product.coBrand, null);
      assert.equal(product.clinicalMapping, null);
      assert.equal(product.subscriptionEligibility.status, "unavailable");
      assert.ok(Number.isSafeInteger(product.price.amountMinor) && product.price.amountMinor >= 0);
      assert.equal(state.evidence.find((entry) => entry.evidenceId === product.evidenceRef).verificationScope, "synthetic");
    }
    for (const quote of state.quotes) assertSyntheticQuote(quote, state);
  }
  const specifications = [...bundle.cases, ...bundle.handoffCases, ...bundle.checkoutDestinationCases];
  assert.equal(new Set(specifications.map((entry) => entry.id)).size, specifications.length);
  for (const entry of specifications) {
    assert.equal(entry.execution, "BLOCKED_RUNTIME_DEPENDENCIES");
    const effects = entry.expected?.effects ?? entry.effects;
    for (const field of ["paidOrdersCreated", "commissionsCreated", "entitlementsIssued", "externalDispatches", "historicalOrderWrites"]) {
      assert.equal(effects[field], 0, `${entry.id}: ${field}`);
    }
  }
  const fullCart = bundle.cases.find((entry) => entry.id === "full-cart-pending-intent");
  assert.deepEqual(fullCart.expected.quoteSnapshot, bundle.setups.synthetic.quotes[0]);
  assert.equal(fullCart.expected.intent.status, "pending");
  assert.equal(fullCart.expected.intent.paymentEvidenceRef, null);
  assert.equal(fullCart.expected.intent.confirmedOrderId, null);
  for (const entry of bundle.handoffCases) {
    const quote = bundle.setups.synthetic.quotes.find((record) => record.quoteId === entry.referenceQuoteId);
    assert.ok(quote);
    if (entry.accepted) assert.deepEqual(entry.proposed, quote);
    else assert.notDeepEqual(entry.proposed, quote, `${entry.id}: negative handoff must differ`);
  }
  for (const entry of bundle.checkoutDestinationCases) {
    for (const origin of entry.origins) assert.match(new URL(origin).hostname, /\.invalid$/);
    assert.equal(destinationMatchesFixture(entry), entry.accepted, entry.id);
  }
  const unknown = bundle.cases.find((entry) => entry.id === "dispatch-outcome-unknown");
  assert.equal(unknown.expected.automaticResends, 0);
  assert.equal(unknown.expected.intent.status, "pending");
  assert.equal(unknown.expected.intent.resolution, "reconciliation_required");
}

test("COM-02/03 specification integrity; no runtime acceptance or supplier approval", () => {
  assertFixtureIntegrity(fixtures);
});

test("fixture references match the frozen manifest and unmodified normative artifacts", () => {
  const root = new URL("../../../", import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL("docs/technical-lead/sprint/contract-freeze.json", root), "utf8"));
  assert.equal(manifest.status, "FROZEN");
  assert.equal(manifest.version, fixtures.metadata.contractVersion);
  for (const artifact of manifest.artifacts) {
    const hash = createHash("sha256").update(readFileSync(new URL(artifact.path, root))).digest("hex");
    assert.equal(hash, artifact.sha256, artifact.path);
  }
});

test("every owner case materializes independently using the frozen fixture normalizer", () => {
  const before = structuredClone(fixtures.setups);
  for (const entry of fixtures.cases) {
    const { state, request } = materialize(entry, fixtures.setups);
    assert.equal(state.dataMode, "synthetic");
    assert.deepEqual(request, entry.request);
    assert.deepEqual(state.historicalOrders, before[entry.setupRef].historicalOrders);
    state.products.length = 0;
  }
  assert.deepEqual(fixtures.setups, before);
});

test("unavailable catalogue differs from genuinely empty synthetic data and stale price stays dated", () => {
  const unavailable = fixtures.cases.find((entry) => entry.id === "catalogue-input-unavailable");
  const empty = fixtures.cases.find((entry) => entry.id === "genuinely-empty-synthetic-catalogue");
  assert.equal(unavailable.expected.response.httpStatus, 503);
  assert.equal(unavailable.expected.response.body.error.code, "CAPABILITY_UNAVAILABLE");
  assert.equal(empty.expected.response.httpStatus, 200);
  assert.deepEqual(empty.expected.response.body, { items: [], nextCursor: null });
  const stale = fixtures.cases.find((entry) => entry.id === "price-expiry-visible");
  const { state } = materialize(stale, fixtures.setups);
  assert.equal(state.products[0].price.expiresAt, state.now);
  assert.equal(stale.expected.observedAt, state.products[0].price.observedAt);
  assert.equal(stale.expected.quoteEligible, false);
});

test("replay cases pin the same identity and distinguish changed normalized request", () => {
  const replay = fixtures.cases.find((entry) => entry.id === "same-key-replays-intent");
  const conflict = fixtures.cases.find((entry) => entry.id === "same-key-changed-request");
  const { state } = materialize(replay, fixtures.setups);
  const receipt = state.idempotencyReceipts[0];
  assert.deepEqual(replay.context.idempotencyIdentity, receipt.identity);
  assert.deepEqual(replay.request, receipt.request);
  assert.equal(replay.expected.intent.intentId, receipt.result.intentId);
  assert.equal(replay.expected.effects.intentsCreated, 0);
  assert.deepEqual(conflict.context.idempotencyIdentity, receipt.identity);
  assert.notDeepEqual(conflict.request, receipt.request);
  assert.equal(conflict.expected.response.body.error.code, "IDEMPOTENCY_CONFLICT");
});

test("browser observations cannot confirm payment, an order or commission", () => {
  const signals = fixtures.cases.filter((entry) => entry.id.startsWith("browser_"));
  assert.equal(signals.length, 3);
  for (const entry of signals) {
    const { state } = materialize(entry, fixtures.setups);
    assert.deepEqual(entry.expected.intent, state.intents[0]);
    assert.equal(entry.expected.intent.confirmedOrderId, null);
    assert.equal(entry.expected.intent.paymentEvidenceRef, null);
  }
});

const mutations = [
  ["invented SiS approval", (bundle) => bundle.approvedRecords.sis.push({ productId: "invented" })],
  ["live provenance", (bundle) => { bundle.setups.synthetic.products[0].provenance.kind = "observed"; }],
  ["truncated full cart", (bundle) => { bundle.cases.find((entry) => entry.id === "full-cart-pending-intent").expected.quoteSnapshot.lines.pop(); }],
  ["unpaid order", (bundle) => { bundle.cases[0].expected.effects.paidOrdersCreated = 1; }],
  ["duplicate case identity", (bundle) => { bundle.cases[1].id = bundle.cases[0].id; }],
  ["live destination allowlist", (bundle) => { bundle.checkoutDestinationCases[0].origins = ["https://example.com"]; }],
  ["automatic resend after unknown outcome", (bundle) => { bundle.cases.find((entry) => entry.id === "dispatch-outcome-unknown").expected.automaticResends = 1; }],
];

for (const [name, mutate] of mutations) {
  test(`fixture validator rejects ${name}`, () => {
    const bundle = JSON.parse(JSON.stringify(fixtures));
    mutate(bundle);
    assert.throws(() => assertFixtureIntegrity(bundle));
  });
}

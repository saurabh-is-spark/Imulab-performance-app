import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const typescript = require("typescript");
const clientRoot = fileURLToPath(new URL("../../", import.meta.url));

function loadModule(relativePath, overrides = {}) {
  const filename = path.resolve(clientRoot, relativePath);
  const source = readFileSync(filename, "utf8");
  const compiled = typescript.transpileModule(source, {
    compilerOptions: { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    process: { env: { EXPO_PUBLIC_WEARABLE_GARMIN_STATE: "enabled", EXPO_PUBLIC_WEARABLE_GARMIN_ALLOWLIST: "synthetic-client" } },
    require(specifier) {
      if (Object.hasOwn(overrides, specifier)) return overrides[specifier];
      assert.ok(specifier.startsWith("."), `Unexpected runtime dependency: ${specifier}`);
      return loadModule(path.resolve(path.dirname(filename), `${specifier}.ts`), overrides);
    },
  }, { filename });
  return exports;
}

test("client Garmin catalog stays unavailable under enabled and allowlisted rollout settings", () => {
  const catalog = loadModule("lib/wearableProviders.ts");
  const garmin = catalog.getWearableProviderDefinition("garmin");
  assert.equal(garmin.availabilityStatus, "partner_pending");
  assert.equal(garmin.featureState, "hidden");
  assert.equal(garmin.requiresPartnerApproval, true);
  assert.equal(garmin.description, catalog.GARMIN_UNAVAILABLE_REASON);
  assert.ok(Object.values(garmin.capabilities).every((capability) => capability === false));
  assert.equal(garmin.attributionText, undefined);
  const flag = catalog.getWearableProviderFlag("garmin");
  assert.equal(flag.state, "hidden");
  assert.equal(flag.testerAllowlistUserIds, undefined);
  assert.equal(flag.rolloutNote, catalog.GARMIN_UNAVAILABLE_REASON);
});

test("client and backend advertise the same Garmin capability limits", async () => {
  const catalog = loadModule("lib/wearableProviders.ts");
  const { handleGetWearableProviders } = await import("../../../imulab-backend/src/handlers/wearableHandlers.mjs");
  let serverProviders;
  handleGetWearableProviders({ res: {}, sendJson: (_response, _status, providers) => { serverProviders = providers; } });
  const server = serverProviders.find((provider) => provider.provider === "garmin");
  const client = catalog.getWearableProviderDefinition("garmin");
  for (const field of ["availabilityStatus", "featureState", "requiresPartnerApproval", "description", "capabilities"]) {
    assert.equal(JSON.stringify(server[field]), JSON.stringify(client[field]), field);
  }
});

function cycleModule(providers, nativeProfile) {
  return loadModule("services/cycleInsights.ts", {
    "./api": {
      getWearableInsightForClient: async () => ({ provider: "garmin", connection: { status: "connected" }, metrics: [{ sleepHours: 8 }] }),
      getGarminCycleSummaryForClient: async () => assert.fail("Unverified Garmin cycle transport must not be called."),
    },
    "./clientOnboarding": {
      getClientOnboardingProfile: async () => ({
        biologicalSex: "female",
        femaleHealth: { cyclePattern: "regular", averageCycleLengthDays: 29, currentCycleDay: 7 },
        wearablePreferences: { connectWearables: true, consentToShare: true, providers },
      }),
    },
    "./nativeCycleSync": { getNativeCycleProfile: async () => nativeProfile },
  });
}

test("a stale connected Garmin response cannot replace manual cycle data or claim observed Garmin data", async () => {
  const cycle = cycleModule(["garmin"], null);
  const insight = await cycle.getCycleTimingInsightForClient("synthetic-client");
  assert.equal(insight.source, "manual_profile");
  assert.equal(insight.cycleLengthDays, 29);
  assert.equal(insight.currentCycleDay, 7);
  assert.match(insight.sourceNote, /Garmin is unavailable/);
  assert.equal(insight.action, undefined);
});

test("unavailable Garmin still permits a selected native cycle source", async () => {
  const cycle = cycleModule(["garmin", "apple_health"], { source: "apple_health", cycleLengthDays: 30, currentCycleDay: 8 });
  const insight = await cycle.getCycleTimingInsightForClient("synthetic-client");
  assert.equal(insight.source, "apple_health");
  assert.equal(insight.cycleLengthDays, 30);
  assert.equal(insight.currentCycleDay, 8);
});

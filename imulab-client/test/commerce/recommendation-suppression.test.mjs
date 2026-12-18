import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import {
  abnormalMarkerNames,
  approvedMappings,
  disabledMappings,
  legacyProductIdentities,
  sisCatalogueFixtures,
} from "./fixtures/catalogue.ts";

const repositoryRoot = fileURLToPath(new URL("../../../", import.meta.url));
const providerPath = "imulab-client/services/providers/mockBackend.ts";
const databasePath = "imulab-client/lib/mockDb.ts";
const patchPath = join(repositoryRoot, "imulab-client/features/commerce/integration/mock-recommendation-suppression.patch");
const integrated = process.env.COMMERCE_VERIFY_INTEGRATED === "1";
const baselineSource = execFileSync("git", ["show", `a6f4acf:${providerPath}`], {
  cwd: repositoryRoot,
  encoding: "utf8",
});
const databaseSource = readFileSync(join(repositoryRoot, databasePath), "utf8");

function readRecommendationSource() {
  if (integrated) return readFileSync(join(repositoryRoot, providerPath), "utf8");
  const scratch = mkdtempSync(join(tmpdir(), "imulab-com01-"));
  try {
    for (const relativePath of [providerPath, databasePath]) {
      mkdirSync(dirname(join(scratch, relativePath)), { recursive: true });
      copyFileSync(join(repositoryRoot, relativePath), join(scratch, relativePath));
    }
    execFileSync("git", ["apply", "--check", patchPath], { cwd: scratch, stdio: "pipe" });
    execFileSync("git", ["apply", patchPath], { cwd: scratch, stdio: "pipe" });
    assert.equal(readFileSync(join(scratch, databasePath), "utf8"), databaseSource);
    return readFileSync(join(scratch, providerPath), "utf8");
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}`);
  assert.notEqual(start, -1, `Missing function ${name}`);
  const end = source.indexOf("\n}\n", start);
  assert.notEqual(end, -1, `Missing end of ${name}`);
  return source.slice(start, end + 2);
}

function loadPlanBuilder(source) {
  stripTypeScriptTypes(source);
  const functions = [
    "dedupeByName", "toOptionalTrimmed",
    "markerDeltaFromPreviousTests", "isWorseningTrend", "buildAiPlanFromHistory",
    ...(source.includes("function dedupeByProductId(") ? ["dedupeByProductId"] : []),
  ].map((name) => extractFunction(source, name)).join("\n");
  const context = vm.createContext({
    IMULAB_PULSE_NAME: "Synthetic plan builder",
    IMULAB_PULSE_DISCLAIMER: "Synthetic test context",
  });
  return vm.runInContext(stripTypeScriptTypes(`
    let nextId = 0;
    function makeId(prefix) { return prefix + "-" + (++nextId); }
    ${functions}
    buildAiPlanFromHistory;
  `), context, { timeout: 1000 });
}

function syntheticPanel(names, status, value) {
  return {
    name: "Synthetic panel",
    markers: names.map((name) => ({ name, status, value })),
  };
}

const buildBaselinePlan = loadPlanBuilder(baselineSource);
const buildProposedPlan = loadPlanBuilder(readRecommendationSource());
const verificationTarget = integrated ? "integrated provider" : "TL patch in temporary copy";

test("baseline reproduces magnesium receiving EPA/DHA rationale and dose", () => {
  const panel = syntheticPanel(["Ferritin"], "low", 1);
  const item = buildBaselinePlan(panel, [panel]).stackItems.find((entry) => entry.productId === "esn-p2");
  assert.equal(legacyProductIdentities.find((product) => product.id === item.productId).name, "Magnesium Bisglycinate Caps");
  assert.match(item.reason, /EPA\/DHA/);
  assert.equal(item.frequency, "2 g daily with food");
});

test(`${verificationTarget}: every legacy trigger and abnormal status suppresses product items`, () => {
  for (const name of abnormalMarkerNames) {
    for (const status of ["low", "high", "borderline"]) {
      const prior = syntheticPanel([name], status, 5);
      const panel = syntheticPanel([name], status, status === "low" ? 1 : 10);
      const result = buildProposedPlan(panel, [prior, panel], "recovery");
      assert.equal(result.stackItems.length, 0, `${name}: ${status}`);
      assert.match(result.notes, /unavailable pending approved product and clinical mappings/);
    }
  }
});

test(`${verificationTarget}: generic fallback, marker order, optimal and empty panels cannot add products`, () => {
  const scenarios = [
    syntheticPanel(["Unmapped synthetic marker", "Ferritin", "eGFR", "ALT"], "high", 10),
    syntheticPanel(["ALT", "eGFR", "Ferritin", "Unmapped synthetic marker"], "low", 1),
    syntheticPanel(["Ferritin"], "optimal", 5),
    syntheticPanel([], "optimal", 5),
  ];
  for (const panel of scenarios) {
    for (const history of [[], [panel]]) {
      assert.equal(buildProposedPlan(panel, history, "muscle performance").stackItems.length, 0);
    }
  }
});

test(`${verificationTarget}: existing retest outputs remain unchanged`, () => {
  const prior = syntheticPanel(["Ferritin"], "low", 5);
  const panel = syntheticPanel(["Ferritin"], "low", 1);
  const withoutIds = (plan) => JSON.parse(JSON.stringify(plan.testRecommendations))
    .map(({ id, ...recommendation }) => recommendation);
  assert.deepEqual(
    withoutIds(buildProposedPlan(panel, [prior, panel], "recovery")),
    withoutIds(buildBaselinePlan(panel, [prior, panel], "recovery")),
  );
});

test("catalogue identity fixtures match existing ESN records without relabelling", () => {
  const start = databaseSource.indexOf("export const esnProducts:");
  const end = databaseSource.indexOf("export const carePlans:", start);
  assert.ok(start >= 0 && end > start);
  const source = databaseSource.slice(start, end).replace("export const", "const");
  const products = vm.runInNewContext(stripTypeScriptTypes(`${source}\nesnProducts;`), {}, { timeout: 1000 });
  const identities = JSON.parse(JSON.stringify(products)).map(({ id, brand, name }) => ({ id, brand, name }));
  assert.deepEqual(identities, legacyProductIdentities);
});

test("fixture set has no approved mappings, invented SiS products, doses or co-brand permissions", () => {
  assert.equal(approvedMappings.length, 0);
  assert.deepEqual(disabledMappings.map((mapping) => mapping.productId), legacyProductIdentities.map((product) => product.id));
  for (const mapping of disabledMappings) {
    assert.equal(mapping.status, "disabled");
    assert.equal(mapping.rationale, null);
    assert.equal(mapping.dose, null);
    assert.equal(mapping.clinicalApproval, null);
  }
  for (const response of sisCatalogueFixtures) {
    assert.equal(response.status, "unavailable");
    assert.equal(response.products.length, 0);
  }
});

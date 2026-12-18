import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { demoOnlyAttribution, demoPanel } from "./fixtures/demo-panel.mjs";
import { loadTypescript } from "./load-typescript.mjs";

function pdfHarness() {
  let printedHtml;
  const pdf = loadTypescript("lib/panelPdf.ts", {
    "expo-file-system/legacy": {},
    "expo-print": { printToFileAsync: async ({ html }) => {
      printedHtml = html;
      return { uri: "file:///synthetic-report.pdf" };
    } },
    "../services/api": { computeHealthScore: () => 50 },
  });
  return { pdf, html: () => printedHtml };
}

for (const scopeMode of ["full_panel", "systems", "markers"]) {
  test(`PDF ${scopeMode} export labels results unreviewed and ignores legacy attribution`, async () => {
    const { pdf, html } = pdfHarness();
    const panel = { ...demoPanel, ...demoOnlyAttribution };
    const result = await pdf.createPanelResultsPdf({
      panel, allPanels: [panel], selectedMarkers: panel.markers,
      scopeMode, clientName: "Synthetic Athlete", ...demoOnlyAttribution,
    });
    assert.equal(result.uri, "file:///synthetic-report.pdf");
    assert.match(html(), /Clinician review: Unreviewed/);
    assert.match(html(), /No published clinician review is available for this result\./);
    assert.doesNotMatch(html(), /Practitioner Comment|Dr Comments/);
    for (const forbidden of [demoOnlyAttribution.practitionerComment, ...Object.values(demoOnlyAttribution.practitionerProfile)]) {
      assert.ok(!html().includes(forbidden), forbidden);
    }
    assert.match(html(), /HAEM/);
    assert.match(html(), /23\.4/);
  });
}

test("PDF still escapes user and result text and honours selected markers", async () => {
  const { pdf, html } = pdfHarness();
  const marker = { ...demoPanel.markers[1], rawResult: "<script>synthetic</script>" };
  const panel = { ...demoPanel, name: "<img src=x>", markers: [demoPanel.markers[0], marker] };
  await pdf.createPanelResultsPdf({ panel, allPanels: [], selectedMarkers: [marker], scopeMode: "markers", clientName: "<b>Synthetic</b>" });
  assert.match(html(), /&lt;script&gt;synthetic&lt;\/script&gt;/);
  assert.match(html(), /&lt;b&gt;Synthetic&lt;\/b&gt;/);
  assert.doesNotMatch(html(), /<img src=x>|<script>|Bicarbonate/);
});

test("an empty PDF selection does not call the printer", async () => {
  const { pdf, html } = pdfHarness();
  await assert.rejects(pdf.createPanelResultsPdf({ panel: demoPanel, allPanels: [], selectedMarkers: [], scopeMode: "markers" }), /Select at least one marker/);
  assert.equal(html(), undefined);
});

test("screen uses the same unreviewed presentation without a profile lookup or demo import", () => {
  const screen = readFileSync(new URL("../../app/(protected)/(client)/panel/[id].tsx", import.meta.url), "utf8");
  for (const field of ["title", "status", "message"]) assert.ok(screen.includes(`{UNREVIEWED_RESULT.${field}}`));
  assert.doesNotMatch(screen, /getPartnerCoachWorkspace|buildPractitionerComment|photoUrl|Dr Comments|Dr Annabel|mockDb|demo-panel/);
  const { UNREVIEWED_RESULT } = loadTypescript("features/reviews/reviewPresentation.ts");
  assert.equal(UNREVIEWED_RESULT.status, "Unreviewed");
});

test("HbA1c retains its system and nonnumeric results stay out of trends", () => {
  const { getSystemForMarker } = loadTypescript("lib/markerSystems.ts");
  const { getMarkerTrendData } = loadTypescript("lib/markerTrends.ts");
  assert.equal(getSystemForMarker("HbA1c"), "Blood Sugar & Diabetes Risk");
  assert.deepEqual(getMarkerTrendData([demoPanel], demoPanel.markers[1]), []);
  assert.deepEqual(getMarkerTrendData([demoPanel], demoPanel.markers[0]), [{ date: "2026-01-01", value: 23.4 }]);
});

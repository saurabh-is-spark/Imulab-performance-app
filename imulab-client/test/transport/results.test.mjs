import assert from "node:assert/strict";
import test from "node:test";
import { createAuthenticatedClient, ClientRequestError } from "../../lib/authenticatedClient.ts";
import { createResultsApi, toPanel } from "../../services/resultsApi.ts";

const token = "aaaa.aaaa.aaaa";
const base = "https://api.synthetic.invalid";
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const failure = async (promise, code) => assert.rejects(promise, error => error instanceof ClientRequestError && error.code === code);

const serverPanel = {
  id: "sample:alderley:IMU-SYN-0001", clientId: "principal-a", name: "ProEdge", price: 0, date: "2026-02-01", labId: "alderley",
  reportState: "corrected", revision: 2, review: { status: "unreviewed" },
  markers: [
    { id: "observation:alderley:IMU-SYN-0001:d1:ferritin:0", key: "ferritin", name: "Ferritin", value: 48, unit: "ug/L", status: "optimal", referenceRange: "30-400", rawResult: "48", numeric: true },
    { id: "observation:alderley:IMU-SYN-0001:d1:hscrp:1", key: "hscrp", name: "hs-CRP", value: null, unit: "mg/L", status: "borderline", rawResult: "<0.3", numeric: false },
  ],
};

function api(handler) {
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push({ url, init }); return handler(url, init); };
  return { calls, results: createResultsApi(createAuthenticatedClient({ baseUrl: base, getToken: () => token, fetchImpl })) };
}

test("lists and reads own panels on the reviewed routes with the bearer credential only", async () => {
  const { calls, results } = api(url => json(200, url.endsWith("/panels") ? [serverPanel] : serverPanel));
  const list = await results.list("principal-a");
  const one = await results.read("principal-a", serverPanel.id);
  assert.deepEqual(calls.map(call => call.url), [`${base}/clients/principal-a/panels`, `${base}/clients/principal-a/panels/${serverPanel.id}`]);
  for (const call of calls) assert.equal(call.init.headers.Authorization, `Bearer ${token}`);
  assert.equal(list.length, 1);
  assert.deepEqual(one, list[0]);
  assert.equal(one.reportState, "corrected");
  assert.deepEqual(one.review, { status: "unreviewed" });
  // A null server value is never charted: value 0 is a placeholder behind numeric false, the text stays in rawResult.
  assert.deepEqual(one.markers.map(m => [m.key, m.value, m.numeric, m.rawResult]), [["ferritin", 48, true, "48"], ["hscrp", 0, false, "<0.3"]]);
  assert.equal("labId" in one, false, "fields outside the client type are dropped");
});

test("a review is never assumed and the shape is checked before anything is shown", () => {
  assert.deepEqual(toPanel({ ...serverPanel, review: undefined }).review, { status: "unreviewed" });
  assert.deepEqual(toPanel({ ...serverPanel, review: { status: "approved" } }).review, { status: "unreviewed" });
  assert.deepEqual(toPanel({ ...serverPanel, review: { status: "reviewed" } }).review, { status: "reviewed" });
  assert.equal(toPanel({ ...serverPanel, reportState: "draft" }).reportState, null);
  assert.equal(toPanel({ ...serverPanel, markers: [{ ...serverPanel.markers[0], value: "48" }] }), null, "a string value is rejected");
  assert.equal(toPanel({ ...serverPanel, markers: [{ ...serverPanel.markers[0], status: "critical" }] }), null);
  assert.equal(toPanel({ ...serverPanel, id: "../x" }), null);
  assert.equal(toPanel({ ...serverPanel, date: "01/02/2026" }), null);
  assert.equal(toPanel(null), null);
});

test("denial, sign-in and shape failures surface as distinct errors and never as an empty success", async () => {
  await failure(api(() => json(403, { error: { code: "ACCESS_DENIED" } })).results.list("principal-a"), "ACCESS_DENIED");
  await failure(api(() => json(404, { error: { code: "NOT_FOUND" } })).results.read("principal-a", "sample:alderley:X"), "REJECTED");
  await failure(api(() => json(503, { error: { code: "CAPABILITY_UNAVAILABLE" } })).results.list("principal-a"), "UNAVAILABLE");
  await failure(api(() => json(200, { panels: [] })).results.list("principal-a"), "UNAVAILABLE");
  await failure(api(() => json(200, [{ ...serverPanel, markers: "none" }])).results.list("principal-a"), "UNAVAILABLE");
  const { calls, results } = api(() => json(200, []));
  await failure(results.list("principal a"), "REJECTED");
  await failure(results.read("principal-a", "x?y=1"), "REJECTED");
  await failure(results.read("principal-a", ".."), "REJECTED");
  await failure(results.read("principal-a", "a%2Fb"), "REJECTED");
  const transport = createAuthenticatedClient({ baseUrl: base, getToken: () => token, fetchImpl: async () => json(200, {}) });
  for (const path of ["/clients/a/../profile", "/clients//panels", "/clients/./panels", "/clients/a/panels/.", "/x%3Ay", "/x?y", "/x#y"]) await failure(transport.request(path), "REJECTED");
  await transport.request("/clients/a/panels/sample:alderley:IMU-SYN-0001.v2");
  assert.equal(calls.length, 0, "malformed identifiers are never sent");
  assert.deepEqual(await api(() => json(200, [])).results.list("principal-a"), []);
});

import assert from "node:assert/strict";
import test from "node:test";
import { createAuthenticatedClient, ClientRequestError } from "../../lib/authenticatedClient.ts";
import { createOrdersApi, orderablePanelFor, toLabOrder } from "../../services/ordersApi.ts";

const token = "aaaa.aaaa.aaaa";
const base = "https://api.synthetic.invalid";
const key = "6f1c2d3e-4b5a-4c6d-8e9f-0a1b2c3d4e5f";
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const failure = async (promise, code, serverCode) => assert.rejects(promise, error => error instanceof ClientRequestError && error.code === code && (serverCode === undefined || error.serverCode === serverCode));

const serverOrder = { id: "order:alderley:IMUSYN-ABCDEFGHJKLM", labId: "alderley", externalSampleId: "IMUSYN-ABCDEFGHJKLM", panelName: "ProEdge", state: "ordered",
  attempts: 1, lastAttemptAt: "2026-11-02T10:00:01Z", message: "Order accepted by the laboratory.", detail: null, createdAt: "2026-11-02T10:00:00Z", updatedAt: "2026-11-02T10:00:01Z" };

function api(handler) {
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push({ url, init }); return handler(url, init); };
  return { calls, orders: createOrdersApi(createAuthenticatedClient({ baseUrl: base, getToken: () => token, fetchImpl })) };
}

test("places and lists orders on the LAB-06 routes with the bearer credential and one idempotency key per tap", async () => {
  const { calls, orders } = api((url, init) => json(init.method === "POST" ? 201 : 200, init.method === "POST" ? serverOrder : [serverOrder]));
  const placed = await orders.place("principal-a", "ProEdge", key);
  const listed = await orders.list("principal-a");
  assert.deepEqual(calls.map(call => [call.init.method ?? "GET", call.url]), [["POST", `${base}/clients/principal-a/orders`], ["GET", `${base}/clients/principal-a/orders`]]);
  for (const call of calls) assert.equal(call.init.headers.Authorization, `Bearer ${token}`);
  assert.deepEqual(JSON.parse(calls[0].init.body), { panel: "ProEdge", idempotencyKey: key }, "the athlete is never named in the body");
  assert.deepEqual(placed, serverOrder);
  assert.deepEqual(listed, [placed]);
  assert.equal(orderablePanelFor("ProEdge Performance Panel"), "ProEdge");
  assert.equal(orderablePanelFor("StrongState: Drive"), "StrongState");
  assert.equal(orderablePanelFor("PowerForm: Prestige"), "PowerForm");
  assert.equal(orderablePanelFor("Everything Panel"), null);
  assert.equal(orderablePanelFor(undefined), null);
});

test("the state is never assumed and refusals keep the server's reason", async () => {
  assert.equal(toLabOrder({ ...serverOrder, state: "accepted" }), null);
  assert.equal(toLabOrder({ ...serverOrder, attempts: "1" }), null);
  assert.equal(toLabOrder({ ...serverOrder, id: "../x" }), null);
  assert.equal(toLabOrder({ ...serverOrder, externalSampleId: undefined }), null);
  assert.equal(toLabOrder({ ...serverOrder, state: "failed", detail: "Invalid testPanel" }).detail, "Invalid testPanel");
  assert.equal(toLabOrder({ ...serverOrder, labId: "alderley", extra: true }).extra, undefined, "fields outside the type are dropped");
  await failure(api(() => json(409, { error: { code: "PROFILE_INCOMPLETE", missing: ["sex"] } })).orders.place("principal-a", "ProEdge", key), "CONFLICT", "PROFILE_INCOMPLETE");
  await failure(api(() => json(409, { error: { code: "ORDER_IN_PROGRESS" } })).orders.place("principal-a", "ProEdge", key), "CONFLICT", "ORDER_IN_PROGRESS");
  await failure(api(() => json(403, { error: { code: "ACCESS_DENIED" } })).orders.place("principal-a", "ProEdge", key), "ACCESS_DENIED");
  await failure(api(() => json(503, { error: { code: "CAPABILITY_UNAVAILABLE" } })).orders.list("principal-a"), "UNAVAILABLE");
  await failure(api(() => json(201, { ...serverOrder, state: "shipped" })).orders.place("principal-a", "ProEdge", key), "UNAVAILABLE");
  await failure(api(() => json(200, { orders: [] })).orders.list("principal-a"), "UNAVAILABLE");
  const { calls, orders } = api(() => json(201, serverOrder));
  await failure(orders.place("principal-a", "Everything", key), "REJECTED");
  await failure(orders.place("principal a", "ProEdge", key), "REJECTED");
  assert.equal(calls.length, 0, "a refused request is never sent");
});

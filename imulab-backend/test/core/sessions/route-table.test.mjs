import { networkAttempts } from "./http-local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { httpFixture } from "./application-http-fixture.mjs";
import { routeTable, matchRoute } from "../../../src/routes/table.mjs";

test("CORE-06 route table: every route is classified and the matcher never guesses", () => {
  const kinds = new Set(["public", "protected", "service", "unavailable"]);
  for (const entry of routeTable) {
    assert.ok(kinds.has(entry.kind), entry.pattern);
    assert.ok(entry.methods.length > 0 && entry.methods.every(method => /^[A-Z]+$/.test(method)), entry.pattern);
    if (entry.kind === "unavailable") assert.match(entry.ticket, /^[A-Z]+-\d+$/, entry.pattern);
    else assert.ok(["session", "profile", "blood", "orders", "lab"].includes(entry.handler), entry.pattern);
  }
  assert.equal(routeTable.filter(entry => entry.kind === "public").length, 1, "only health is public");
  assert.deepEqual(matchRoute("GET", "/nope"), { found: false });
  assert.deepEqual(matchRoute("GET", "/profile/"), { found: false });
  assert.deepEqual(matchRoute("GET", "/clients/../profile"), { found: false });
  assert.deepEqual(matchRoute("GET", "/clients//panels"), { found: false });
  assert.equal(matchRoute("DELETE", "/profile").entry, null);
  assert.deepEqual(matchRoute("DELETE", "/profile").allowed, ["GET", "PUT"]);
  assert.equal(matchRoute("POST", "/integrations/garmin/webhooks/push").entry.kind, "unavailable", "literal garmin beats :labId");
  assert.deepEqual(matchRoute("POST", "/integrations/alderley/webhooks/results").params, { labId: "alderley" });
  assert.equal(matchRoute("GET", "/clients/a/panels").entry.kind, "protected");
  assert.equal(matchRoute("POST", "/clients/a/panels").entry.kind, "unavailable");
  assert.equal(matchRoute("GET", "/panels").entry.kind, "unavailable", "the unscoped panel list from the prototype is closed");
});

test("CORE-06 over HTTP: unknown, wrong method and unavailable routes are refused for everyone before any handler", { timeout: 120000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  suite.after(async () => {
    await fixture.dispose();
    assert.equal(existsSync(store.database.directory), false);
    assert.deepEqual(networkAttempts, []);
  });
  const input = await fixture.reset();
  const token = input.request.token;
  // Refusals share the strict admission bucket, so each probe gets its own server as the dispatch test does.
  const refused = async (request, status, code) => {
    const probe = await fixture.open({ profile: { collection: "athleteProfiles" } });
    const response = await probe.request(request);
    await probe.close();
    assert.equal(response.status, status, `${request.method ?? "GET"} ${request.path}: ${response.text}`);
    assert.equal(response.body.error.code, code);
    assert.equal(response.headers["cache-control"], "no-store");
    assert.equal(response.headers.connection, "close");
    return response;
  };
  const before = store.state.sql.length;
  for (const tokenCase of [undefined, token]) {
    await refused({ token: tokenCase, path: "/nope" }, 404, "NOT_FOUND");
    await refused({ token: tokenCase, path: "/profile/" }, 404, "NOT_FOUND");
    const method = await refused({ token: tokenCase, method: "DELETE", path: "/profile" }, 405, "METHOD_NOT_ALLOWED");
    assert.equal(method.headers.allow, "GET, PUT");
    await refused({ token: tokenCase, path: "/panels" }, 503, "CAPABILITY_UNAVAILABLE");
    await refused({ token: tokenCase, path: "/users" }, 503, "CAPABILITY_UNAVAILABLE");
    await refused({ token: tokenCase, method: "POST", path: "/auth/login", body: "{}" }, 503, "CAPABILITY_UNAVAILABLE");
    await refused({ token: tokenCase, path: "/partners/p/clients" }, 503, "CAPABILITY_UNAVAILABLE");
    await refused({ token: tokenCase, method: "POST", path: "/integrations/garmin/webhooks/push", body: "{}" }, 503, "CAPABILITY_UNAVAILABLE");
    // Blood routes exist but are not enabled on this server: unavailable, not a silent 200 or a prototype store.
    await refused({ token: tokenCase, path: "/clients/principal-a/panels" }, 503, "CAPABILITY_UNAVAILABLE");
    await refused({ token: tokenCase, method: "POST", path: "/integrations/alderley/webhooks/results", body: "{}" }, 503, "CAPABILITY_UNAVAILABLE");
  }
  assert.equal(store.state.sql.length, before, "refusals touch no database");
  // A classified protected route still works and still denies by default.
  const app = await fixture.open({ profile: { collection: "athleteProfiles" } });
  const session = await app.request({ method: "POST", token, body: "{}" });
  assert.equal(session.status, 200, session.text);
  await refused({ token, path: "/profile" }, 403, "ACCESS_DENIED");
  await app.close();
});

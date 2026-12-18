import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequestAdmission } from "../../../src/http.mjs";
import { classifyRequestAdmission } from "../../../src/router.mjs";

function consume(admission, group, count) {
  for (let index = 0; index < count; index += 1) {
    const lease = admission.acquire(group);
    assert.equal(lease.accepted, true, `${group} admission ${index + 1}`);
    lease.release();
  }
}

test("fixed burst/refill budgets and exact rounded Retry-After apply to every group", () => {
  for (const [group, capacity, refillTime, wait] of [
    ["standard", 120, 500, 1], ["auth", 12, 5000, 5],
    ["expensive", 24, 5000, 5], ["health", 120, 500, 1],
  ]) {
    let clock = 0;
    const admission = createRequestAdmission({ now: () => clock });
    consume(admission, group, capacity);
    assert.deepEqual(admission.acquire(group), { accepted: false, retryAfter: wait });
    clock = refillTime - 1;
    assert.deepEqual(admission.acquire(group), { accepted: false, retryAfter: 1 });
    clock = refillTime;
    consume(admission, group, 1);
    assert.equal(admission.acquire(group).accepted, false);
    clock = 1e12;
    consume(admission, group, capacity);
    assert.equal(admission.acquire(group).accepted, false);
  }
  let clock = 0;
  const admission = createRequestAdmission({ now: () => clock });
  consume(admission, "auth", 12);
  for (const [time, retryAfter] of [[1000, 4], [2500, 3], [4000, 1], [4999, 1]]) {
    clock = time;
    assert.deepEqual(admission.acquire("auth"), { accepted: false, retryAfter });
  }
});

test("rollback and invalid clocks never mint tokens or bypass admission", () => {
  let clock = 10000;
  const admission = createRequestAdmission({ now: () => { if (clock === "throw") throw new Error("SECRET"); return clock; } });
  consume(admission, "auth", 12);
  for (const value of [9999, 0, -1, NaN, Infinity, "15000", null, "throw"]) {
    clock = value;
    assert.deepEqual(admission.acquire("auth"), { accepted: false, retryAfter: 1 });
  }
  clock = 10000;
  assert.deepEqual(admission.acquire("auth"), { accepted: false, retryAfter: 5 });
  clock = 15000;
  consume(admission, "auth", 1);
  assert.equal(admission.acquire("auth").accepted, false);
  const invalid = createRequestAdmission({ now: () => NaN });
  assert.equal(invalid.acquire("health").accepted, false);
});

test("group rejection consumes no global budget and global rejection consumes no group budget", () => {
  const grouped = createRequestAdmission({ now: () => 0 });
  consume(grouped, "auth", 12);
  for (let index = 0; index < 1000; index += 1) assert.equal(grouped.acquire("auth").accepted, false);
  consume(grouped, "standard", 108);
  assert.equal(grouped.acquire("standard").accepted, false);
  let clock = 0;
  const global = createRequestAdmission({ now: () => clock });
  consume(global, "standard", 120);
  for (let index = 0; index < 1000; index += 1) {
    assert.equal(global.acquire("auth").accepted, false);
    assert.equal(global.acquire("expensive").accepted, false);
  }
  clock = 60000;
  consume(global, "auth", 12);
  consume(global, "expensive", 24);
  consume(global, "standard", 84);
  assert.equal(global.acquire("standard").accepted, false);
});

test("active limits are atomic, global across work groups, and separately reserve health", () => {
  const admission = createRequestAdmission({ now: () => 0 });
  const auth = [admission.acquire("auth"), admission.acquire("auth")];
  const expensive = [admission.acquire("expensive"), admission.acquire("expensive")];
  assert.equal(admission.acquire("auth").accepted, false);
  assert.equal(admission.acquire("expensive").accepted, false);
  const standard = Array.from({ length: 4 }, () => admission.acquire("standard"));
  assert.equal([...auth, ...expensive, ...standard].every((lease) => lease.accepted), true);
  assert.deepEqual(admission.acquire("standard"), { accepted: false, retryAfter: 1 });
  const health = [admission.acquire("health"), admission.acquire("health")];
  assert.equal(health.every((lease) => lease.accepted), true);
  assert.deepEqual(admission.acquire("health"), { accepted: false, retryAfter: 1 });
  for (let index = 0; index < 10; index += 1) auth[0].release();
  const replacement = admission.acquire("auth");
  assert.equal(replacement.accepted, true);
  assert.equal(admission.acquire("standard").accepted, false);
  for (const lease of [...auth, ...expensive, ...standard, ...health, replacement]) lease.release();
  consume(admission, "standard", 111);
  assert.equal(admission.acquire("standard").accepted, false);
});

test("health token exhaustion cannot consume work tokens or vice versa", () => {
  const admission = createRequestAdmission({ now: () => 0 });
  consume(admission, "health", 120);
  assert.equal(admission.acquire("health").accepted, false);
  consume(admission, "standard", 120);
  assert.equal(admission.acquire("standard").accepted, false);
});

test("unknown adversarial keys cannot grow controller state, spend capacity or schedule timers", (context) => {
  context.mock.method(globalThis, "setTimeout", () => { throw new Error("Admission must not schedule timers."); });
  let clockCalls = 0;
  const admission = createRequestAdmission({ now: () => { clockCalls += 1; return 0; } });
  assert.equal(Object.isFrozen(admission), true);
  for (let index = 0; index < 10000; index += 1) {
    assert.deepEqual(admission.acquire(`/caller/${index}`), { accepted: false, retryAfter: 1 });
  }
  for (const group of [undefined, null, "__proto__", "constructor", {}, ["health"]]) assert.equal(admission.acquire(group).accepted, false);
  assert.deepEqual(Reflect.ownKeys(admission), ["acquire"]);
  assert.equal(clockCalls, 0);
  consume(admission, "standard", 120);
  consume(admission, "health", 120);
});

test("TL classification normalizes router-equivalent paths without using identity or query keys", () => {
  for (const url of ["/auth/login", "/auth//login/", "/./auth/login?client=x", "/unused/../auth/login", "/unused/%2e%2e/auth/login"]) {
    assert.equal(classifyRequestAdmission({ method: "post", url, headers: { "x-forwarded-for": "health", authorization: "secret" } }), "auth");
  }
  for (const url of ["/clients/one/ai/summary", "/clients//two/ai/recommendations/", "/clients/three/ai/qa?role=health",
    "/unused/../clients/four/panels", "/integrations/one/reconcile", "/integrations//two/reconcile/", "/clients/three/ai/./qa"]) {
    assert.equal(classifyRequestAdmission({ method: "POST", url }), "expensive");
  }
  assert.equal(classifyRequestAdmission({ method: "get", url: "/./health/?work=1" }), "health");
  for (const url of ["/unknown", "/clients/id/ai/unknown", "/auth/login/extra", "/health"]) {
    assert.equal(classifyRequestAdmission({ method: "POST", url }), "standard");
  }
});

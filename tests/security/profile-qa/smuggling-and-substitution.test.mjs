// QA probe 3: token substitution, header and body smuggling, route confusion on /profile.
import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { httpFixture, networkAttempts, saveBody, profileRows, twoAthletes } from "./helpers.mjs";

test("QA smuggling: /profile cannot be steered to another athlete", { timeout: 240000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  suite.after(async () => {
    await fixture.dispose();
    assert.equal(existsSync(store.database.directory), false);
    assert.deepEqual(networkAttempts, []);
  });

  await suite.test("A's data is invisible to B whatever B sends", async () => {
    const { app, tokenA, tokenB } = await twoAthletes(fixture);
    const ok = await app.request({ method: "PUT", token: tokenA, path: "/profile", body: saveBody(0, { notes: "SECRET-A-NOTE" }) });
    assert.equal(ok.status, 200);
    const leaks = [];
    const probe = async (label, options) => {
      const r = await app.request(options);
      if (r.text.includes("SECRET-A-NOTE")) leaks.push(`${label}: ${r.status}`);
      return r;
    };
    // Identity hints that must be ignored.
    for (const [name, value] of [["X-Forwarded-User", "principal-a"], ["X-Imulab-Principal", "principal-a"], ["X-User-Id", "principal-a"],
      ["X-Original-URL", "/profile?id=principal-a"], ["X-HTTP-Method-Override", "PUT"], ["Forwarded", "for=principal-a"]]) {
      const r = await probe(`hint ${name}`, { token: tokenB, path: "/profile", headers: { [name]: value } });
      assert.ok([200, 401].includes(r.status), `${name}: ${r.status}`);
      if (r.status === 200) assert.deepEqual(r.body, { version: 0, profile: null, updatedAt: null }, name);
    }
    // Path and query tricks.
    for (const path of ["/profile?id=principal-a", "/profile?clientId=principal-a", "/profile/", "/Profile", "/profile%2f", "/profile/principal-a",
      "/profile;id=principal-a", "//profile", "/profile#x", "/./profile", "/profile%00"]) {
      const r = await probe(`path ${path}`, { token: tokenB, path });
      assert.ok(r.status >= 400 || r.body?.profile === null, `${path}: ${r.status} ${r.text}`);
    }
    // Two Authorization headers (A's and B's), in both orders, via raw headers.
    for (const order of [[tokenA, tokenB], [tokenB, tokenA]]) {
      const r = await probe("duplicate Authorization", { path: "/profile", headers: ["Authorization", `Bearer ${order[0]}`, "Authorization", `Bearer ${order[1]}`] });
      assert.equal(r.status, 401, r.text);
      const w = await app.request({ method: "PUT", path: "/profile", body: saveBody(0), headers: ["Authorization", `Bearer ${order[0]}`, "authorization", `Bearer ${order[1]}`,
        "Content-Type", "application/json", "Content-Length", String(Buffer.byteLength(saveBody(0)))] });
      assert.equal(w.status, 401, w.text);
    }
    // Comma-joined and alternate credential carriers.
    for (const headers of [{ Authorization: `Bearer ${tokenB}, Bearer ${tokenA}` }, { Authorization: `Bearer ${tokenB} ${tokenA}` },
      { Authorization: `Bearer ${tokenB}`, Cookie: `token=${tokenA}` }, { Authorization: `Bearer ${tokenB}`, "X-Access-Token": tokenA },
      { Authorization: `Bearer ${tokenB}`, "Proxy-Authorization": `Bearer ${tokenA}` }]) {
      const r = await probe(`carrier ${Object.keys(headers)}`, { path: "/profile", headers });
      assert.equal(r.status, 401, JSON.stringify(headers).slice(0, 40) + r.text);
    }
    // Token in the query string must be neither accepted nor reflected.
    const q = await probe("query token", { path: `/profile?access_token=${tokenA}` });
    assert.equal(q.status, 401); assert.equal(q.text.includes(tokenA), false);
    assert.deepEqual(leaks, []);
    await app.close();
  });

  await suite.test("body smuggling: identity fields, prototype keys, duplicate keys, GET bodies, bad content types", async () => {
    const { app, tokenB } = await twoAthletes(fixture);
    const put = (body, headers = {}) => app.request({ method: "PUT", token: tokenB, path: "/profile", body, headers });
    const base = { expectedVersion: 0, profile: { goals: [], mainIssues: [] } };
    const rejected = [
      JSON.stringify({ ...base, clientId: "principal-a" }),
      JSON.stringify({ ...base, profile: { ...base.profile, clientId: "principal-a" } }),
      JSON.stringify({ ...base, profile: { ...base.profile, id: "principal-a", revision: 99 } }),
      '{"expectedVersion":0,"profile":{"goals":[],"mainIssues":[]},"__proto__":{"clientId":"principal-a"}}',
      '{"expectedVersion":0,"profile":{"goals":[],"mainIssues":[],"__proto__":{"x":1}}}',
      '{"expectedVersion":0,"profile":{"goals":[],"mainIssues":[],"constructor":{"prototype":{"x":1}}}}',
      JSON.stringify({ ...base, profile: { ...base.profile, token: "x" } }),
      JSON.stringify({ ...base, expectedVersion: "0" }), JSON.stringify({ ...base, expectedVersion: 0.5 }),
      JSON.stringify({ ...base, expectedVersion: -1 }), JSON.stringify({ ...base, expectedVersion: 1e20 }),
      JSON.stringify({ ...base, profile: { ...base.profile, heightCm: "171" } }),
      JSON.stringify({ ...base, profile: { ...base.profile, goals: "a" } }),
      "[]", "null", "0", '"x"', "",
    ];
    for (const body of rejected) {
      const r = await put(body);
      assert.equal(r.status, 400, `${body.slice(0, 80)} => ${r.status} ${r.text}`);
    }
    assert.equal((await profileRows(store)).length, 0);
    // Duplicate keys: JSON.parse keeps the last; the stored value must be exactly what validation saw.
    const dup = await put('{"expectedVersion":9,"expectedVersion":0,"profile":{"goals":[],"mainIssues":[],"notes":"first","notes":"second"}}');
    assert.equal(dup.status, 200, dup.text);
    assert.equal(dup.body.profile.notes, "second");
    // Content type and encoding.
    for (const headers of [{ "Content-Type": "text/plain" }, { "Content-Type": "application/json; charset=utf-16" }, { "Content-Encoding": "gzip" }]) {
      const r = await put(JSON.stringify({ ...base, expectedVersion: 1 }), headers);
      assert.equal(r.status, 400, JSON.stringify(headers));
    }
    // GET with a body is refused unless it is an empty object; a body naming another athlete is never read.
    const g1 = await app.request({ token: tokenB, path: "/profile", method: "GET", body: '{"clientId":"principal-a"}' });
    assert.equal(g1.status, 400);
    // Content-Length / Transfer-Encoding conflict (request smuggling) must not yield a 200.
    const smuggle = await app.request({ method: "PUT", path: "/profile", headers: ["Authorization", `Bearer ${tokenB}`, "Content-Type", "application/json",
      "Content-Length", "5", "Transfer-Encoding", "chunked"], body: "0\r\n\r\n" }).catch(error => ({ status: `socket-error:${error.code}` }));
    assert.notEqual(smuggle.status, 200);
    await app.close();
  });

  await suite.test("other methods and neighbouring routes never expose or alter profiles", async () => {
    const { app, tokenA, tokenB } = await twoAthletes(fixture);
    await app.request({ method: "PUT", token: tokenA, path: "/profile", body: saveBody(0, { notes: "SECRET-A-NOTE" }) });
    for (const method of ["POST", "PATCH", "DELETE", "HEAD", "OPTIONS", "TRACE"]) {
      const r = await app.request({ method, token: tokenB, path: "/profile", body: method === "POST" || method === "PATCH" ? "{}" : undefined })
        .catch(error => ({ status: `socket-error:${error.code}`, text: "" }));
      assert.ok(r.status !== 200 || r.body === null || r.body?.profile === null, `${method}`);
      assert.equal(String(r.text).includes("SECRET-A-NOTE"), false);
    }
    for (const path of ["/plans", "/panels", "/profiles", "/profile/history", "/athlete_profiles"]) {
      const r = await app.request({ token: tokenB, path });
      assert.equal(r.status, 404, `${path} ${r.status}`);
    }
    const rows = await profileRows(store);
    assert.equal(rows.length, 1); assert.equal(rows[0].revision, 1);
    await app.close();
  });
});

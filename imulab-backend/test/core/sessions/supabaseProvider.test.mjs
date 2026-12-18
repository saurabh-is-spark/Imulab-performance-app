import { networkAttempts } from "../platform-e1/boundary-candidate/local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import https from "node:https";
import { checkServerIdentity, rootCertificates } from "node:tls";
import { EventEmitter } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { createSupabaseProvider } from "../../../src/auth/supabaseProvider.mjs";

const issuer = "https://abcdefghijklmnopqrst.supabase.co/auth/v1";
const config = { projectRef: "abcdefghijklmnopqrst", issuer, jwksUrl: `${issuer}/.well-known/jwks.json`,
  publishableKey: "sb_publishable_SYNTHETIC_PROVIDER_ONLY", budgets: { requestMs: 1000, responseBytes: 32768,
    headerBytes: 8192, jwksCacheMs: 60000, jwksCooldownMs: 20, jwksMaxKeys: 8 } };
const nowMs = 1900000000000;
const subject = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const otherSubject = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const claims = { iss: issuer, aud: "authenticated", sub: subject, session_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  iat: nowMs / 1000, exp: nowMs / 1000 + 900, role: "authenticated", aal: "aal1", is_anonymous: false,
  imulab_session_started_ms: nowMs - 5000 };
const invalid = { code: "INVALID_CREDENTIAL", status: 401 };
const unavailable = { code: "AUTHENTICATION_UNAVAILABLE", status: 503 };
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data),
  { status, headers: { "content-type": "application/json", ...headers } });

test("supported provider binding: synthetic signatures and local transport only", { timeout: 20000 }, async suite => {
  const first = await generateKeyPair("ES256", { extractable: true });
  const second = await generateKeyPair("ES256", { extractable: true });
  const firstJwk = { ...await exportJWK(first.publicKey), kid: "first", alg: "ES256", use: "sig" };
  const secondJwk = { ...await exportJWK(second.publicKey), kid: "second", alg: "ES256", use: "sig" };
  const sign = (payload = claims, header = {}, key = first.privateKey) => new SignJWT(payload)
    .setProtectedHeader({ alg: "ES256", kid: "first", ...header }).sign(key);
  const token = await sign();
  const tokenB = await sign({ ...claims, sub: otherSubject });
  const fixture = (handler, patch = {}) => {
    const calls = [];
    const adapter = createSupabaseProvider({ ...config, ...patch }, { transport: async (url, options) => {
      calls.push({ url, options });
      assert.ok([config.jwksUrl, `${issuer}/user`, `${issuer}/logout?scope=local`].includes(url));
      assert.equal(options.redirect, "error"); assert.equal(options.cache, "no-store");
      assert.equal(options.headers.apikey, config.publishableKey); assert.equal(options.headers["Cache-Control"], "no-store");
      assert.equal(options.body, undefined); assert.ok(options.signal instanceof AbortSignal);
      const response = await handler?.(url, options, calls.length);
      return response ?? (url === config.jwksUrl ? json({ keys: [firstJwk] }) : url.endsWith("/user")
        ? json({ id: subject, is_anonymous: false }) : new Response(null, { status: 204 }));
    } });
    return { ...adapter, calls, verifyToken: (value = token, details = {}) => adapter.verify(value, { nowMs, issuer, ...details }) };
  };
  suite.after(() => { assert.deepEqual(networkAttempts, []); suite.diagnostic("zero provider/network calls; no disposable database required"); });

  await suite.test("positive jose verification returns only required claims and caches public keys only", async () => {
    const local = fixture();
    const enriched = await sign({ ...claims, email: "private@example.invalid", access_token: "PRIVATE_MARKER" });
    assert.deepEqual(await local.verifyToken(enriched), claims);
    assert.deepEqual(await local.verifyToken(), claims);
    assert.equal(local.calls.length, 1); assert.equal(local.calls[0].options.headers.Authorization, undefined);
    assert.deepEqual(await local.provider.check(token), { status: "valid", subject });
    assert.deepEqual(await local.provider.check(token), { status: "valid", subject });
    assert.equal(local.calls.length, 3);
    assert.ok(local.calls.slice(1).every(call => call.options.headers.Authorization === `Bearer ${token}`));
  });

  for (const [name, patch] of Object.entries({ issuer: { iss: "https://wrong.example/auth/v1" }, audience: { aud: ["authenticated"] },
    subject: { sub: "invalid" }, session: { session_id: "invalid" }, role: { role: "service_role" }, anonymous: { is_anonymous: true },
    assurance: { aal: "aal3" }, expired: { iat: nowMs / 1000 - 900, exp: nowMs / 1000 },
    lifetime: { exp: nowMs / 1000 + 901 }, notBefore: { nbf: nowMs / 1000 + 1 },
    futureIat: { iat: nowMs / 1000 + 31, exp: nowMs / 1000 + 900 }, futureAnchor: { imulab_session_started_ms: nowMs + 1 },
    fractionalAnchor: { imulab_session_started_ms: nowMs - 0.5 } })) {
    await suite.test(`verified ${name} claim cannot pass human authority`, async () => {
      await assert.rejects(fixture().verifyToken(await sign({ ...claims, ...patch })), invalid);
    });
  }

  await suite.test("exact future-iat allowance and zero exp/nbf leeway", async () => {
    const local = fixture();
    const future = await sign({ ...claims, iat: nowMs / 1000 + 30 });
    assert.equal((await local.verifyToken(future)).iat, claims.iat + 30);
    await assert.rejects(local.verifyToken(future, { nowMs: nowMs - 1 }), invalid);
    const before = await sign({ ...claims, nbf: nowMs / 1000 });
    assert.equal((await local.verifyToken(before)).nbf, claims.iat);
    await assert.rejects(local.verifyToken(before, { nowMs: nowMs - 1 }), invalid);
    assert.equal((await local.verifyToken(token, { nowMs: claims.exp * 1000 - 1 })).exp, claims.exp);
    await assert.rejects(local.verifyToken(token, { nowMs: claims.exp * 1000 }), invalid);
  });

  await suite.test("missing required anchor, wrong signature and non-ES256 are invalid", async () => {
    const local = fixture();
    const missing = { ...claims }; delete missing.imulab_session_started_ms;
    await assert.rejects(local.verifyToken(await sign(missing)), invalid);
    await assert.rejects(local.verifyToken(await sign(claims, {}, second.privateKey)), invalid);
    const hmac = await new SignJWT(claims).setProtectedHeader({ alg: "HS256", kid: "first" }).sign(new Uint8Array(32));
    await assert.rejects(local.verifyToken(hmac), invalid);
  });

  await suite.test("token-selected keys/URLs and malformed credentials never cause transport", async () => {
    const local = fixture();
    for (const name of ["jku", "x5u", "jwk", "x5c"]) await assert.rejects(local.verifyToken(await sign(claims,
      { [name]: "https://untrusted.invalid/key" })), invalid);
    for (const value of ["", "opaque", "x".repeat(16385), "sb_secret_SYNTHETIC"]) await assert.rejects(local.verifyToken(value), invalid);
    assert.equal(local.calls.length, 0);
  });

  await suite.test("fixed configuration rejects admin keys, URLs and absent/invalid budgets", async () => {
    for (const patch of [{ projectRef: "../other" }, { issuer: "https://elsewhere.invalid/auth/v1" },
      { jwksUrl: `${issuer}/keys` }, { publishableKey: "sb_secret_SYNTHETIC" }, { publishableKey: token }, { budgets: undefined },
      { budgets: { ...config.budgets, requestMs: 0 } }, { budgets: { ...config.budgets, responseBytes: 1048577 } }]) {
      assert.throws(() => createSupabaseProvider({ ...config, ...patch }), unavailable);
    }
    const local = fixture();
    await assert.rejects(local.verifyToken(token, { issuer: "https://other.invalid/auth/v1" }), unavailable);
    await assert.rejects(local.verifyToken(token, { nowMs: NaN }), unavailable);
    assert.equal(local.calls.length, 0);
  });

  await suite.test("bounded rotation: cooldown, one refresh and no retry for missing kid", async () => {
    let rotated = false;
    const local = fixture(url => url === config.jwksUrl ? json({ keys: rotated ? [firstJwk, secondJwk] : [firstJwk] }) : undefined);
    const newer = await sign(claims, { kid: "second" }, second.privateKey);
    await local.verifyToken();
    await assert.rejects(local.verifyToken(newer), invalid);
    assert.equal(local.calls.length, 1);
    rotated = true; await delay(25);
    assert.equal((await local.verifyToken(newer)).sub, subject); assert.equal(local.calls.length, 2);
    await delay(25);
    await assert.rejects(local.verifyToken(await sign(claims, { kid: "absent" })), invalid);
    assert.equal(local.calls.length, 3);
  });

  await suite.test("concurrent cold verification shares only one public-key fetch", async () => {
    const local = fixture(async url => { if (url === config.jwksUrl) { await delay(20); return json({ keys: [firstJwk] }); } });
    const result = await Promise.all([local.verifyToken(), local.verifyToken(tokenB)]);
    assert.deepEqual(result.map(value => value.sub), [subject, otherSubject]); assert.equal(local.calls.length, 1);
  });

  await suite.test("expired public-key cache cannot fall back during an outage", async () => {
    let outage = false;
    const local = fixture(() => outage ? json({ code: "PRIVATE_PROVIDER_ERROR" }, 503) : undefined,
      { budgets: { ...config.budgets, jwksCacheMs: 30, jwksCooldownMs: 5 } });
    await local.verifyToken(); outage = true; await delay(35);
    await assert.rejects(local.verifyToken(), unavailable); assert.equal(local.calls.length, 2);
  });

  await suite.test("malformed, duplicate, private and excessive JWKS are uncertainty, not credentials", async () => {
    for (const data of [{ keys: [] }, { keys: [firstJwk, firstJwk] }, { keys: [{ ...firstJwk, d: "PRIVATE_KEY" }] },
      { keys: [{ ...firstJwk, x: "bad" }] }, { keys: [{ ...firstJwk, key_ops: ["sign"] }] },
      { keys: [{ ...firstJwk, key_ops: ["verify", "verify"] }] }, { keys: [{ ...firstJwk, use: null }] },
      { keys: [{ ...firstJwk, x: "A".repeat(43), y: "A".repeat(43) }] },
      { keys: Array.from({ length: 9 }, (_, index) => ({ ...firstJwk, kid: String(index) })) }]) {
      await assert.rejects(fixture(() => json(data)).verifyToken(), unavailable);
    }
  });

  await suite.test("QA malformed ext regression: valid metadata verifies; malformed metadata stays503 before caching", async () => {
    for (const extension of [true, false]) {
      const healthy = fixture(() => json({ keys: [{ ...firstJwk, ext: extension }] }));
      assert.deepEqual(await healthy.verifyToken(), claims);
      assert.equal(healthy.calls.length, 1);
    }
    for (const extension of ["true", "false", 0, 1, null, [], {}]) {
      const malformed = fixture(() => json({ keys: [{ ...firstJwk, ext: extension }] }));
      await assert.rejects(malformed.verifyToken(), unavailable);
      await assert.rejects(malformed.verifyToken(), unavailable);
      assert.equal(malformed.calls.length, 1);
    }
  });

  await suite.test("current-user checks are exact-token, uncached, and preserve subject separation", async () => {
    let revoked = false;
    const local = fixture((url, options) => url.endsWith("/user") ? revoked ? json({ code: "session_not_found" }, 401)
      : json({ id: options.headers.Authorization === `Bearer ${tokenB}` ? otherSubject : subject, is_anonymous: false,
        email: "PRIVATE_EMAIL", session_id: "UNTRUSTED_EXTRA" }) : undefined);
    assert.deepEqual(await local.provider.check(token), { status: "valid", subject });
    assert.deepEqual(await local.provider.check(tokenB), { status: "valid", subject: otherSubject });
    revoked = true;
    assert.deepEqual(await local.provider.check(token), { status: "invalid" });
    assert.equal(local.calls.length, 3);
  });

  await suite.test("known provider credential codes map invalid only with retained safe statuses", async () => {
    for (const code of ["bad_jwt", "session_not_found", "user_not_found", "user_banned", "invalid_credentials",
      "refresh_token_not_found", "refresh_token_already_used"]) {
      for (const status of [400, 401, 403, 422]) assert.deepEqual(await fixture(() => json({ code, msg: token }, status))
        .provider.check(token), { status: "invalid" });
    }
    for (const [status, code] of [[401, "unrecognized"], [403, "over_request_rate_limit"], [429, "bad_jwt"], [500, "session_not_found"]]) {
      await assert.rejects(fixture(() => json({ code, msg: token }, status)).provider.check(token), unavailable);
    }
  });

  await suite.test("legacy error_code follows the retained normalization for every credential code", async () => {
    for (const reason of ["bad_jwt", "session_not_found", "user_not_found", "user_banned", "invalid_credentials",
      "refresh_token_not_found", "refresh_token_already_used"]) {
      for (const status of [400, 401, 403, 422]) {
        for (const data of [{ error_code: reason }, { error_code: reason, code: status }, { error_code: reason, code: reason }]) {
          const local = fixture(() => json({ ...data, msg: token }, status));
          assert.deepEqual(await local.provider.check(token), { status: "invalid" });
          assert.equal(local.calls.length, 1);
        }
      }
    }
  });

  await suite.test("legacy local sign-out recognizes absence and preserves other credential errors", async () => {
    for (const status of [400, 401, 403, 422]) {
      for (const data of [{ error_code: "session_not_found" }, { error_code: "session_not_found", code: status },
        { error_code: "session_not_found", code: "session_not_found" }]) {
        const local = fixture(() => json(data, status));
        assert.deepEqual(await local.provider.signOut(token), { status: "succeeded" });
        assert.equal(local.calls.length, 1);
      }
      for (const reason of ["user_banned", "bad_jwt"]) {
        const local = fixture(() => json({ error_code: reason, code: status }, status));
        await assert.rejects(local.provider.signOut(token), invalid);
        assert.equal(local.calls.length, 1);
      }
    }
  });

  await suite.test("conflicting or unknown error fields cannot cause revocation or cleanup success", async () => {
    const cases = [
      [401, { error_code: "session_not_found", code: "user_banned" }],
      [401, { error_code: "user_banned", code: "session_not_found" }],
      [401, { error_code: "unknown", code: "session_not_found" }],
      [401, { error_code: null, code: "session_not_found" }],
      [401, { error_code: "session_not_found", code: "unknown" }],
      [401, { error_code: "session_not_found", code: 403 }],
      [401, { error_code: "session_not_found", code: "401" }],
      [401, { code: 401 }],
      [429, { error_code: "session_not_found", code: 429 }],
      [500, { error_code: "user_banned", code: 500 }],
    ];
    for (const [status, data] of cases) {
      for (const action of ["check", "signOut"]) {
        const local = fixture(() => json({ ...data, msg: token }, status));
        await assert.rejects(local.provider[action](token), unavailable);
        assert.equal(local.calls.length, 1);
      }
    }
  });

  await suite.test("malformed or ambiguous ban metadata is unavailable, not irreversible revocation", async () => {
    for (const user of [{ id: subject }, { id: "not-uuid", is_anonymous: false }, { id: subject, is_anonymous: false, banned_until: 4 },
      { id: subject, is_anonymous: false, banned_until: "2099-01-01T00:00:00Z" },
      { id: subject, is_anonymous: false, banned_until: "2000-01-01T00:00:00Z" }]) {
      await assert.rejects(fixture(() => json(user)).provider.check(token), unavailable);
    }
    assert.deepEqual(await fixture(() => json({ id: subject, is_anonymous: true })).provider.check(token), { status: "invalid" });
  });

  await suite.test("redirects, wrong origins, compressed and malformed bodies fail closed", async () => {
    const wrongOrigin = json({ id: subject, is_anonymous: false });
    Object.defineProperty(wrongOrigin, "url", { value: "https://untrusted.invalid/user" });
    for (const response of [new Response(null, { status: 302, headers: { location: "https://untrusted.invalid/" } }), wrongOrigin,
      json({}, 200, { "content-encoding": "gzip" }), new Response("not JSON", { headers: { "content-type": "application/json" } }),
      new Response("{}", { headers: { "content-type": "text/html" } }), json([], 200), json({}, 200, { "content-length": "999" })]) {
      await assert.rejects(fixture(() => response).provider.check(token), unavailable);
    }
  });

  await suite.test("declared and streamed response bounds cancel oversized bodies", async () => {
    await assert.rejects(fixture(() => json({}, 200, { "content-length": "999999" })).provider.check(token), unavailable);
    let cancelled = false;
    const response = new Response(new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(32769)); },
      cancel() { cancelled = true; } }), { headers: { "content-type": "application/json" } });
    await assert.rejects(fixture(() => response).provider.check(token), unavailable);
    assert.equal(cancelled, true);
    await assert.rejects(fixture(() => json({}, 200, { "x-large": "x".repeat(8193) })).provider.check(token), unavailable);
  });

  await suite.test("abort during body consumption cancels the reader; pre-abort makes no call", async () => {
    let cancelled = false;
    const controller = new AbortController();
    const started = Promise.withResolvers();
    const local = fixture(() => new Response(new ReadableStream({ start() { started.resolve(); }, cancel() { cancelled = true; } }),
      { headers: { "content-type": "application/json" } }));
    const pending = assert.rejects(local.provider.check(token, { signal: controller.signal }), unavailable);
    await started.promise; await delay(5); controller.abort(); await pending;
    assert.equal(cancelled, true);
    await assert.rejects(local.provider.check(token, { signal: controller.signal }), unavailable);
    assert.equal(local.calls.length, 1);
  });

  await suite.test("timeout ignores late JWKS and cannot populate a late key cache", async () => {
    let late = true;
    let transportSignal;
    const local = fixture(async (url, options) => {
      transportSignal = options.signal;
      if (late) { await delay(50); return json({ keys: [firstJwk] }); }
    }, { budgets: { ...config.budgets, requestMs: 20, jwksCooldownMs: 5 } });
    await assert.rejects(local.verifyToken(), unavailable); assert.equal(transportSignal.aborted, true);
    await delay(60); late = false;
    assert.equal((await local.verifyToken()).sub, subject); assert.equal(local.calls.length, 2);
  });

  await suite.test("local sign-out uses only the explicit token and never retries errors", async () => {
    const local = fixture();
    assert.deepEqual(await local.provider.signOut(token), { status: "succeeded" });
    assert.equal(local.calls[0].url, `${issuer}/logout?scope=local`);
    assert.equal(local.calls[0].options.method, "POST"); assert.equal(local.calls[0].options.headers.Authorization, `Bearer ${token}`);
    assert.deepEqual(await fixture(() => json({ code: "session_not_found" }, 403)).provider.signOut(token), { status: "succeeded" });
    const rejected = fixture(() => json({ code: "bad_jwt", msg: token }, 401));
    await assert.rejects(rejected.provider.signOut(token), invalid); assert.equal(rejected.calls.length, 1);
    const unknown = fixture(() => { throw new Error(`PRIVATE_FAILURE ${token} ${config.publishableKey}`); });
    await assert.rejects(unknown.provider.signOut(token), error => {
      assert.equal(error.code, unavailable.code); assert.equal(error.status, 503);
      assert.equal(JSON.stringify(error).includes(token), false); assert.equal(error.message.includes("PRIVATE"), false); return true;
    });
    assert.equal(unknown.calls.length, 1);
  });

  await suite.test("native transport pins TLS/host/path and never sends a body or redirects", async () => {
    const original = https.request;
    const seen = [];
    https.request = (options, callback) => {
      seen.push(options);
      const request = new EventEmitter(); request.destroy = () => {};
      request.end = value => {
        assert.equal(value, undefined);
        queueMicrotask(() => {
          const incoming = new EventEmitter(); incoming.destroy = () => {};
          incoming.statusCode = 204; incoming.headers = {};
          callback(incoming); incoming.emit("end");
        });
      };
      return request;
    };
    try {
      assert.deepEqual(await createSupabaseProvider(config).provider.signOut(token), { status: "succeeded" });
      assert.equal(seen.length, 1);
      assert.equal(seen[0].hostname, "abcdefghijklmnopqrst.supabase.co"); assert.equal(seen[0].servername, seen[0].hostname);
      assert.equal(seen[0].path, "/auth/v1/logout?scope=local"); assert.equal(seen[0].port, 443);
      assert.equal(seen[0].agent, false); assert.equal(seen[0].rejectUnauthorized, true);
      assert.equal(seen[0].checkServerIdentity, checkServerIdentity); assert.equal(seen[0].ca, rootCertificates);
      assert.equal(seen[0].minVersion, "TLSv1.2"); assert.equal(seen[0].maxHeaderSize, config.budgets.headerBytes);
    } finally { https.request = original; }
  });

  await suite.test("native JSON buffering is intact and discards extra provider data", async () => {
    const original = https.request;
    https.request = (options, callback) => {
      const request = new EventEmitter(); request.destroy = () => {};
      request.end = () => queueMicrotask(() => {
        const incoming = new EventEmitter(); incoming.destroy = () => {};
        incoming.statusCode = 200; incoming.headers = { "content-type": "application/json" };
        callback(incoming);
        incoming.emit("data", Buffer.from(JSON.stringify({ id: subject, is_anonymous: false, private_data: token })));
        incoming.emit("end");
      });
      return request;
    };
    try { assert.deepEqual(await createSupabaseProvider(config).provider.check(token), { status: "valid", subject }); }
    finally { https.request = original; }
  });

  for (const variant of ["redirect", "compressed", "oversized", "timeout"]) {
    await suite.test(`native ${variant} destroys request/response without retry`, async () => {
      const original = https.request;
      let calls = 0; let requestsDestroyed = 0; let responsesDestroyed = 0;
      let requestSignal;
      https.request = (options, callback) => {
        calls += 1; requestSignal = options.signal;
        const request = new EventEmitter(); request.destroy = () => { requestsDestroyed += 1; };
        request.end = () => queueMicrotask(() => {
          const incoming = new EventEmitter(); incoming.destroy = () => { responsesDestroyed += 1; };
          incoming.statusCode = variant === "redirect" ? 302 : 200;
          incoming.headers = { "content-type": "application/json", ...(variant === "compressed" ? { "content-encoding": "gzip" } : {}) };
          callback(incoming);
          if (variant === "oversized") incoming.emit("data", Buffer.alloc(config.budgets.responseBytes + 1));
          if (variant !== "timeout") incoming.emit("end");
        });
        return request;
      };
      try {
        await assert.rejects(createSupabaseProvider({ ...config, budgets: { ...config.budgets, requestMs: 20 } })
          .provider.check(token), unavailable);
        assert.equal(calls, 1); assert.equal(requestsDestroyed, 1); assert.equal(responsesDestroyed, 1);
        assert.equal(requestSignal.aborted, true);
      } finally { https.request = original; }
    });
  }
});

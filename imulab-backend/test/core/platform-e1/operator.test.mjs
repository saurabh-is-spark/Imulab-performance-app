import "../../../../tests/security/platform-e1/offline-review-guard.mjs";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { EventEmitter } from "node:events";
import { openSync, closeSync } from "node:fs";
import https from "node:https";
import { PassThrough } from "node:stream";
import { checkServerIdentity, rootCertificates } from "node:tls";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { networkAttempts } from "../../../../tests/security/platform-e1/offline-review-guard.mjs";
import { manifest, runE1Probe } from "./probe.mjs";
import { syntheticFixture } from "./fixture.mjs";
import { authOrigin, identityDigest, prepareOperator, projectRef, runtimeFiles, sha256 } from "./operator-policy.mjs";
import { readPrivateInput } from "./private-input.mjs";
import { createManagedTransport } from "./managed-transport.mjs";

const now = 1900000000000;
const privateMarker = "SYNTHETIC_PRIVATE_MARKER_ONLY";
const digest = "a".repeat(64);
const credentials = {
  publishableKey: "sb_publishable_SYNTHETIC_PUBLIC_TEST_KEY",
  identityA: { email: "a@example.invalid", password: `${privateMarker}_A`, expectedSub: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
  identityB: { email: "b@example.invalid", password: `${privateMarker}_B`, expectedSub: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" },
};
const source = { sourceCommit: "b".repeat(40), ...manifest(), files: Object.fromEntries(runtimeFiles.map((name) => [name, digest])),
  nodeVersion: process.version, nodeExecutableSha256: digest };
function envelopeFixture(mode = "logout-local", selectedCredentials = credentials) {
  const identities = { A: identityDigest(selectedCredentials.identityA), B: identityDigest(selectedCredentials.identityB) };
  const common = { projectRef, observedAtMs: now - 1000, evidenceSha256: digest };
  const preflight = JSON.stringify({ ...common, schemaVersion: "core-e1-preflight-receipt-v1", signup: "disabled", dataApi: "disabled", emailHook: "enabled-constant-denial" });
  const receipts = { preflight,
    noEmail: JSON.stringify({ ...common, schemaVersion: "core-e1-no-email-receipt-v1", operation: "synthetic-email-canary", outcome: "denied-no-delivery", deliveryCount: 0, preflightSha256: sha256(preflight) }),
    inventoryBefore: JSON.stringify({ ...common, schemaVersion: "core-e1-inventory-before-v1", identities: Object.fromEntries(["A", "B"].map((alias) =>
      [alias, { identitySha256: identities[alias], classification: "dedicated-synthetic", activeSessionCount: 0 }])) }),
  };
  const approval = { schemaVersion: "core-e1-operator-approval-v1", runId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", projectRef, mode,
    issuedAtMs: now, expiresAtMs: now + 900000, source: structuredClone(source), identities,
    receipts: Object.fromEntries(Object.entries(receipts).map(([name, value]) => [name, sha256(value)])), cleanup: "separate-operator-inventory-required" };
  return { approval, receipts, credentials: structuredClone(selectedCredentials) };
}
function encode(fixture) {
  const approval = JSON.stringify(fixture.approval);
  return { text: JSON.stringify({ ...fixture, approval }), pin: sha256(approval) };
}
function prepare(fixture) { const encoded = encode(fixture); return prepareOperator(encoded.text, encoded.pin, source, now); }
function changeReceipt(fixture, name, change) {
  const receipt = JSON.parse(fixture.receipts[name]);
  change(receipt);
  fixture.receipts[name] = JSON.stringify(receipt);
  fixture.approval.receipts[name] = sha256(fixture.receipts[name]);
}
const expectBlock = (action, code) => assert.throws(action, (error) => error.operatorCode === code && !error.message.includes(privateMarker));

test("out-of-band approval binds exact receipt bytes, source, runtime, mode, project and fixture aliases", async () => {
  const fixture = envelopeFixture();
  const prepared = prepare(fixture);
  assert.equal(prepared.config.authOrigin, authOrigin);
  assert.equal(prepared.config.preflight.noEmailCanaryPassed, true);
  const requested = { ...manifest(), sourceCommit: source.sourceCommit, approvalRecordSha256: encode(fixture).pin, mode: "logout-local", projectRef };
  assert.equal(await prepared.bindings.authorize(requested), true);
  for (const field of Object.keys(requested)) assert.equal(await prepared.bindings.authorize({ ...requested, [field]: privateMarker }), false);
  assert.equal(await prepared.bindings.resolve("protected:identity-a"), prepared.credentials.identityA);
  assert.equal(await prepared.bindings.resolve("__proto__"), undefined);
  const output = JSON.stringify(prepared.proof);
  for (const value of [privateMarker, credentials.publishableKey, credentials.identityA.email, credentials.identityA.expectedSub]) assert.equal(output.includes(value), false);
  assert.equal(Object.hasOwn(prepared.proof, "residualResourceCount"), false);
  const encoded = encode(fixture);
  expectBlock(() => prepareOperator(encoded.text, "0".repeat(64), source, now), "APPROVAL_BINDING_MISMATCH");
  for (const field of ["sourceCommit", "frozenCommit", "harnessSha256", "protocolSha256", "nodeVersion", "nodeExecutableSha256"]) {
    const changed = envelopeFixture(); changed.approval.source[field] = privateMarker;
    expectBlock(() => prepare(changed), "SOURCE_BINDING_MISMATCH");
  }
  for (const name of runtimeFiles) {
    const changed = envelopeFixture(); changed.approval.source.files[name] = "0".repeat(64);
    expectBlock(() => prepare(changed), "SOURCE_BINDING_MISMATCH");
  }
});

test("unsafe approval types, destinations, deadlines and credential classes block without network", () => {
  const cases = [
    [(fixture) => { fixture.approval.projectRef = "wrongproject"; }, "APPROVAL_INVALID"],
    [(fixture) => { fixture.approval.mode = "signup"; }, "APPROVAL_INVALID"],
    [(fixture) => { fixture.approval.source.sourceCommit = { toJSON: privateMarker }; }, "SOURCE_BINDING_MISMATCH"],
    [(fixture) => { fixture.approval.expiresAtMs = now + 119999; }, "APPROVAL_EXPIRED_OR_CLOCK_INVALID"],
    [(fixture) => { fixture.approval.issuedAtMs = now + 1; }, "APPROVAL_EXPIRED_OR_CLOCK_INVALID"],
    [(fixture) => { fixture.approval.expiresAtMs = now + 900001; }, "APPROVAL_EXPIRED_OR_CLOCK_INVALID"],
    [(fixture) => { fixture.approval.identities.A = digest; }, "FIXTURE_ALLOWLIST_MISMATCH"],
    [(fixture) => { fixture.credentials.identityA.expectedSub = { value: privateMarker }; }, "PROTECTED_BINDING_INVALID"],
    [(fixture) => { fixture.credentials.identityA.extra = privateMarker; }, "PROTECTED_BINDING_INVALID"],
    [(fixture) => { fixture.credentials.identityB.email = fixture.credentials.identityA.email.toUpperCase(); }, "PROTECTED_BINDING_INVALID"],
  ];
  for (const key of ["sb_secret_SYNTHETIC_ADMIN", "service_role", "eyJhbGciOiJIUzI1NiJ9.legacy.signature", { value: privateMarker }]) {
    cases.push([(fixture) => { fixture.credentials.publishableKey = key; }, "PROTECTED_BINDING_INVALID"]);
  }
  for (const [change, code] of cases) { const fixture = envelopeFixture(); change(fixture); expectBlock(() => prepare(fixture), code); }
  expectBlock(() => prepareOperator("{", digest, source, now), "PRIVATE_INPUT_INVALID");
  expectBlock(() => prepareOperator(" ".repeat(65537), digest, source, now), "PRIVATE_INPUT_INVALID");
});

test("hook enablement is not a canary; dedicated pre-inventory is not post-run cleanup", () => {
  for (const name of ["preflight", "noEmail", "inventoryBefore"]) {
    const missing = envelopeFixture(); delete missing.receipts[name];
    expectBlock(() => prepare(missing), "RECEIPTS_REQUIRED");
    const tampered = envelopeFixture(); tampered.receipts[name] += " ";
    expectBlock(() => prepare(tampered), "RECEIPT_BINDING_MISMATCH");
    const stale = envelopeFixture(); changeReceipt(stale, name, (receipt) => { receipt.observedAtMs = now - 900001; });
    expectBlock(() => prepare(stale), "RECEIPT_INVALID");
    const wrong = envelopeFixture(); changeReceipt(wrong, name, (receipt) => { receipt.projectRef = "otherproject"; });
    expectBlock(() => prepare(wrong), "RECEIPT_INVALID");
  }
  for (const [name, change, code] of [
    ["preflight", (receipt) => { receipt.signup = "enabled"; }, "PREFLIGHT_RECEIPT_REQUIRED"],
    ["preflight", (receipt) => { receipt.dataApi = "enabled"; }, "PREFLIGHT_RECEIPT_REQUIRED"],
    ["noEmail", (receipt) => { receipt.outcome = "ENABLED_UI_VERIFIED"; }, "NO_EMAIL_CANARY_RECEIPT_REQUIRED"],
    ["noEmail", (receipt) => { receipt.deliveryCount = 1; }, "NO_EMAIL_CANARY_RECEIPT_REQUIRED"],
    ["noEmail", (receipt) => { receipt.preflightSha256 = digest; }, "NO_EMAIL_CANARY_RECEIPT_REQUIRED"],
    ["inventoryBefore", (receipt) => { receipt.identities.A.activeSessionCount = 1; }, "DEDICATED_INVENTORY_REQUIRED"],
    ["inventoryBefore", (receipt) => { receipt.identities.B.classification = "production"; }, "DEDICATED_INVENTORY_REQUIRED"],
    ["inventoryBefore", (receipt) => { receipt.identities.B.identitySha256 = digest; }, "DEDICATED_INVENTORY_REQUIRED"],
  ]) {
    const fixture = envelopeFixture("logout-global"); changeReceipt(fixture, name, change); expectBlock(() => prepare(fixture), code);
  }
});

function options(kind = "jwks") {
  return { method: kind === "password" || kind === "refresh" || kind === "logout" ? "POST" : "GET", redirect: "error", signal: new AbortController().signal,
    headers: { apikey: credentials.publishableKey,
      ...(["password", "refresh"].includes(kind) ? { "Content-Type": "application/json" } : {}),
      ...(["user", "logout"].includes(kind) ? { Authorization: "Bearer test.payload.signature" } : {}) },
    body: kind === "password" ? JSON.stringify({ email: credentials.identityA.email, password: credentials.identityA.password }) :
      kind === "refresh" ? JSON.stringify({ refresh_token: privateMarker }) : undefined };
}
const jwksUrl = `${authOrigin}/auth/v1/.well-known/jwks.json`;
function fakeHttps(context, answer = async () => ({ status: 200, body: "{}", headers: {} })) {
  const calls = [];
  context.mock.method(https, "request", (config, callback) => {
    const request = new EventEmitter();
    request.destroyed = false;
    request.destroy = () => { request.destroyed = true; };
    request.end = (body) => {
      calls.push({ config, body, request });
      queueMicrotask(async () => {
        try {
          const result = await answer(config, body);
          if (!result || request.destroyed) return;
          const response = new PassThrough();
          response.statusCode = result.status;
          response.headers = result.headers || {};
          callback(response);
          if (!response.destroyed) response.end(result.body);
        } catch { request.emit("error", new Error(privateMarker)); }
      });
    };
    return request;
  });
  return calls;
}

test("fixed transport rejects URL normalization tricks, unsupported routes/methods and extra headers before HTTPS", async (context) => {
  const calls = fakeHttps(context);
  const transport = createManagedTransport(credentials, "logout-local");
  for (const url of [jwksUrl.replace("https:", "http:"), jwksUrl.replace(".co", ".co.attacker.invalid"), `${jwksUrl}#fragment`,
    jwksUrl.replace("/auth", ":443/auth"), jwksUrl.replace("/auth/v1", "/auth/v1/.."), jwksUrl.replace("https://", "https://user@"),
    `${authOrigin}/rest/v1/users`, `${authOrigin}/auth/v1/signup`, `${authOrigin}/auth/v1/admin/users`,
    `${authOrigin}/auth/v1/logout?scope=global`, `${authOrigin}/auth/v1/logout?scope=local&scope=global`, new URL(jwksUrl)]) {
    await assert.rejects(transport(url, options()), /transport unavailable/);
  }
  for (const change of [{ method: "POST" }, { redirect: "follow" }, { headers: { apikey: "wrong" } },
    { headers: { ...options().headers, Host: "attacker.invalid" } }, { body: "{}" }, { agent: false }]) {
    await assert.rejects(transport(jwksUrl, { ...options(), ...change }), /transport unavailable/);
  }
  await assert.rejects(transport(`${authOrigin}/auth/v1/token?grant_type=password`, { ...options("password"), body: JSON.stringify({ email: "unapproved@example.invalid", password: privateMarker }) }));
  const aborted = new AbortController(); aborted.abort();
  await assert.rejects(transport(jwksUrl, { ...options(), signal: aborted.signal }));
  assert.equal(calls.length, 0);
});

test("HTTPS uses explicit certificate checks, fixed SNI, no agent/proxy override and safe headers", async (context) => {
  const calls = fakeHttps(context, async () => ({ status: 429, body: JSON.stringify({ code: "provider_error", message: privateMarker }), headers: { "retry-after": "30", location: "https://attacker.invalid", "set-cookie": privateMarker } }));
  const transport = createManagedTransport(credentials, "logout-global");
  for (const [route, kind] of [["/.well-known/jwks.json", "jwks"], ["/token?grant_type=password", "password"], ["/token?grant_type=refresh_token", "refresh"], ["/user", "user"], ["/logout?scope=local", "logout"], ["/logout?scope=global", "logout"]]) {
    const response = await transport(`${authOrigin}/auth/v1${route}`, options(kind));
    assert.equal(response.status, 429);
    assert.deepEqual([...response.headers.entries()], [["retry-after", "30"]]);
    assert.equal((await response.json()).message, privateMarker);
  }
  for (const { config } of calls) {
    assert.equal(config.hostname, `${projectRef}.supabase.co`);
    assert.equal(config.servername, config.hostname);
    assert.equal(config.port, 443);
    assert.equal(config.rejectUnauthorized, true);
    assert.equal(config.checkServerIdentity, checkServerIdentity);
    assert.equal(config.ca, rootCertificates);
    assert.equal(config.agent, false);
    assert.equal(config.minVersion, "TLSv1.2");
    assert.equal(config.maxHeaderSize, 8192);
  }
});

test("redirects, oversized bodies, compression and raw network errors stay bounded and redacted", async (context) => {
  let answer;
  const calls = fakeHttps(context, async () => { if (answer === "error") throw new Error(privateMarker); return answer; });
  for (const candidate of [{ status: 302, headers: { location: "https://attacker.invalid" }, body: privateMarker },
    { status: 200, body: Buffer.alloc(65537) }, { status: 200, body: "{}", headers: { "content-encoding": "gzip" } }, "error"]) {
    answer = candidate;
    const transport = createManagedTransport(credentials, "observe");
    await assert.rejects(transport(jwksUrl, options()), (error) => error.message === "E1 managed transport unavailable.");
  }
  assert.equal(calls.length, 4);
  answer = { status: 200, body: Buffer.alloc(65536, 32) };
  assert.equal((await (await createManagedTransport(credentials, "observe")(jwksUrl, options())).arrayBuffer()).byteLength, 65536);
});

test("32-call budget and serial-only deadline forbid retries and overlapping requests", async (context) => {
  const calls = fakeHttps(context);
  const transport = createManagedTransport(credentials, "observe");
  for (let count = 0; count < 32; count += 1) await transport(jwksUrl, options());
  await assert.rejects(transport(jwksUrl, options()));
  assert.equal(calls.length, 32);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const hanging = fakeHttps(context, async () => null);
  const timed = createManagedTransport(credentials, "observe");
  const pending = timed(jwksUrl, options());
  await assert.rejects(timed(jwksUrl, options()));
  const rejected = assert.rejects(pending, /transport unavailable/);
  context.mock.timers.tick(3001);
  await rejected;
  assert.equal(hanging.length, 1);
  assert.equal(hanging[0].request.destroyed, true);
});

test("new wrapper and transport compose with the accepted probe using offline doubles only", async (context) => {
  const fixture = syntheticFixture("logout-local");
  const selected = { publishableKey: await fixture.bindings.resolve(fixture.config.publishableKeyRef), identityA: await fixture.bindings.resolve(fixture.config.identityARef), identityB: await fixture.bindings.resolve(fixture.config.identityBRef) };
  const prepared = prepare(envelopeFixture("logout-local", selected));
  const calls = fakeHttps(context, async (config, body) => {
    const response = await fixture.transport(`${fixture.config.authOrigin}${config.path}`, { method: config.method, headers: config.headers, body, redirect: "error" });
    let data = await response.text();
    if (data) {
      const parsed = JSON.parse(data);
      if (parsed.access_token) {
        const claims = JSON.parse(Buffer.from(parsed.access_token.split(".")[1], "base64url").toString("utf8"));
        parsed.access_token = fixture.signToken({ ...claims, iss: `${authOrigin}/auth/v1` });
        data = JSON.stringify(parsed);
      }
    }
    return { status: response.status, body: data };
  });
  const report = await runE1Probe({ config: { ...prepared.config, evidenceClass: "local_injected" }, bindings: prepared.bindings,
    transport: createManagedTransport(selected, "logout-local"), now: fixture.now });
  assert.equal(report.status, "OBSERVED_NOT_ACCEPTED");
  assert.equal(report.evidenceClass, "local_injected");
  assert.equal(report.managedCalls, 0);
  assert.equal(report.transportCalls, calls.length);
  assert.equal(report.cleanup.status, "ACKNOWLEDGED_NOT_INVENTORIED");
  assert.equal(report.cleanup.residualResourceCount, null);
  assert.equal(report.core05Accepted, false);
  assert.equal(report.originalSessionStart, "BLOCKED_UNPROVEN_SUPPORTED_SOURCE");
  assert.equal(report.transactionCurrentAuthority, "BLOCKED_NO_APP_ADAPTER");
  for (const secret of [...fixture.secrets, selected.identityA.email, selected.identityB.expectedSub]) assert.equal(JSON.stringify(report).includes(secret), false);
});

const operatorPath = fileURLToPath(new URL("./operator.mjs", import.meta.url));
function pipeChild(args, payload, { keepOpen = false, env } = {}) {
  const child = spawn(process.execPath, args, { stdio: ["ignore", "pipe", "pipe", "pipe"], ...(env ? { env } : {}) });
  let stdout = "", stderr = "";
  child.stdout.on("data", (chunk) => { stdout += chunk; });
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  child.stdio[3].on("error", () => {});
  if (!keepOpen) child.stdio[3].end(payload);
  return new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (code) => { child.stdio[3].destroy(); resolve({ code, stdout, stderr }); });
  });
}
function privateChild(payload, keepOpen = false) {
  const script = `import {readPrivateInput} from ${JSON.stringify(new URL("./private-input.mjs", import.meta.url).href)}; try { const input = await readPrivateInput(3); process.stdout.write(JSON.stringify({length:input.length})); } catch(error) { process.stdout.write(JSON.stringify({reason:error.operatorCode})); process.exitCode=2; }`;
  return pipeChild(["--input-type=module", "-e", script], payload, { keepOpen });
}

test("private input accepts only an owned ephemeral descriptor and never CLI/environment credentials", async () => {
  const result = await privateChild(privateMarker);
  assert.equal(result.code, 0, result.stdout + result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { length: privateMarker.length });
  assert.equal(result.stderr, "");
  for (const descriptor of [0, 1, 2, -1, 1025, "3"]) await assert.rejects(readPrivateInput(descriptor), (error) => error.operatorCode === "PRIVATE_DESCRIPTOR_REQUIRED");
  const descriptor = openSync(operatorPath, "r");
  try { await assert.rejects(readPrivateInput(descriptor), (error) => error.operatorCode === "PRIVATE_PIPE_REQUIRED"); }
  finally { closeSync(descriptor); }
  for (const args of [[], ["--password", privateMarker], ["--input-fd", "0", "--approval-sha256", digest], ["--input-fd", "3", "--approval-sha256", digest, "--key", privateMarker]]) {
    const cli = spawnSync(process.execPath, [operatorPath, ...args], { encoding: "utf8" });
    assert.equal(cli.status, 2);
    assert.equal(JSON.parse(cli.stdout).managedCalls, 0);
    assert.equal(cli.stdout.includes(privateMarker), false);
    assert.equal(cli.stderr, "");
  }
});

test("private input byte cap, fatal UTF-8 and EOF deadline fail closed", async () => {
  for (const [payload, code] of [[Buffer.alloc(65537, 65), "PRIVATE_INPUT_TOO_LARGE"], [Buffer.from([0xff]), "PRIVATE_INPUT_INVALID"]]) {
    const result = await privateChild(payload);
    assert.equal(result.code, 2);
    assert.deepEqual(JSON.parse(result.stdout), { reason: code });
  }
  const result = await privateChild(null, true);
  assert.equal(result.code, 2);
  assert.deepEqual(JSON.parse(result.stdout), { reason: "PRIVATE_INPUT_TIMEOUT" });
  assert.equal(result.stderr, "");
});

test("unsafe runtime settings are rejected before reading any private descriptor", () => {
  for (const setting of ["NODE_TLS_REJECT_UNAUTHORIZED", "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE", "SSL_CERT_DIR", "NODE_V8_COVERAGE",
    "NODE_DEBUG", "NODE_DEBUG_NATIVE", "SSLKEYLOGFILE", "NODE_USE_ENV_PROXY", "OPENSSL_CONF", "OPENSSL_MODULES"]) {
    const child = spawnSync(process.execPath, [operatorPath, "--manifest"], { encoding: "utf8", env: { PATH: process.env.PATH, [setting]: setting === "NODE_TLS_REJECT_UNAUTHORIZED" ? "0" : "/dev/null" } });
    assert.equal(child.status, 2);
    assert.equal(JSON.parse(child.stdout).reason, "UNSAFE_RUNTIME");
  }
  assert.deepEqual(networkAttempts, []);
});

test("native HTTP debug and startup options cannot disclose private-pipe credentials before runtime rejection", async () => {
  const fixture = encode(envelopeFixture());
  for (const [name, value] of [["NODE_DEBUG", "https"], ["NODE_DEBUG", "http"], ["NODE_DEBUG", "*"],
    ["NODE_DEBUG_NATIVE", "*"], ["NODE_OPTIONS", "--trace-warnings"]]) {
    const child = await pipeChild([operatorPath, "--input-fd", "3", "--approval-sha256", fixture.pin], fixture.text,
      { env: { PATH: process.env.PATH, [name]: value } });
    assert.equal(child.code, 2);
    const report = JSON.parse(child.stdout);
    assert.equal(report.reason, "UNSAFE_RUNTIME");
    assert.equal(report.managedCalls, 0);
    assert.equal(report.transportCalls, 0);
    for (const secret of [privateMarker, credentials.publishableKey, credentials.identityA.email, credentials.identityA.expectedSub, credentials.identityB.email, credentials.identityB.expectedSub]) {
      assert.equal((child.stdout + child.stderr).includes(secret), false, `${name} must not disclose private input`);
    }
  }
  assert.deepEqual(networkAttempts, []);
});

import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  buildGarminAuthorizationUrl,
  isGarminProductionReady,
  parseGarminWebhookPayload,
  shouldPullCallbacks,
} from "../../src/garmin.mjs";
import {
  handleGarminOAuthBrowserCallback,
  handleGarminOAuthComplete,
  handleGarminOAuthStart,
} from "../../src/handlers/garminAuthHandlers.mjs";
import {
  handleGarminPingWebhook,
  handleGarminPushWebhook,
} from "../../src/handlers/garminWebhookHandlers.mjs";
import {
  handleGetClientWearables,
  handleGetGarminCycleSummary,
  handleGetWearableFlags,
  handleGetWearableProviders,
  handleGetWearableSyncStatuses,
} from "../../src/handlers/wearableHandlers.mjs";
import { sendError, sendJson } from "../../src/http.mjs";
import { createOAuthState, inMemoryDb, linkGarminAccount } from "../../src/store.mjs";
import { GARMIN_UNAVAILABLE_REASON } from "../../src/wearables/garminReadiness.mjs";
import { startGarminQueueWorker } from "../../src/workers/garminQueueWorker.mjs";

const clientId = "wear-synthetic-client";
const callbackDestinations = [
  "http://127.0.0.1/private",
  "http://2130706433/private",
  "http://0x7f000001/private",
  "http://localhost/private",
  "http://10.0.0.1/private",
  "http://172.16.0.1/private",
  "http://192.168.0.1/private",
  "http://169.254.169.254/latest/meta-data/",
  "http://[::1]/private",
  "http://[::ffff:127.0.0.1]/private",
  "http://[fd00::1]/private",
  "http://[fe80::1]/private",
  "https://untrusted.example/callback",
  "https://apis.garmin.com.untrusted.example/callback",
  "https://apis.garmin.com@untrusted.example/callback",
  "file:///etc/passwd",
  "not-a-url",
  "https://apis.garmin.com/wellness-api/rest/activities",
];

beforeEach((context) => {
  for (const collection of Object.values(inMemoryDb)) {
    if (collection instanceof Map) collection.clear();
    else collection.length = 0;
  }
  const previousEnvironment = { ...process.env };
  process.env.GARMIN_PRODUCTION_READY = "true";
  process.env.GARMIN_PULL_CALLBACKS = "true";
  process.env.EXPO_PUBLIC_WEARABLE_GARMIN_STATE = "enabled";
  context.after(() => {
    for (const key of ["GARMIN_PRODUCTION_READY", "GARMIN_PULL_CALLBACKS", "EXPO_PUBLIC_WEARABLE_GARMIN_STATE"]) {
      if (previousEnvironment[key] === undefined) delete process.env[key];
      else process.env[key] = previousEnvironment[key];
    }
  });
  context.mock.method(globalThis, "fetch", () => {
    assert.fail("No outbound transport is allowed in WEAR-01 checks.");
  });
});

async function invoke(handler, body = {}, url = "/") {
  const response = {};
  const res = {
    writeHead(status, headers) {
      response.status = status;
      response.headers = headers;
    },
    end(payload) {
      response.body = JSON.parse(payload);
    },
  };
  await handler({
    req: { url },
    res,
    clientId,
    readJsonBody: async () => body,
    sendJson,
    sendError,
  });
  return response;
}

function assertUnavailable(response) {
  assert.equal(response.status, 503);
  assert.deepEqual(response.body, { error: GARMIN_UNAVAILABLE_REASON });
  assert.equal(response.headers.Location, undefined);
}

test("environment flags cannot advertise verified Garmin capabilities", async () => {
  assert.equal(isGarminProductionReady(), false);
  assert.equal(shouldPullCallbacks(), false);
  const providers = await invoke(handleGetWearableProviders);
  const garmin = providers.body.find((provider) => provider.provider === "garmin");
  assert.equal(garmin.availabilityStatus, "partner_pending");
  assert.equal(garmin.featureState, "hidden");
  assert.equal(garmin.requiresPartnerApproval, true);
  assert.equal(garmin.description, GARMIN_UNAVAILABLE_REASON);
  assert.ok(Object.values(garmin.capabilities).every((capability) => capability === false));
  const flags = await invoke(handleGetWearableFlags);
  const flag = flags.body.find((provider) => provider.provider === "garmin");
  assert.equal(flag.state, "hidden");
  assert.equal(flag.rolloutNote, GARMIN_UNAVAILABLE_REASON);
});

test("OAuth start and arbitrary codes never create a connection or successful sync", async () => {
  assertUnavailable(await invoke(handleGarminOAuthStart, {
    redirectUri: "imulabclient://wearables/garmin/callback",
    requestedApis: ["activity_api"],
  }));
  assert.equal(inMemoryDb.oauthStates.size, 0);
  const session = createOAuthState({ clientId, redirectUri: "imulabclient://callback", requestedApis: ["activity_api"] });
  for (const code of ["imulab-test-code", "arbitrary-code", "", null]) {
    assertUnavailable(await invoke(handleGarminOAuthComplete, {
      state: session.state,
      code,
      externalUserId: "synthetic-provider-user",
    }));
  }
  assertUnavailable(await invoke(handleGarminOAuthComplete, { state: "forged-state", code: "any-code" }));
  assert.equal(inMemoryDb.accountLinksByClientId.size, 0);
  assert.equal(inMemoryDb.accountLinksByGarminUserId.size, 0);
  assert.equal(inMemoryDb.syncStatuses.size, 0);
  assert.throws(() => linkGarminAccount({ clientId, activeApis: ["activity_api"] }), { message: GARMIN_UNAVAILABLE_REASON });
  assert.throws(() => buildGarminAuthorizationUrl({ state: session.state }), { message: GARMIN_UNAVAILABLE_REASON });
});

test("all browser redirect destinations are rejected without reflecting authorization data", async () => {
  for (const destination of [...callbackDestinations, "imulabclient://wearables/garmin/callback"]) {
    const query = new URLSearchParams({ appRedirect: destination, code: "secret-code", state: "secret-state" });
    assertUnavailable(await invoke(handleGarminOAuthBrowserCallback, {}, `/integrations/garmin/oauth/callback?${query}`));
    assertUnavailable(await invoke(handleGarminOAuthStart, { redirectUri: destination }));
  }
});

test("ping and push reject private, disguised, untrusted and unverified vendor callback URLs", async () => {
  for (const destination of callbackDestinations) {
    const payload = { activities: [{ userId: "synthetic-provider-user", callbackURL: destination }] };
    assertUnavailable(await invoke(handleGarminPingWebhook, payload));
    assertUnavailable(await invoke(handleGarminPushWebhook, payload));
    assert.throws(() => parseGarminWebhookPayload(payload, "ping"), { message: GARMIN_UNAVAILABLE_REASON });
  }
  assertUnavailable(await invoke(handleGarminPushWebhook, { mct: [{ userId: "synthetic-provider-user", cycleDay: 9 }] }));
  assert.equal(inMemoryDb.queue.length, 0);
  assert.equal(inMemoryDb.rawEvents.length, 0);
});

test("disabled ingress does not parse or retain untrusted request bodies", async () => {
  for (const handler of [handleGarminOAuthStart, handleGarminOAuthComplete, handleGarminPingWebhook, handleGarminPushWebhook]) {
    let status;
    await handler({
      res: {},
      readJsonBody: () => assert.fail("Disabled ingress must not consume a request body."),
      sendError: (_response, code) => { status = code; },
    });
    assert.equal(status, 503);
  }
});

test("legacy links, fabricated successful syncs and synthetic cycle records are not exposed", async () => {
  inMemoryDb.accountLinksByClientId.set(clientId, { clientId, activeApis: ["womens_health_api"], connectedAt: "2026-09-18T00:00:00.000Z" });
  inMemoryDb.syncStatuses.set(`${clientId}:garmin`, { state: "healthy", lastSuccessAt: "2026-09-18T00:00:00.000Z" });
  inMemoryDb.cycleSummaryByClientId.set(clientId, { cycleLengthDays: 28, currentCycleDay: 9, source: "womens_health_api" });
  const insight = await invoke(handleGetClientWearables);
  assert.equal(insight.body.connection, null);
  assert.deepEqual(insight.body.metrics, []);
  assert.equal(insight.body.providerDefinition.availabilityStatus, "partner_pending");
  const cycle = await invoke(handleGetGarminCycleSummary);
  assert.equal(cycle.body.connected, false);
  assert.deepEqual(cycle.body.activeApis, []);
  assert.equal(cycle.body.cycleSummary, null);
  const statuses = await invoke(handleGetWearableSyncStatuses);
  const garmin = statuses.body.find((status) => status.provider === "garmin");
  assert.equal(garmin.state, "degraded");
  assert.equal(garmin.lastSuccessAt, undefined);
  assert.equal(garmin.lastErrorMessage, GARMIN_UNAVAILABLE_REASON);
});

test("the disabled worker preserves old queued events without fetch, processing or healthy status", (context) => {
  context.mock.timers.enable({ apis: ["setInterval"] });
  const job = { clientId, summaryType: "mct", payload: { callbackURL: "http://127.0.0.1/private", cycleDay: 9 }, processingState: "queued" };
  inMemoryDb.queue.push(job);
  const stop = startGarminQueueWorker();
  context.mock.timers.tick(60_000);
  stop();
  assert.deepEqual(inMemoryDb.queue, [job]);
  assert.equal(job.processingState, "queued");
  assert.equal(inMemoryDb.cycleSummaryByClientId.size, 0);
  assert.equal(inMemoryDb.syncStatuses.size, 0);
  assert.equal(globalThis.fetch.mock.callCount(), 0);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { alderleyAdapter } from "../../src/lab/adapters/alderley.mjs";
import { handleLabResultsWebhook, handleLabStatusWebhook, handleLabReconcile } from "../../src/handlers/labWebhookHandlers.mjs";

test("current configured adapter credentials: valid, missing and invalid synthetic inputs", async () => {
  const originalSecret = process.env.ALDERLEY_WEBHOOK_SECRET;
  const originalFetch = globalThis.fetch;
  const secret = "synthetic-regression-secret-not-a-live-credential";
  process.env.ALDERLEY_WEBHOOK_SECRET = secret;
  globalThis.fetch = () => { throw new Error("Lab regression tests prohibit outbound requests."); };
  try {
    assert.equal(alderleyAdapter.verifyWebhook({ headers: { authorization: `Bearer ${secret}` } }), true);
    assert.equal(alderleyAdapter.verifyWebhook({ headers: { "x-lab-webhook-secret": secret } }), true);
    assert.equal(alderleyAdapter.verifyWebhook({ headers: {} }), false);
    assert.equal(alderleyAdapter.verifyWebhook({ headers: { authorization: "Bearer synthetic-invalid" } }), false);

    for (const handler of [handleLabResultsWebhook, handleLabStatusWebhook, handleLabReconcile]) {
      for (const headers of [{}, { authorization: "Bearer synthetic-invalid" }]) {
        let errorStatus;
        await handler({
          req: { headers }, res: {}, labId: "alderley",
          readJsonBody: async () => assert.fail("Unauthenticated payload must not be read."),
          sendJson: () => assert.fail("Unauthenticated action must not succeed."),
          sendError: (_response, status) => { errorStatus = status; },
        });
        assert.equal(errorStatus, 401);
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (originalSecret === undefined) delete process.env.ALDERLEY_WEBHOOK_SECRET;
    else process.env.ALDERLEY_WEBHOOK_SECRET = originalSecret;
  }
});

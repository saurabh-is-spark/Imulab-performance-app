import assert from "node:assert/strict";
import test from "node:test";
import { signupErrors } from "../../lib/signupRules.ts";

const good = { inviteCode: "DEMO-1", name: "Alex Morgan", email: " alex@example.invalid ", password: "correct horse" };

test("a complete form passes", () => assert.deepEqual(signupErrors(good), {}));

test("each missing or weak field has its own message", () => {
  assert.deepEqual(Object.keys(signupErrors({ inviteCode: " ", name: "", email: "alex@", password: "1234567" })), ["inviteCode", "name", "email", "password"]);
});

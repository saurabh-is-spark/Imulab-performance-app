import assert from "node:assert/strict";
import { test } from "node:test";
import { createOwnProfilePolicies } from "../../../src/auth/profilePolicy.mjs";

const policies = createOwnProfilePolicies({ collection: "patients" });
const own = { collection: "patients", id: "athlete-a" };
const actor = (patch = {}) => ({ subjectId: "athlete-a", role: "client", capabilities: ["profile.read", "profile.write"],
  assignments: [], ...patch });
// Explicit undefined must stay undefined, so defaults apply only to absent keys.
const input = (patch = {}) => {
  const { operation, action, resource, records, actorPatch, principalId } =
    { operation: "profile.save", action: "read", resource: own, records: [own], principalId: "athlete-a", ...patch };
  return { actor: actor(actorPatch), event: { action, resource }, context: { operation, principalId, records } };
};

test("allows an athlete to read and save only their own profile record", () => {
  for (const action of ["begin", "replay", "commit"]) {
    assert.equal(policies["profile.read"](input({ operation: "profile.read", action, resource: null })), true);
    assert.equal(policies["profile.save"](input({ action, resource: null })), true);
  }
  assert.equal(policies["profile.read"](input({ operation: "profile.read", action: "read" })), true);
  for (const action of ["read", "insert", "update"]) assert.equal(policies["profile.save"](input({ action })), true);
  assert.equal(policies["profile.save"](input({ action: "insert", records: [] })), true);
});

test("denies athlete B's record, other collections and mismatched locks", () => {
  const other = { collection: "patients", id: "athlete-b" };
  for (const operation of ["profile.read", "profile.save"]) {
    assert.equal(policies[operation](input({ operation, resource: other })), false);
    assert.equal(policies[operation](input({ operation, resource: { collection: "users", id: "athlete-a" } })), false);
    assert.equal(policies[operation](input({ operation, records: [other] })), false);
    assert.equal(policies[operation](input({ operation, records: [own, other] })), false);
  }
  assert.equal(policies["profile.save"](input({ action: "update", records: [] })), false);
});

test("denies read-only callers writes and every action outside the allowlist", () => {
  const readOnly = { capabilities: ["profile.read"] };
  for (const action of ["insert", "update"]) assert.equal(policies["profile.save"](input({ action, actorPatch: readOnly })), false);
  assert.equal(policies["profile.read"](input({ operation: "profile.read", action: "insert" })), false);
  for (const action of ["history", "bind_subject", "accept_event", "enqueue", "claim", "publication", "allocate", "reserve", "", undefined]) {
    for (const operation of ["profile.read", "profile.save"]) assert.equal(policies[operation](input({ operation, action })), false);
  }
});

test("denies roles other than client and revoked or missing capabilities immediately", () => {
  for (const role of ["partner", "admin", "service", undefined]) {
    assert.equal(policies["profile.save"](input({ actorPatch: { role } })), false);
  }
  assert.equal(policies["profile.read"](input({ operation: "profile.read", actorPatch: { capabilities: [] } })), false);
  assert.equal(policies["profile.save"](input({ actorPatch: { capabilities: ["profile.read"] } })), false);
  assert.equal(policies["profile.save"](input({ actorPatch: { capabilities: ["profile.write"] }, action: "commit", resource: null })), true);
  assert.equal(policies["profile.save"](input({ actorPatch: { capabilities: [] }, action: "commit", resource: null })), false);
});

test("denies a principal that differs from the actor and an operation that does not match", () => {
  assert.equal(policies["profile.save"](input({ principalId: "athlete-b" })), false);
  assert.equal(policies["profile.read"](input({ operation: "profile.save" })), false);
  assert.equal(policies["profile.save"](input({ operation: "profile.read" })), false);
});

test("is deny-by-default for malformed input and rejects unknown collections at configuration", () => {
  for (const bad of [{ collection: "audit" }, { collection: "__proto__" }, { collection: undefined }, undefined]) {
    assert.throws(() => createOwnProfilePolicies(bad), TypeError);
  }
  const malformed = input({ records: undefined });
  assert.equal(policies["profile.save"](malformed), false);
  assert.equal(Object.isFrozen(policies), true);
  assert.deepEqual(Object.keys(policies).sort(), ["profile.read", "profile.save"]);
});

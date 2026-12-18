import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequestValidator } from "../../../src/validation/requestValidation.mjs";
import { RequestBodyError } from "../../../src/http.mjs";

const sentinel = "PRIVATE_CREDENTIAL_HEALTH_VALUE";
const text = { type: "string", minLength: 0, maxLength: 4 };
const boolean = { type: "boolean" };
const array = items => ({ type: "array", minItems: 0, maxItems: 256, items });
const object = fields => ({ type: "object", fields });

function invalid(action) {
  assert.throws(action, error => {
    assert.ok(error instanceof RequestBodyError);
    assert.equal(error.status, 400); assert.equal(error.code, "VALIDATION_FAILED");
    assert.equal(error.message, "Invalid request body.");
    assert.deepEqual(Object.keys(error).sort(), ["code", "name", "status"]);
    assert.equal(`${error.stack}${JSON.stringify(error)}`.includes(sentinel), false);
    return true;
  });
}

function misconfigured(schema) {
  assert.throws(() => createRequestValidator(schema), error => {
    assert.ok(error instanceof TypeError);
    assert.equal(error.message, "Invalid request validation configuration.");
    assert.equal(error.status, undefined); assert.equal(error.code, undefined);
    assert.equal(`${error.stack}${JSON.stringify(error)}`.includes(sentinel), false);
    return true;
  });
}

test("strict nested shapes return only successful data without coercion, defaults or mutation", () => {
  const schema = object({ name: { ...text }, enabled: boolean, count: { type: "integer", min: 0, max: 2 },
    detail: { ...object({ tags: { type: "array", minItems: 1, maxItems: 2, items: { type: "enum", values: ["a", "b"] } } }), optional: true } });
  const validate = createRequestValidator(schema);
  const value = Object.freeze({ name: "", enabled: false, count: 0,
    detail: Object.freeze({ tags: Object.freeze(["a", "b"]) }) });
  assert.equal(validate(value), value);
  const minimal = Object.freeze({ name: "four", enabled: true, count: 2 });
  assert.equal(validate(minimal), minimal); assert.equal(Object.hasOwn(minimal, "detail"), false);
  for (const patch of [{ name: 1 }, { enabled: "false" }, { count: "1" }, { detail: null }, { detail: undefined },
    { extra: sentinel }, { detail: { tags: ["a"], extra: sentinel } }]) invalid(() => validate({ ...minimal, ...patch }));
  invalid(() => validate({ name: "a", enabled: true }));
  invalid(() => validate(Object.create(minimal)));
  for (const value of [null, undefined, [], true, "body"]) invalid(() => validate(value));
  schema.fields.name.maxLength = 100;
  schema.fields.detail.fields.tags.items.values.push("c");
  invalid(() => validate({ ...minimal, name: "longer" }));
  invalid(() => validate({ ...minimal, detail: { tags: ["c"] } }));
});

test("scalar bounds are inclusive, finite and typed; null requires an explicit enum", () => {
  const string = createRequestValidator({ type: "string", minLength: 2, maxLength: 4 });
  assert.equal(string("ab"), "ab"); assert.equal(string("abcd"), "abcd"); assert.equal(string("😀"), "😀");
  for (const value of ["a", "abcde", "x".repeat(100000), null, 12, new String("ab")]) invalid(() => string(value));
  const number = createRequestValidator({ type: "number", min: -1.5, max: 1.5 });
  for (const value of [-1.5, 0, 1.5]) assert.equal(number(value), value);
  for (const value of [-2, 2, NaN, Infinity, -Infinity, "0", null, 0n]) invalid(() => number(value));
  const integer = createRequestValidator({ type: "integer", min: Number.MIN_SAFE_INTEGER, max: Number.MAX_SAFE_INTEGER });
  for (const value of [Number.MIN_SAFE_INTEGER, 0, Number.MAX_SAFE_INTEGER]) assert.equal(integer(value), value);
  for (const value of [0.5, Number.MAX_SAFE_INTEGER + 1, Number.MIN_SAFE_INTEGER - 1]) invalid(() => integer(value));
  const choice = createRequestValidator({ type: "enum", values: [null, false, 0, "yes"] });
  for (const value of [null, false, 0, "yes"]) assert.equal(choice(value), value);
  for (const value of [true, "0", "false", {}, [], undefined, NaN]) invalid(() => choice(value));
  const flag = createRequestValidator(boolean);
  assert.equal(flag(true), true); assert.equal(flag(false), false);
  for (const value of [null, 0, 1, "true", new Boolean(false)]) invalid(() => flag(value));
});

test("arrays enforce length, dense JSON entries and per-item bounds", () => {
  const validate = createRequestValidator({ type: "array", minItems: 1, maxItems: 2, items: text });
  const value = Object.freeze(["", "four"]); assert.equal(validate(value), value);
  for (const value of [[], ["a", "b", "c"], ["longer"], [null], [undefined], new Array(2), new Array(1000000), {}, "a"])
    invalid(() => validate(value));
  invalid(() => validate(Object.assign(["a"], { extra: sentinel })));
  const maximum = createRequestValidator(array(boolean));
  assert.equal(maximum(Array(256).fill(true)).length, 256);
  invalid(() => maximum(Array(257).fill(true)));
});

test("depth and aggregate work are bounded for nested, cyclic and oversized data", () => {
  let schema = boolean; let value = true;
  for (let depth = 1; depth < 8; depth += 1) { schema = array(schema); value = [value]; }
  assert.equal(createRequestValidator(schema)(value), value);
  misconfigured(array(schema));
  let deep = true;
  for (let depth = 0; depth < 10000; depth += 1) deep = [deep];
  invalid(() => createRequestValidator(schema)(deep));
  const cyclic = []; cyclic.push(cyclic);
  invalid(() => createRequestValidator(schema)(cyclic));
  const validate = createRequestValidator(array(array(boolean)));
  const small = Array.from({ length: 7 }, () => Array(256).fill(true));
  assert.equal(validate(small), small);
  invalid(() => validate(Array.from({ length: 8 }, () => Array(256).fill(true))));
  assert.equal(validate(small), small);
  invalid(() => createRequestValidator(object({}))(Object.fromEntries(Array.from({ length: 10000 }, (_, index) => [`key${index}`, true]))));
});

test("malicious JSON keys and unsupported shapes fail without pollution, execution or disclosure", () => {
  const validate = createRequestValidator(object({ payload: object({ value: text }) }));
  for (const key of ["__proto__", "constructor", "prototype", sentinel]) {
    const value = JSON.parse(`{"payload":{"${key}":{"polluted":"${sentinel}"}}}`);
    const before = JSON.stringify(value);
    invalid(() => validate(value)); assert.equal(JSON.stringify(value), before);
    assert.equal(Object.hasOwn(Object.prototype, "polluted"), false);
  }
  let invoked = false;
  const getter = Object.defineProperty({}, "value", { enumerable: true, get() { invoked = true; throw new Error(sentinel); } });
  const hidden = Object.defineProperty({ value: "ok" }, sentinel, { value: true });
  const symbol = { value: "ok", [Symbol(sentinel)]: true };
  for (const payload of [getter, hidden, symbol, new Date(), new Map(), Object.create(null), () => sentinel, { value: Symbol(sentinel) }])
    invalid(() => validate({ payload }));
  assert.equal(invoked, false);
});

test("invalid internal schemas fail closed with a fixed configuration error", () => {
  for (const schema of [null, [], {}, { type: "any" }, { type: "__proto__" }, { ...text, optional: true },
    { ...text, minLength: -1 }, { ...text, maxLength: 4097 }, { ...text, minLength: 5 }, { ...text, maxLength: 1.5 },
    { type: "string", maxLength: 4 }, { ...text, pattern: /anything/ }, { ...text, [sentinel]: sentinel },
    { type: "number", min: 0, max: Infinity }, { type: "number", min: 2, max: 1 }, { type: "number", min: "0", max: 1 },
    { type: "integer", min: 0.5, max: 2 }, { type: "integer", min: 0, max: Number.MAX_SAFE_INTEGER + 1 },
    { ...array(boolean), maxItems: 257 }, { ...array(boolean), minItems: 2, maxItems: 1 }, { ...array({ ...boolean, optional: true }) },
    { type: "enum", values: [] }, { type: "enum", values: [true, true] }, { type: "enum", values: [NaN] },
    { type: "enum", values: [{}] }, { type: "enum", values: [undefined] }, { type: "enum", values: ["a".repeat(4097)] },
    { type: "enum", values: Array.from({ length: 33 }, (_, index) => index) }, object({ field: { ...boolean, optional: "true" } }),
    object({ ["__proto__"]: boolean }), object({ ["a".repeat(129)]: boolean })]) misconfigured(schema);
  let invoked = false;
  misconfigured(Object.defineProperty({}, "type", { enumerable: true, get() { invoked = true; throw new Error(sentinel); } }));
  misconfigured({ ...boolean, validate() { invoked = true; } });
  assert.equal(invoked, false);
  const cyclic = array(boolean); cyclic.items = cyclic; misconfigured(cyclic);
  misconfigured(object(Object.fromEntries(Array.from({ length: 65 }, (_, index) => [`field${index}`, boolean]))));
  const manyNodes = object(Object.fromEntries(Array.from({ length: 64 }, (_, index) => [`field${index}`, array(boolean)])));
  misconfigured(manyNodes);
  assert.deepEqual(createRequestValidator(object({}))({}), {});
  assert.equal(createRequestValidator({ type: "string", minLength: 0, maxLength: 4096 })("a".repeat(4096)).length, 4096);
});

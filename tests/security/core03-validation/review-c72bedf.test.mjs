import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.env.CORE03_VALIDATION_ROOT;
assert.ok(root, 'CORE03_VALIDATION_ROOT must identify the reviewed candidate');
const source = join(root, 'imulab-backend/src/validation/requestValidation.mjs');
assert.equal(createHash('sha256').update(readFileSync(source)).digest('hex'),
  '8a90a3100a246badc30876777cdae91189209d1998a762919a173185573995f5');
const { createRequestValidator } = await import(pathToFileURL(source));
const { RequestBodyError } = await import(pathToFileURL(join(root, 'imulab-backend/src/http.mjs')));
const parsed = value => JSON.parse(JSON.stringify(value));
const sentinel = 'SYNTHETIC_PRIVATE_HEALTH_FIELD';

function invalid(action) {
  assert.throws(action, error => {
    assert.ok(error instanceof RequestBodyError);
    assert.equal(error.status, 400);
    assert.equal(error.code, 'VALIDATION_FAILED');
    assert.equal(error.message, 'Invalid request body.');
    assert.equal(error.cause, undefined);
    assert.deepEqual(Object.keys(error).sort(), ['code', 'name', 'status']);
    assert.equal(`${error.stack}${JSON.stringify(error)}`.includes(sentinel), false);
    return true;
  });
}

test('QA: structural schema snapshots isolate validators and require explicit optional:false fields', () => {
  const schema = { type: 'object', fields: {
    toString: { type: 'boolean', optional: false },
    hasOwnProperty: { type: 'boolean' },
    valueOf: { type: 'enum', values: [null] },
  } };
  const original = createRequestValidator(schema);
  const value = parsed({ toString: false, hasOwnProperty: true, valueOf: null });
  const before = JSON.stringify(value);
  assert.equal(original(value), value);
  schema.fields.toString.optional = true;
  delete schema.fields.hasOwnProperty;
  schema.fields[sentinel] = { type: 'boolean' };
  const revised = createRequestValidator(schema);
  const revisedValue = parsed({ valueOf: null, [sentinel]: true });
  assert.equal(revised(revisedValue), revisedValue);
  assert.equal(original(value), value);
  invalid(() => original(parsed({ hasOwnProperty: true, valueOf: null })));
  invalid(() => original(parsed({ toString: false, valueOf: null })));
  invalid(() => original(revisedValue));
  invalid(() => revised(value));
  assert.equal(JSON.stringify(value), before);
  assert.deepEqual(revisedValue, { valueOf: null, [sentinel]: true });
});

test('QA: exactly 128 schema nodes compile, shared descriptors cannot bypass the aggregate limit', () => {
  const shared = { type: 'array', minItems: 0, maxItems: 1, items: { type: 'boolean' }, optional: true };
  const fields = Object.fromEntries(Array.from({ length: 63 }, (_, index) => [String(index), shared]));
  fields.required = { type: 'boolean' };
  const schema = { type: 'object', fields };
  const validate = createRequestValidator(schema);
  const value = parsed({ required: true });
  assert.equal(validate(value), value);
  fields.required = shared;
  assert.throws(() => createRequestValidator(schema), error => {
    assert.ok(error instanceof TypeError);
    assert.equal(error.message, 'Invalid request validation configuration.');
    assert.equal(error.code, undefined);
    assert.equal(error.status, undefined);
    assert.equal(error.cause, undefined);
    return true;
  });
  assert.equal(validate(value), value);
  fields.required = { type: 'boolean' };
  assert.equal(createRequestValidator(schema)(value), value);
});

test('QA: absent optional fields consume work and the inclusive 4096-unit budget resets per call', () => {
  const fields = Object.fromEntries(Array.from({ length: 63 }, (_, index) =>
    [`${sentinel}_${index}`, { type: 'boolean', optional: true }]));
  const validate = createRequestValidator({ type: 'array', minItems: 0, maxItems: 64,
    items: { type: 'object', fields } });
  const boundary = parsed(Array.from({ length: 63 }, () => ({})));
  const excessive = parsed(Array.from({ length: 64 }, () => ({})));
  const before = JSON.stringify(excessive);
  assert.equal(validate(boundary), boundary);
  invalid(() => validate(excessive));
  assert.equal(validate(boundary), boundary);
  assert.equal(JSON.stringify(excessive), before);
  assert.ok(boundary.every(value => Object.keys(value).length === 0));
});

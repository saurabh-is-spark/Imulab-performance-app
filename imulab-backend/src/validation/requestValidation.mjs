import { RequestBodyError } from "../http.mjs";

const limits = Object.freeze({ depth: 8, schemaNodes: 128, work: 4096, fields: 64, keyLength: 128,
  stringLength: 4096, arrayLength: 256, enumValues: 32 });
const unsafeKeys = new Set(["__proto__", "prototype", "constructor"]);
const shapes = Object.freeze({
  object: ["type", "fields"], array: ["type", "items", "minItems", "maxItems"],
  string: ["type", "minLength", "maxLength"], number: ["type", "min", "max"],
  integer: ["type", "min", "max"], boolean: ["type"], enum: ["type", "values"],
});

function requireValid(condition) {
  if (!condition) throw new Error("Invalid validation data.");
}

function spend(budget, amount = 1) {
  budget.remaining -= amount;
  requireValid(budget.remaining >= 0);
}

function ownEntries(value, maximum, array = false) {
  requireValid(value !== null && typeof value === "object" && Array.isArray(value) === array &&
    Object.getPrototypeOf(value) === (array ? Array.prototype : Object.prototype));
  const entries = [];
  for (const name in value) {
    requireValid(entries.length < maximum && Object.hasOwn(value, name) && name.length <= limits.keyLength && !unsafeKeys.has(name));
    const property = Object.getOwnPropertyDescriptor(value, name);
    requireValid(property && Object.hasOwn(property, "value") && property.enumerable);
    entries.push([name, property.value]);
  }
  requireValid(Reflect.ownKeys(value).length === entries.length + (array ? 1 : 0));
  return entries;
}

function arrayValues(value, maximum) {
  requireValid(Array.isArray(value) && value.length <= maximum);
  const entries = ownEntries(value, maximum, true);
  requireValid(entries.length === value.length);
  return entries.map(([name, item], index) => {
    requireValid(name === String(index));
    return item;
  });
}

function boundedRange(minimum, maximum, ceiling) {
  requireValid(Number.isSafeInteger(minimum) && Number.isSafeInteger(maximum) &&
    minimum >= 0 && minimum <= maximum && maximum <= ceiling);
}

function compile(schema, budget, depth = 1, field = false) {
  spend(budget);
  requireValid(depth <= limits.depth);
  const options = new Map(ownEntries(schema, 5));
  const type = options.get("type");
  requireValid(typeof type === "string" && Object.hasOwn(shapes, type));
  const optional = options.has("optional");
  requireValid(shapes[type].every(name => options.has(name)) && options.size === shapes[type].length + Number(optional));
  requireValid(!optional || field && typeof options.get("optional") === "boolean");
  const node = { type, optional: optional && options.get("optional") };
  if (type === "object") {
    node.fields = new Map(ownEntries(options.get("fields"), limits.fields).map(([name, child]) =>
      [name, compile(child, budget, depth + 1, true)]));
  } else if (type === "array") {
    node.min = options.get("minItems"); node.max = options.get("maxItems");
    boundedRange(node.min, node.max, limits.arrayLength);
    node.items = compile(options.get("items"), budget, depth + 1);
  } else if (type === "string") {
    node.min = options.get("minLength"); node.max = options.get("maxLength");
    boundedRange(node.min, node.max, limits.stringLength);
  } else if (type === "number" || type === "integer") {
    node.min = options.get("min"); node.max = options.get("max");
    requireValid(Number.isFinite(node.min) && Number.isFinite(node.max) && node.min <= node.max);
    requireValid(type !== "integer" || Number.isSafeInteger(node.min) && Number.isSafeInteger(node.max));
  } else if (type === "enum") {
    const values = arrayValues(options.get("values"), limits.enumValues);
    requireValid(values.length > 0);
    for (const value of values) {
      requireValid(value === null || typeof value === "boolean" || typeof value === "number" && Number.isFinite(value) ||
        typeof value === "string" && value.length <= limits.stringLength);
    }
    node.values = new Set(values);
    requireValid(node.values.size === values.length);
  }
  return node;
}

function validate(node, value, budget, depth = 1) {
  spend(budget);
  requireValid(depth <= limits.depth);
  if (node.type === "object") {
    const entries = ownEntries(value, node.fields.size);
    spend(budget, entries.length);
    const submitted = new Map(entries);
    for (const name of submitted.keys()) requireValid(node.fields.has(name));
    for (const [name, child] of node.fields) {
      spend(budget);
      if (!submitted.has(name)) requireValid(child.optional);
      else validate(child, submitted.get(name), budget, depth + 1);
    }
  } else if (node.type === "array") {
    requireValid(Array.isArray(value) && value.length >= node.min && value.length <= node.max);
    spend(budget, value.length);
    for (const item of arrayValues(value, node.max)) validate(node.items, item, budget, depth + 1);
  } else if (node.type === "string") {
    requireValid(typeof value === "string" && value.length >= node.min && value.length <= node.max);
  } else if (node.type === "number" || node.type === "integer") {
    requireValid(typeof value === "number" && Number.isFinite(value) && value >= node.min && value <= node.max);
    requireValid(node.type !== "integer" || Number.isSafeInteger(value));
  } else if (node.type === "boolean") {
    requireValid(typeof value === "boolean");
  } else {
    requireValid(node.values.has(value));
  }
}

export function createRequestValidator(schema) {
  let compiled;
  try { compiled = compile(schema, { remaining: limits.schemaNodes }); }
  catch { throw new TypeError("Invalid request validation configuration."); }
  return value => {
    try { validate(compiled, value, { remaining: limits.work }); }
    catch { throw new RequestBodyError("invalid"); }
    return value;
  };
}

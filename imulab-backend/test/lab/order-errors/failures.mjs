export const sentinel = "SYNTHETIC_LAB_SECRET_HEALTH_7e9d51c3";

export function thrownValue(kind, onInspect) {
  if (kind === "error") return new Error(sentinel);
  if (kind === "string") return sentinel;
  if (kind === "object") return { message: sentinel, stack: sentinel, cause: { health: sentinel } };
  if (kind === "cause") return new Error("Synthetic outer failure", { cause: new Error(sentinel) });
  if (kind === "duplicate-message") return new Error("externalSampleId already exists for this lab.");
  if (kind === "spoofed-marker") return {
    name: "LabOrderConflictError", code: "IDEMPOTENCY_CONFLICT", message: sentinel,
  };
  if (kind === "opaque") {
    const failure = new Error();
    for (const field of ["stack", "message", "cause", "toJSON", "toString", Symbol.toPrimitive]) {
      Object.defineProperty(failure, field, {
        configurable: true,
        get() { onInspect(); throw new Error(sentinel); },
      });
    }
    return failure;
  }
  throw new Error("Unknown synthetic failure kind.");
}

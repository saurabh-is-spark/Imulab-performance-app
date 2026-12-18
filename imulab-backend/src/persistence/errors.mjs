export class RepositoryError extends Error {
  constructor(code, reason) {
    super(code);
    this.name = "RepositoryError";
    this.code = code;
    if (reason) this.reason = reason;
  }
}

export function fail(code, reason) {
  throw new RepositoryError(code, reason);
}

export class EventCollision extends RepositoryError {
  #receipt;

  constructor(receipt) {
    super("EVENT_CONFLICT");
    this.#receipt = receipt;
  }

  get receipt() { return this.#receipt; }
}

export function safeDatabaseError(error) {
  if (error instanceof RepositoryError) return error;
  const code = {
    "23505": "UNIQUE_CONFLICT",
    "23503": "REFERENCE_CONFLICT",
    "23514": "INVALID_RECORD",
    "23502": "INVALID_RECORD",
    "42501": "ACCESS_DENIED",
    "40001": "TRANSACTION_CONFLICT",
    "40P01": "TRANSACTION_CONFLICT",
  }[error?.code] || "STORAGE_UNAVAILABLE";
  return new RepositoryError(code);
}

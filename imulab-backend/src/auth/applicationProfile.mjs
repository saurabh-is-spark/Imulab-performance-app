import { randomUUID } from "node:crypto";
import { fingerprint } from "../persistence/repository.mjs";
import { RepositoryError } from "../persistence/errors.mjs";
import { SUBJECT_RECORD_ID } from "../persistence/records.mjs";
import { validateProfileSave } from "../validation/profileSave.mjs";

function view(row) {
  if (!row) return { version: 0, profile: null, updatedAt: null };
  const { profile, updatedAt } = row.data;
  return { version: row.revision, profile, updatedAt };
}

/**
 * Own-profile read and save over a session runtime. The record id is always the authenticated subject,
 * substituted by the session authority; no request value selects the record. The profile version is the
 * repository revision, so a stale or duplicate first save is rejected, never merged.
 */
export function createApplicationProfile({ runtime, collection, environment, now = () => new Date() }) {
  if (typeof runtime?.withTransaction !== "function" || typeof collection !== "string" || typeof environment !== "string") {
    throw new RepositoryError("AUTHENTICATION_UNAVAILABLE");
  }
  const request = input => ({ token: input.token, signal: input.signal, environment });
  const operation = (name, records, extra = {}, key = randomUUID()) => ({ operation: name, key, operationId: randomUUID(),
    fingerprint: fingerprint({ operation: name, ...extra }), records });
  return Object.freeze({
    async read(input) {
      // The repository stores a transaction's result as an immutable receipt. A read is never replayed, so the
      // receipt holds only the version and the profile is returned outside it, leaving no extra copy behind.
      let current;
      await runtime.withTransaction(request(input), operation("profile.read", []), async (transaction, actor) => {
        current = view(await transaction.read(collection, actor.subjectId));
        return { version: current.version };
      });
      return current;
    },
    save(input) {
      const { expectedVersion, profile, idempotencyKey } = validateProfileSave(input.body);
      return runtime.withTransaction(request(input),
        operation("profile.save", [{ collection, id: SUBJECT_RECORD_ID }], { expectedVersion, profile }, idempotencyKey),
        async (transaction, actor) => {
          const existing = await transaction.read(collection, actor.subjectId);
          if ((existing?.revision ?? 0) !== expectedVersion) throw new RepositoryError("STALE_REVISION");
          // clientId is the authenticated subject; the table requires it to equal the row id.
          const record = { id: actor.subjectId, clientId: actor.subjectId, profile, updatedAt: now().toISOString() };
          return view(existing ? await transaction.update(collection, record, expectedVersion)
            : await transaction.insert(collection, record));
        });
    },
  });
}

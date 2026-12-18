// In-memory holder for the current access token. It is never persisted here and never logged.
// AuthContext owns the session and keeps this in step; transport code only reads it.

let current: string | null = null;
let unauthorized: (() => void | Promise<void>) | null = null;

// Every sign-in, sign-out, lock and unlock starts a new epoch. A request remembers the epoch it began in
// and is never retried or cleared under a different one, so it cannot run as another account.
let epoch = 0;

export function getSessionEpoch(): number {
  return epoch;
}

export function advanceSessionEpoch(): number {
  epoch += 1;
  return epoch;
}

/** A 401 ends the session only if a credential was sent and the session that sent it is still the current one. */
export function endsSessionOn401(sentCredential: boolean, status: number, requestEpoch: number): boolean {
  return sentCredential && status === 401 && requestEpoch === epoch;
}

export function getSessionToken(): string | null {
  return current;
}

export function setSessionToken(token: string | null): void {
  current = token;
}

export function setUnauthorizedHandler(handler: (() => void | Promise<void>) | null): void {
  unauthorized = handler;
}

export function notifyUnauthorized(): void | Promise<void> {
  return unauthorized?.();
}

// Provider refresh tokens rotate, so two renewals must never run at once: concurrent callers share one.
let refresher: (() => Promise<string | null>) | null = null;
let inflight: Promise<string | null> | null = null;
let inflightEpoch = -1;

export function setSessionRefresher(fn: (() => Promise<string | null>) | null): void {
  refresher = fn;
  inflight = null;
}

/** Resolves a renewed access token, null if the session cannot be renewed, and rejects if renewal was unavailable. */
export function refreshSessionToken(): Promise<string | null> {
  if (!refresher) return Promise.resolve(null);
  // A renewal started for another session is never joined: it would fail for the new one.
  if (!inflight || inflightEpoch !== epoch) {
    const started = refresher();
    inflight = started;
    inflightEpoch = epoch;
    const release = () => { if (inflight === started) inflight = null; };
    started.then(release, release);
  }
  return inflight;
}

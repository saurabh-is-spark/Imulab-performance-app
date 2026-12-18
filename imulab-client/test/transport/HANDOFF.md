# CORE-07 / FE-02 / FE-03 groundwork: authenticated client transport

30 October 2026. Candidate for ATHLETE and TL review, stacked on the backend profile routes (`a14924f`). Pure modules only. No screen, provider, shared layout, package, configuration or existing service file is changed, and the app does not use these modules yet.

## What it adds

- `lib/authenticatedClient.ts`: protected requests send `Authorization: Bearer <current token>` read at call time, or are not sent (`AUTH_REQUIRED`). Paths must be same-origin absolute paths with no query, so the credential cannot be aimed at another host. 401 calls `onUnauthorized` once and surfaces `SESSION_EXPIRED`; 403, 409, other 4xx, network failure, invalid JSON and 5xx stay distinct errors. Failure never becomes synthetic success and there is no mock fallback. Errors carry no token, URL or server message.
- `services/profileApi.ts`: `read()` and `save(expectedVersion, localProfile)` for `/profile`. Only the server allowlist is sent; `clientId`, timestamps, `femaleHealth`, `wearablePreferences` and deprecated `age` are dropped. A 409 surfaces as `CONFLICT` so the caller reloads instead of overwriting.
- `services/sessionApi.ts`: provider password sign-in (public project URL and anon key from build configuration), then `POST /auth/session` activation, and `POST /auth/logout`.

## Decisions and gaps for TL / ATHLETE

- Provider configuration (`EXPO_PUBLIC_SUPABASE_URL`, anon key) does not exist yet in `.env.example`, `app.config.js` or `backendPolicy.js`. Production HTTPS and loopback validation of the API origin must still go through `validateClientBackend`; this client only checks origin shape.
- Token refresh is not implemented. A session ends when the access token expires and the user signs in again.
- `redirect: "error"` is not enforced by React Native's fetch. The server does not redirect these routes.
- Wiring (FE-02, FE-03) is not done: `AuthContext.tsx` still calls the legacy `authenticateUser`; `clientOnboarding.ts` is still local-only; `httpBackend.ts` sends no Authorization header. FE-02 stays held until CORE-07 is accepted.
- Logout and account-switch cache clearing needs a list of every per-user cache, which this change does not enumerate.

## Evidence

```sh
cd imulab-client
node --import ./test/transport/register.mjs --test test/transport/transport.test.mjs
```

7 of 7 synthetic checks pass using Node's native type stripping and a test-only resolver hook. TypeScript and lint were not run: this copy has no installed dependencies, so type correctness under the Expo `strict` config is unverified.

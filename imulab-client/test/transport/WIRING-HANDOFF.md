# FE-02 / FE-03 / CORE-07 wiring candidate

30 October 2026. Candidate for ATHLETE and TL review, stacked on `d60412a`. FE-02 is formally held until CORE-07 is accepted, so this is a prepared candidate, not an accepted release. No managed, phone or staging evidence exists for it.

## What changes

- `services/serverSession.ts` (new): `serverSessionMode` is `server` (provider URL, anon key and an HTTP API origin all configured), `legacy` (explicit demo backends) or `unconfigured` (production without provider settings: sign-in is refused, never routed to a demo path).
- `auth/AuthContext.tsx`: in `server` mode sign-in is provider password sign-in then server session activation. The access token is mirrored to an in-memory holder (`services/sessionToken.ts`) that is empty when locked or signed out. Sign-out revokes the server session first (best effort), then clears the token, the in-memory completion and profile caches, the stored session and this device's local onboarding copy. A 401 from any protected call ends the session locally without a second server call. Each new sign-in clears the previous account's in-memory state.
- `services/clientOnboarding.ts`: in `server` mode drafts stay local and the final save (`markComplete`) is written to `/profile` first. If the server save fails the answers stay as a local draft, completion is not recorded, and the error reaches the screen. Reads prefer the server: a saved server profile means onboarding is complete, and a local completion with no server record is ignored. If the server is unreachable the local copy is used. `femaleHealth` and `wearablePreferences` stay local only.
- `services/skipClientOnboarding.ts`: the demo skip-account seed is disabled in `server` mode.
- `services/providers/httpBackend.ts`: requests carry `Authorization` when a session exists, and a 401 on such a request ends the session.
- `services/backend.ts` exports the validated `apiOrigin`. `.env.example` documents `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (empty).
- `lib/authenticatedClient.ts`: error messages are now readable for screens.

## Decisions for TL / ATHLETE

- The server profile has no completion field, so "server record exists" means complete. Partial saves therefore stay local until the last step. A server-side completion marker would need a backend schema change.
- `femaleHealth` and `wearablePreferences` are not synced, so they do not follow the athlete to another device.
- Logout deletes this device's onboarding copy in `server` mode. An unsent draft is lost on logout.
- No token refresh: a session ends when the access token expires.
- Other `httpBackend` routes (panels, plans, coach) now send the token but are not served by the current application server; those screens will show errors in `server` mode, not mock data.
- `AuthContext.tsx` keeps one existing `react-hooks/exhaustive-deps` warning on `useMemo`; it now names `signOut` as well as `updateSessionUser`.

## Evidence

From `imulab-client`, using the original repository's installed dependencies through a temporary read-only link that was removed afterwards:

- `tsc --noEmit -p .` exit 0 with these changes (the strict project config).
- `eslint` on all changed and new files: 0 errors, 1 warning (above, same rule as baseline).
- `node --import ./test/transport/register.mjs --test test/transport/transport.test.mjs`: 8 of 8 pass (transport, profile API, session API, profile store).

Not verified: any screen on a device or simulator, the sign-in flow against a real provider, onboarding save and reopen, logout cache clearing in the running app, and the database-backed backend suites.

## 2 November 2026: own blood results over the reviewed routes

- `services/resultsApi.ts`: `list(clientId)` and `read(clientId, panelId)` on `GET /clients/:clientId/panels[/:panelId]` through the authenticated client. The shape is checked before anything is shown; a server `value: null` becomes `value: 0` with `numeric: false` (the prototype `Marker.value` type is a number; charts already check the flag); `reportState` and `review` are carried through and a review is never assumed.
- `services/serverSession.ts` exports `serverResultsApi` in server mode only. `services/api.ts` routes `getPanelsByClientId` and `getPanelForClientById` through it in server mode; demo and legacy keep their backends. Partner and unscoped panel calls are untouched (those routes are classified unavailable on the server).
- `lib/authenticatedClient.ts`: same-origin paths may now contain `:` and `.` inside a segment because server record identifiers do; `//`, `.` and `..` segments, `%`, `?` and `#` are still refused. This is a change to accepted CORE-07 transport, covered by new tests.
- `features/knit/KnitResults.tsx`: 403 shows "not switched on for your account yet" (no `blood.read` grant), 401 asks to sign in again, anything else keeps the retry card; a server panel shows corrected/partial state and "Not yet reviewed by a practitioner".
- Evidence: `node --import ./test/transport/register.mjs --test test/transport/results.test.mjs test/transport/transport.test.mjs` 24 of 24; `npx tsc --noEmit` clean; results screen checked in the simulator on demo data. Not proven: a real session against the reviewed server (needs the staging run and a `blood.read` grant).

## Laboratory orders (LAB-06), 2 November 2026

- `services/ordersApi.ts`: `place(clientId, panel, idempotencyKey)` and `list(clientId)` over the authenticated client on `/clients/:clientId/orders`. Every answer is shape-checked (`toLabOrder`); an unknown state is UNAVAILABLE, never shown as ordered. `orderablePanelFor` maps a catalogue name ("StrongState: Drive") to the server's family (`StrongState`); anything else is refused before a request is made.
- `services/api.ts`: `placeLabOrder(clientId, catalogueName)` uses the server route in server mode with a fresh idempotency key per tap (`newIdempotencyKey`), and the legacy best-effort mint otherwise, returning null so callers can tell. `getLabOrdersForClient` lists orders in server mode and returns [] otherwise.
- `app/(protected)/(client)/order-blood-test.tsx`: the laboratory order is placed before checkout opens. Server refusals are shown in plain words from `ClientRequestError.serverCode` (PROFILE_INCOMPLETE, ORDER_IN_PROGRESS) or code (ACCESS_DENIED, sign-in); a `failed` order shows the laboratory's sanitised reason; in both cases checkout does not open. `pending` and `ordered` proceed. Legacy mode behaviour is unchanged.
- `lib/types.ts`: `OrderablePanel`, `LabOrderState`, `LabOrder`.
- Evidence: `test/transport/orders.test.mjs` (2 tests), 26 transport tests pass, `npx tsc --noEmit` clean. The order screen was not driven in the simulator (demo mode uses the legacy path); the app renders after the change.
- Not yet: a screen that lists orders and their state (`getLabOrdersForClient` is ready for it); sending a planned collection time; any payment link.

# LAB handoff

## Owner response

## LAB handoff

**Status:** Record-only handoff; no repository re-audit, commands, edits or external actions performed. TL reports integration `660278a99d0515951fa9d03fa0fa1422e9299753`. Historical permissions below are not renewed execution grants.

### Ownership
LAB owns assigned backend lab adapters, canonical ingestion, lab handlers, marker catalogue, lab regression tests, and assigned blood-panel/PDF presentation. Each bounded release further restricted editable files. Shared router/HTTP helpers, contracts, schemas, managed infrastructure and deployment were outside these corrections.

Primary handoffs:
- `imulab-backend/test/lab/order-errors/HANDOFF.md:1`
- `imulab-backend/test/lab/source-ranges/HANDOFF.md:1`
- `imulab-backend/test/lab/alderley-vendor-questions.md:1`

### Accepted work and evidence
- **LAB-01/LAB-03:** `da88614` removed false clinician attribution/generated review presentation and duplicate compile definitions; added synthetic regression fixtures. Frozen alignment `87bc1971a580f2c092cc344019cb8ac0458f167b` preserved 18 scenarios/25 deliveries and checked all 117 canonical specifications. Fixture normalization is not application-policy execution.
- **Exception redaction:** `7894399039f9f14ccbcd1e9798c5b72de42025aa`, integrated as `2b04c4d`. Provider exceptions persist fixed non-secret failure text; only the real typed duplicate marker returns safe409; unknown persistence exceptions use safe500. Fifteen owner HTTP tests passed; TL reported eleven independent cases.
- **Source fidelity:** `d2ec10142e937ea92c1fd68a30b784d71851221a` removed unapproved range/status overwrites without changing identity mappings. `7d3ae41aee92a5cdc0908f7b7b3cb19f9a0b8e7c` aligned the ferritin check and added exact source-range/no-invented-target assertions. Integrated through `5f0d12c`, acceptance recorded at `b671118`. Sixteen focused tests passed; TL reported eight independent cases. The reconciled aggregate backend check passed.
- **Vendor questions:** `3ef12420edd412df942977734dcdf3e74091f595` was accepted unchanged. It contains six redacted questions, exact document locators and supported mapping decisions; not vendor answers.

### Preparation-only and remaining limitations
All LAB execution evidence above is **local synthetic evidence**: disposable stores, parser/store/reload/projection tests, and loopback HTTP with outbound transports blocked. LAB supplied **no managed-platform, live vendor or physical-phone proof**.

The prototype still submits before local persistence and can return local201 after a provider exception; this does not prove remote success. Historical overwritten observations were not recovered. Legacy normal-to-`optimal` interpretation, raw-flag persistence, AB12/B12 identity and nonnumeric display-zero limitations remain unresolved.

Alderley must confirm authentication header/value format, permitted synthetic namespace/panel and charges, callback authentication, ACK/retry/reconciliation rules, and partial/final/correction identity. No credential access or vendor contact occurred in the follow-up.

TL-02 remains frozen; Supabase is selected. Whole LAB-02 and dependent lab/clinical work remain unaccepted. Managed app-session remains unaccepted; the latest one-run proposal is **HELD pending specific permission**. FE-02 remains held until CORE-07.

### Next task and prior checks
No implementation is authorised beyond this handoff. The smallest proposed follow-up is reconciling **redacted vendor answers** against the accepted six-question document under a fresh TL release.

Previously used from the backend directory:
- `node --test test/lab/*.test.mjs`
- `node --test test/lab/order-errors/*.test.mjs`
- `node --test test/lab/source-ranges/*.test.mjs`
- `npm run check`
- `npm run test:core`

Historical results: 41 root LAB tests, 15 order-error tests, 16 source-range tests and 16 CORE tests passed. Scoped whitespace and ownership checks also passed; these are not fresh validation of today’s integration.

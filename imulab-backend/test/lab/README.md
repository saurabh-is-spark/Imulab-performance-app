# LAB-03 synthetic regression fixtures

These synthetic specifications are aligned to frozen **TL-02 1.0.0**, **not an approved vendor contract or evidence that live ingestion is safe**. They contain invented identifiers and patient details only. No vendor account, service, real order or external messaging is used. The 18 original scenarios and 25 expected delivery snapshots are unchanged; execution against the selected adapter remains `BLOCKED_DRIVER_BINDING`. See `FROZEN_ADAPTER_MAPPING.md` for the exact interface mapping and remaining runtime prerequisites.

From the repository root:

```sh
node --test imulab-backend/test/lab/*.test.mjs
node --test imulab-client/test/lab/*.test.mjs
```

The client checks use the existing client TypeScript dependency. No new packages or package scripts are required. Run the existing backend check separately with `npm run check` inside `imulab-backend`.

## Fixture format and persistence expectations

`fixtures/lab-events.mjs` exports metadata, 18 scenarios, and 11 numeric parser cases. Each scenario has an initial store projection and sequential requests. Every delivery declares its disposition, reason, and the complete expected persisted projection after that delivery. Expected numeric values and retained marker rows are specified explicitly; no ingestion implementation generates the expected outcomes.

The proposed projection includes current `patients`, `orders`, `samples`, `markerResults`, plus proposed restricted `events`, `revisions`, `quarantine` and `securityAudit` records. These new collections are fixture vocabulary only: no repository schema, shared DTO or migration has been changed. Generated IDs in a future test driver must be deterministic or consistently mapped to the fixture aliases; existing IDs must be preserved.

`authentication` represents a synthetic verifier/configuration outcome. It does not define the lab's header, signature algorithm, credential format or retry/HTTP protocol. `revision` and `correctsRevision` in this fixture DSL are explicit synthetic ordering tokens. Their numerical sequence is a test assumption, not permission to sort vendor revisions or use delivery time as authority. A real adapter must preserve opaque `sourceRevision` separately from the server's internal revision, and supply vendor-approved ordering evidence before these scenarios can drive ingress.

The fixtures cover:

| Case | Expected clinical persistence | Audit / quarantine decision |
|---|---|---|
| Missing/placeholder configuration, missing/invalid authentication | No patient, order, sample, marker or history changes | Reject; safe denial audit without raw payload or credentials; no health-data quarantine |
| Valid authentication and a unique trusted accession/order | Same patient/order/sample IDs; first partial result | Applied event and immutable revision snapshot |
| Unknown accession, even with matching name/DOB and a submitted client ID | No patient creation, reassignment or clinical write | Open `unknown_accession` quarantine with restricted synthetic payload |
| Same accession at a different authenticated lab | No attachment to the original lab's order | `unknown_accession` quarantine |
| Ambiguous order or conflicting client hint | Clinical records unchanged | `ambiguous_accession` or `identity_conflict` quarantine |
| Exact replay, including quarantined events and corrections | Byte-equivalent projected state; no second marker/history row | Original event/quarantine reused; duplicate disposition |
| Two partials, then a final subset | Retain omitted markers; stable row IDs; only supplied marker values updated; order/sample complete only at final | One applied event and immutable full snapshot for each accepted revision |
| Late older revision | Current final result and every earlier snapshot unchanged | `ignored/stale_revision` event retained for audit; no quarantine |
| Same event ID with different content | Current records/history unchanged | Preserve original event; restricted `event_id_conflict` quarantine retains conflicting payload |
| New event, same revision, different content | Current records/history unchanged | `revision_conflict` quarantine |
| Partial after final; ordinary final after correction | No reopening or silent replacement | `status_regression` or `correction_required` quarantine |
| Valid correction of known final revision | Preserve sample/marker identity, update supplied result, retain superseded full snapshots | New revision explicitly links `correctsRevision`; replay is a no-op |
| Unknown correction target or absent revision | Clinical records unchanged | `unknown_correction_target` or `missing_revision` quarantine |
| HAEM, bounded and blank values alongside numeric results | Raw value, source flag/range and unit retained; nonnumeric value is null, never fabricated zero | Accepted qualitative result; no whole-panel quarantine solely for a nonnumeric value |

Source flag/range fixtures are fidelity requirements, not clinically approved interpretation rules. The current adapter overwrites some source interpretation through its display overlay; LAB-02 owns that follow-up. Nonnumeric client DTOs currently carry a legacy numeric placeholder plus `numeric: false`; the checks ensure display/trends honour the flag. Replacing that legacy placeholder with a nullable public value requires TL's versioned DTO work.

## What the checks prove

- `fixtures.test.mjs` checks coverage and consistency of the expected persistence, identity, history and quarantine decisions, exercises the real numeric parser, and verifies that the reusable driver assertion catches incorrect decisions and missing rows.
- `nonnumeric-persistence.test.mjs` runs the existing adapter, local store, reload and panel mapper against synthetic values. It creates a fresh temporary store and removes it afterwards. Outbound fetch is prohibited.
- `configured-auth.test.mjs` checks the current configured adapter's two existing credential paths and verifies all three lab handlers reject missing/invalid credentials before reading the body. This characterizes prototype code; it does not approve either mechanism for the vendor. Outbound fetch is prohibited.
- Client checks capture the actual HTML passed to the PDF printer and exercise marker grouping/trends. They do not run a native print/share dialog or render a physical PDF.
- `frozen-alignment.test.mjs` checks the frozen artifact hashes, unchanged LAB expectations, canonical normalization and blood/selector/export semantics. It does not call a SQL, credential or vendor driver.

The fixture expectation checks **do not run authentication, association, replay, revision or quarantine expectations against production ingestion**. That implementation is deliberately still LAB-04/LAB-05 scope. Current code remains fail-open when the configured webhook secret is absent/placeholder, can match patients by name, and replaces marker rows without revision handling. A green fixture check is not a release gate for those behaviours.

## Integration driver for LAB-04/LAB-05

`verify-scenario.mjs` exports `verifyLabEventScenario(scenario, driver)`. It retains a local assertion-helper interface, not CORE's selected adapter API:

- `reset(initial)`: initialize an isolated repository from the supplied complete projection.
- `ingest(request)`: use a future reviewed bridge to the real handler/application boundary and return exactly `{ decision, reason }` from restricted receipt observations. Authentication labels generate test credentials/configuration; they must never bypass the verifier as a trusted actor or boolean.
- `snapshot()`: reload committed records through the repository and return the complete projection, including restricted event/quarantine/history records. Normalize generated aliases and deterministic time only; do not drop clinical fields or derive output from expected fixtures.

The verifier clones inputs and checks every delivery before advancing. The selected adapter uses `reset({caseId, setup, clock})`, `issueCredential`, `request`, `barrier/release`, `inspect` and `dispose`; the wrapper must clean up in `finally`. `FROZEN_ADAPTER_MAPPING.md` records this mapping without implementing a runtime bridge. Contract freeze is complete; accepted runtime predecessors, vendor inputs and explicit dispatch still gate that work. Transaction rollback, concurrent deliveries, restart replay, notification deduplication and reviewer invalidation need repository/outbox/review integration checks at that stage; this suite does not claim those proofs.

## Approval still required

Obtain vendor-approved authentication and transport examples, accession/order matching rules, stable event/observation IDs, partial/final/correction ordering, corrected-target semantics, numeric/comparator/analyte/unit mapping, retry acknowledgement and quarantine retention/resolution policy. Confirm whether HL7 is required, including version/message/transport/ACK behaviour. No approved lab specification or authenticated reviewer authority was found in the supplied repository/audit material. See `HANDOFF.md` for the TL-02 response and existing evidence locations.

# QA: pooler authentication evidence and diagnostic proposal

12 October 2026. **Accepted as narrower failure attribution and a conditional diagnostic design, not an implementation or execution release.** Reviewed TL evidence `0777252d2bccc95070bc0ae24c522f016498281d`, CORE handoff `f1b8ccfefe8ceea5b4645236e6f3300c7ca5fabc` and executed credential path `e25c6b7bdcddeef9843366eb2bf678ed78717896`. Restricted pooler authentication rejection is now evidenced for the corrected continuation; its underlying cause and the original run's cause remain unproven.

## Reconciled immutable evidence

Independently hashed and parsed all four CSV exports, checked their row counts and joined event IDs, roles, states and timestamps across exports. All match the manifest. The saved SQL contains six read-only log SELECT projections, not application SQL execution. Filenames below are under `docs/technical-lead/sprint/evidence/core05-application-staging/`.

| Artifact | SHA-256 |
| --- | --- |
| `continuation-logs-metadata-20261011.csv` (14 rows) | `1005ffd5f7a81d2aa5724d163daedd3a34737908c10f231a725e2a3fd8cbdc11` |
| `continuation-logs-pooler-20261011.csv` (8 rows) | `da00334348f96aaa757817015ed5d75ad551fb0cc0f0c0c419a9f02612563908` |
| `continuation-logs-classification-20261011.csv` (3 rows) | `be7e51315c4f9553a050f41962fd8f6d3ffaf0b7074bed8bf51baaa7a80530ab` |
| `continuation-logs-correlation-20261011.csv` (3 rows) | `bc8703e9aa48899eeab48ffa6993595474e66347883731c7641a7669fd8a818d` |
| `continuation-logs-queries-20261011.sql` | `259ed0f9c7aeeee7d96d3c4028b21e54d38b0dc89b79d70b7c2b183d62f7022f` |
| `continuation-logs-manifest-20261011.json` | `fc98e6270f6966d4f59e6fb3e603a38eea415629374fd286e05746a994d62c3c` |

CORE's `POOLER-AUTH-REVIEW-HANDOFF.md` SHA-256 is `8e97c032815a65b0d2c104ded2367978ecf2e040ba8b8ec9aeecdf2bb4a6bf4c`; its commit changes only that handoff. The log projections export metadata and boolean message classifications, not raw messages, statements, parameters or credentials. Q1's zero rows and Q3's field inventory are described in the saved SQL/UI account, not independently supplied CSV results; neither establishes absence of errors.

## Attribution and limits

- Client events `2868e8f8-ac07-453f-b159-ed3a88914e3f` at **21:47:03.513676 UTC** and `6657bfdc-bdee-43a2-be72-ecf16cb87f65` at **21:47:04.014452 UTC**, both on 11 October, match runtime role and exact label `imulab-bind-538e1270-6073-46e6-80e9-cfd44a9598d7`. Both classify as password-authentication failure; states are `auth_scram_final_wait` and `connecting`. The second contains a `28P01` message token. These fall between the saved claim and outcome and support exact-run authentication rejection, not merely time correlation.
- Unlabeled DbHandler event `8b08571e-2136-43f0-b97b-acb3d9107663` is contextual only. Its `28P01` flag is also a message-token classification, not a recovered child SQLSTATE. Three events do not prove three helper attempts. Adjacent backend PID `1244682` is not a verified client tuple or termination authority. The later authenticator `3F000` event belongs to a different role and follows the recorded outcome; it is not attributed to this worker.
- Owner authentication-success events and the previously reconciled owner COMMIT acknowledgements support the successful owner path. The failed restricted role uses generated credentials; no evidence implicates mistyped owner or athlete passwords. Missing expired/EAUTHQUERY/invalid-secret/circuit-breaker tokens do not exclude those conditions. The logs neither recover the child stack nor prove which secret was checked, and do not establish a new containment observation.

## Generated-secret assessment

Static review finds no demonstrated generation, role-swap or delivery defect: each 32-byte random base64url secret stays paired with its independently salted PBKDF2/HMAC SCRAM verifier; the role-specific verifier is provisioned and COMMIT acknowledged before dispatch. FD3 carries the matching plaintext strings, not verifiers or the owner secret. Worker pool options receive the corresponding validated strings without URL escaping or another derivation; parent reference clearing follows awaited work/cleanup.

This is consistency evidence, not proof of historical delivery or provider comparison. The deterministic unit assertion compares the function with itself, not an independent known-answer vector. Accepted real disposable SCRAM success/wrong-password/cleanup-denial evidence uses injected in-process dispatch. Descriptor and synthetic subprocess checks do not close the real SCRAM-through-private-child-delivery gap. Reused those limits; ran no tests and recovered no historical secret.

[Official Supabase password-rotation guidance](https://supabase.com/docs/guides/troubleshooting/supavisor-error-password-authentication-failed-after-password-rotation), read during this review, supports stale shared-pooler SCRAM credentials as a hypothesis and a direct-connection control; reconnect rather than elapsed time alone can matter. It does not identify this project's historical cache state. No sleep-only fix, repeated rotation or broader privilege change is justified.

## Smallest defensible next step

**Conditional agreement with CORE's one-role, same-secret paired control; default to no optional reconnect.** It is narrower than rerunning bootstrap and can distinguish a secret that works directly from a pooler-path rejection, but cannot uniquely establish cache lag or reconstruct the historical cause.

1. First resolve credential-free direct connectivity. TL reports Connect UI endpoint `db.rmypuzdijophgopiyixy.supabase.co:5432`, database `postgres`, IPv6 by default. QA has no successful reachability receipt; the earlier command was not executed. UI visibility is not reachability. No helper commissioning, paid connectivity workaround, alternate target or weaker TLS follows from this review.
2. Any later helper needs a separate grant and QA review: fixed same-project targets, exact per-endpoint wire users/TLS/CA/hostname checks, one existing runtime role/one bounded lease/one secret rotation, operator disabled, original records untouched, and a reliable bounded owner-cleanup path. Real local SCRAM through the actual private child would address a distinct untested boundary only if separately commissioned. Runtime configuration must not be weakened to accommodate the probe.
3. If separately authorized for managed use: one direct attempt, then one fresh pooler attempt only after verified direct success, using the identical received secret in the same restricted child. Direct network/TLS failure is inconclusive; direct authentication failure leaves secret/provisioning/routing/state unresolved and stops work. Direct success plus pooler failure isolates a path difference, not uniquely a cache defect. Both succeeding does not explain the past. No bootstrap, Auth/API or application writes.
4. CORE's optional single reconnect after 20 seconds is a separately approved extension, not part of the minimum and not a vendor SLA. Keep the same secret/state, no retry loop or second rotation. Preserve 5-second acquisition/3-second query and 90-second work/30-second cleanup bounds; owner acquisition is capped at one provision plus one cleanup. Count denial probes too: at most four restricted attempts for the base pair, five with that explicit extension, fewer on early stop.
5. Always attempt bounded cleanup after touching the role: acknowledged NOLOGIN/password clearing/expiry, exact verified tuple handling and backend observation, then at most one fresh former-secret denial per attempted endpoint when observation permits. Unexpected success or network ambiguity fails containment and requires scoped reconciliation, not another probe or role-wide termination. Diagnostics/log labels/PIDs never supply cleanup authority.

Fresh approval must explicitly account for temporarily enabling a role whose historical pooler caches are unverified. New-secret denial cannot prove older cached secrets invalid; do not recover or reactivate them. Provider verifier logging and indefinite cache containment remain unverified. Both existing approvals stay consumed and both managed runs remain failed; CORE-05/QA-02 and phone acceptance remain gated.

**QA performed only saved-evidence/source review, local parsing/hashing and one public documentation read. No managed calls, tests, credentials, implementation, settings changes or new agents. Only this report changes; stop here pending TL's separately owned prerequisite assessment.**

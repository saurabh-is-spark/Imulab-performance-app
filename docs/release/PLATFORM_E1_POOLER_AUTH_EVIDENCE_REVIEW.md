# QA: pooler authentication evidence and diagnostic proposal

12 October 2026. **Accepted as narrower failure attribution, not managed acceptance.** Reviewed TL evidence `0777252d2bccc95070bc0ae24c522f016498281d`, CORE handoff `f1b8ccfefe8ceea5b4645236e6f3300c7ca5fabc` and executed credential path `e25c6b7bdcddeef9843366eb2bf678ed78717896`. Restricted pooler authentication rejection is now evidenced for the corrected continuation; its underlying cause and the original run's cause remain unproven. The paired-control proposal is assessed below but is superseded as the operational recommendation by TL's bounded direct-only package.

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

This is consistency evidence, not proof of historical delivery or provider comparison. The deterministic unit assertion compares the function with itself, not an independent known-answer vector. The previously accepted real disposable SCRAM evidence used injected in-process dispatch; descriptor and synthetic subprocess checks did not close the real SCRAM-through-private-child-delivery gap. The later direct candidate's distinct positive test is assessed separately in `PLATFORM_E1_DIRECT_CONNECTION_F2A97DB_REVIEW.md`; it does not recover the failed run's secret. QA ran no tests and recovered no historical secret.

[Official Supabase password-rotation guidance](https://supabase.com/docs/guides/troubleshooting/supavisor-error-password-authentication-failed-after-password-rotation), read during this review, supports stale shared-pooler SCRAM credentials as a hypothesis and a direct-connection control; reconnect rather than elapsed time alone can matter. It does not identify this project's historical cache state. No sleep-only fix, repeated rotation or broader privilege change is justified.

## Direct evidence and current route decision

Independently reconciled saved receipt bytes at grant `6c59c9f1a27531382263cb02c3a1bc905e138597` against TL's files. Both target `db.rmypuzdijophgopiyixy.supabase.co:5432`:

| Receipt | SHA-256 | Observation |
| --- | --- | --- |
| `direct-reachability-20261012.json` | `9d97e7d2220c13143561647c3e800353a9cb164178f7336585fcb9cad1bad22d` | 06:14:35.099268 UTC: IPv6 TCP connected; zero application bytes/authentication attempts |
| `direct-tls-20261012.json` | `b21e5a0b7052282c089a3efe68ed31aa0943cd875728bfaf5fde63ecf98866ac` | 06:15:32.196 UTC: authorized TLSv1.3, pinned CA; one 8-byte SSLRequest, zero startup packets/authentication attempts |

These are TL's observed local TCP/TLS results, not QA reruns, managed role authentication, SQL authorization or deployed-host IPv6 evidence. The earlier 11 October reachability command was not executed; do not count it as an attempt.

CORE's one-role same-secret direct/pooler comparison was sound as a conditional diagnostic design, not a unique cache-causality test. Its optional reconnect and extra denial probes add work solely to investigate pooler behavior. **It is not the smallest operational path now that direct reachability/TLS are evidenced:** use the separately granted fixed direct helper without adding pooler comparison, fallback, pauses or new reconnect machinery. This bypasses a dependency rather than proving its historical failure cause. The direct package's existing two-role bootstrap scope is a different objective, not a claim that it performs fewer authentication operations than a one-role probe.

Source inspection confirms the unchanged `bindSessionPool` accepts an exact managed source plus explicit connection user; no runtime/domain blocker to this route was found. The direct implementation, focused private-child SCRAM evidence and operator draft are assessed separately in `PLATFORM_E1_DIRECT_CONNECTION_F2A97DB_REVIEW.md`. Any managed release still requires exact new source/configuration pins, direct approval schema, fresh run/request, retained-state preflight, strict TLS/identity, bounded role activation/cleanup and direct former-secret denials. Legacy approvals cannot authorize it.

Fresh approval must retain the risk of temporarily enabling roles whose historical pooler caches are unverified. Direct denial cannot prove older cached secrets invalid; do not recover or reactivate them. Provider verifier logging and indefinite cache containment remain unverified. Both existing approvals stay consumed and both managed runs remain failed; CORE-05/QA-02 and phone acceptance remain gated.

**QA performed saved-evidence/source review, local parsing/hashing and one public documentation read. No managed calls, tests, credentials, implementation, settings changes or new agents. Only QA reports change. Evidence acceptance, local implementation acceptance and managed execution/acceptance remain separate.**

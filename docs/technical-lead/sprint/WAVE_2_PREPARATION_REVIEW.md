# Wave-2 preparation review

21 September 2026. TL accepted the following bounded submissions on `codex/sprint-integration`, culminating in clean integration **07d7da0037f8026e261578448d3bcc2038522228**. TL-02 remains **FROZEN 1.0.0 at 8b85aeac9c4516fd1c5d944c69f2667056fc67fb**. No normative contract, original ownership assignment or authoritative sprint document changed. Fixtures and domain types are not runtime acceptance.

| Owner / ticket | Reviewed source commits | Integration merge | Accepted scope and evidence |
|---|---|---|---|
| LAB / LAB-03 | 87bc1971a580f2c092cc344019cb8ac0458f167b | 917433228142e9bb33589f703acef96cb5519181 | Frozen fixture alignment; 41 backend checks pass; original 18 scenarios and 25 delivery expectations preserved |
| QA / QA-02 preparation | fabe264f424e8d0e95ef5a3217f9cc2e02311570; 4357296ca25e857135300a9d38d2a95978690a8b | f98a06b4c9aecd023f1cedce940c1c367dcc2ce8 | Unbound seven-operation scaffold, 117 unchanged specifications and 14 proof requirement groups; 33 checks pass; all 6 referenced logs and 55 classification records verified |
| COMMERCE / COM-02/03 preparation | 00223f42bb97a4e9530dd712bbe5ffa639498a84 | 58eaac366a17c235b636cd225a9d34f5c60ac7cc | 32 synthetic specifications, 13 integrity checks and 6 COM-01 regressions pass; full-cart, unknown-outcome and truthful pending intent boundaries preserved |
| EXPERIENCE / EXP-01 | 4a3d4416ea056ef86daaa7ee5f986f0969bd44e1 | 231fdf7bfb498d9cd01076bfdb3ce9b514314f4d | Final grant, group and immutable schedule interfaces/fixtures; 117 domain checks and strict TypeScript pass |
| WEAR / WEAR-02 preparation | b6bf5306c7aa372b985f74aed9beb0dfb7491a60; e4cea5e1c641a9e8e6112aa399ccd1d571c0119f | b6ba46567aad01d1eec8aa3066c9ece52752ecfd | 43 provider-neutral scenarios; 53 new checks plus 7 existing backend hold checks pass; 4 client hold checks also pass in integration |
| COACH / COACH-02 | f65f6ed9014dbb4908689a1b23f57b1394e85631; debdc1b53b7100e31596174cd3e6b41e2ddaabbd | 07d7da0037f8026e261578448d3bcc2038522228 | Final grant/relationship specifications; 60 shared plus 52 owned cases, 12 checks pass; original draft inputs explicitly superseded |

All candidate ownership gates and whitespace checks pass. Domain owners supplied all corrections. WEAR's handoff now correctly distinguishes a ten-minute synthetic lifetime from five minutes remaining. COACH's read-only send denial now has a separate successful plans.send control using the same actor and reviewed safe draft plan, with explicit send approval only in the positive. No shared implementation patch was required for these preparations.

LAB preserves old outcome snapshots, opaque vendor revision handling and the distinction between human identity and vendor ingress authentication. QA rejects every unbound operation and never issues tokens or calls SQL. COMMERCE keeps approved SiS/Nike/clinical/processor collections empty and introduces no payment authority. EXPERIENCE maps exact grant selectors, explicit approvals, COMMERCE reservation groups and retained schedule snapshots without approving content or session terms. WEAR preserves synthetic provenance, separate source/internal revisions and both revocation/admission orderings. COACH retains independent scopes, expiry, stop-sharing, observation selectors and athlete self-response semantics. All future route/credential mappings still require real accepted CORE/TL integration.

## Verification

- Final clean integration 07d7da0: 290/290 domain/shared checks, no failures/skips/todos. The count includes the 12 COACH frozen checks; legacy draft integrity is separately retained as historical specification evidence.
- QA at f98a06b: 33/33 contract/scaffold checks. Security remains 13/58 pass and 45 fail; 300 matrix cases remain blocked. All 55 classification records, including status/effects/disposition, match accepted evidence exactly: A45 OPEN, B0 among this original set, C10 RESOLVED_FIXTURE. No waiver.
- Client at b6ba465: full typecheck, changed-type lint and full lint pass; 17 source warnings and 1 generated Expo warning remain. EXPERIENCE focused strict typecheck passes. Backend checks and synthetic COACH UI checks pass.
- Relevant QA/runtime and client paths were compared at final 07d7da0 and are unchanged from their tested commits. Backend executable runtime sources are unchanged from 3023de2; client changes are two domain type-only files plus documentation. No hosted/provider/database/native-device proof is claimed.
- All 7 frozen artifact hashes, 7 authoritative baseline hashes and 186 original ownership assignments remain intact. Owner counts overlap the combined suite and must not be added to it.

Commands, exact commits, raw logs and SHA-256 records: `evidence/wave2-preparation/summary.json`. The retained full-lint summary records source/generated warnings separately; it does not imply their removal.

## Remaining dispatch gates

CORE-04 is active and awaiting a committed implementation, actual disposable PostgreSQL evidence and TL migration/shared-file review. The two exact migration paths are registered in MIGRATION_REGISTER.md; their SQL is not yet accepted. CORE-05 follows accepted CORE-04; CORE-06 follows accepted CORE-05; TL CORE-07 follows CORE-05/02, with policy acceptance required for protected integration. FE-02 remains explicitly held until accepted CORE-07. Native rendering remains a release check.

COACH-02 and EXP-01 design prerequisites are satisfied, but COACH-03 and EXP-02+ still need accepted CORE-04/06 and their applicable external inputs. LAB clinical/vendor gates, Garmin approval, SiS/Nike/processor records, Maya/content rights and real expert/session terms remain unavailable. COM-02/03 and WEAR-02 runtime tickets are not complete. QA-02 has not passed. No additional runtime work is released by this review.

TL-01 inventory/design is accepted; actual accounts/access and operations readiness remain unverified. TL-03 continues under TL-03_VENDOR_REGISTER.md. No new personal decision is required to continue the current local CORE-04 work. Named business/clinical/operations owners, secure external access, paid-resource and deployment approvals remain necessary before those later actions.

Symphony remains disabled preparation. CORE-03 remains nominated, not dispatched, for the later bounded canary after scoped GitHub access and verified runner/isolation gates. Main remains a6f4acf9d9e49ba9ba23afc608fbeafdf6f252fe; no production deployment or live vendor action occurred.

## Acceptance notice delivery

The original frozen-contract/downstream notice was already delivered to all eight specialists and Symphony, and its heartbeat remains PAUSED as instructed. The later LAB acceptance notice and CORE integration/proof update were delivered.

Automatic approval review initially returned a usage-limit failure for QA, COMMERCE, EXPERIENCE and WEAR acceptance notices; those attempts did not execute. It was not an unsafe-action determination. Later the same tool successfully delivered CORE's review findings; all four acceptance retries and COACH's first acceptance notice then succeeded. **All six preparation acceptance notices are delivered.** The historical failures and later resolution are retained in the evidence summary and agent-roster.json; no approval bypass, alternate messaging channel or recurring automation was used.

Subsequent critical-path review: CORE candidate 02c1856 is NEEDS FIX, not integrated. Its 22 real-PostgreSQL test results pass, but three additional probes exposed schema/contract blockers. CORE_04_REVIEW.md records exact reproductions and the scoped corrective dispatch. This does not alter the preparation acceptances above or release CORE-05.

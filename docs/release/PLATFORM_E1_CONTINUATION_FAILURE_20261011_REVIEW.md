# QA: failed managed continuation and containment

11 October 2026. **Receipts reconcile; the continuation remains FAILED/CLEANUP_REQUIRED.** Reviewed immutable integration `5e208d3f8d99b31e5f006a9c9e93af33cf0452ea`, its continuation result narrative and all saved `continuation-*` receipts. Accept only the later timestamped containment observation, not successful binding, full cleanup verification, CORE-05/QA-02 or phone acceptance. Neither this review nor the observation authorizes another attempt.

## Exact evidence linkage

Run `538e1270-6073-46e6-80e9-cfd44a9598d7` uses execution source `e25c6b7bdcddeef9843366eb2bf678ed78717896`. Approval v2, issuance, manifest, claim and result agree on their applicable run/source/approval fields; the outcome binds the exact result bytes and exit 2. The saved claim says `CONSUMED_NO_AUTOMATIC_RETRY`. These are committed receipt copies; QA did not access the private ledger or temporary executable files.

Independently calculated SHA-256 values below. Filenames are `continuation-<suffix>-20261011.<extension>` under `docs/technical-lead/sprint/evidence/core05-application-staging/`.

| Suffix / extension | SHA-256 |
| --- | --- |
| approval / json | `1b8837199a3daa57d7cb0ef8f9421fc9c02fc91797e957aa84992279343ee888` |
| claim / json | `78f46e9601cb201fa126b8fef5545c0c8b02e2c56d84f99610136fda33d92913` |
| issued / json | `272b10ab9d7bb3cffdcf0790d2cca030af6d8e84797c93703d1cd178a9cb3a1e` |
| launch / sh | `0bf3f2ac156b4af204517c4e28db9161d48e759cf9b25392d40e4b782f1b55a2` |
| manifest / json | `791e468bf0ab56e330741b64ac5b64eb50c91d1b7ef38d1a66cadb26660a4c03` |
| manifest-startup-refusal / json | `8baefe4278671e97485f1f240c2fbe1d8646536006ad07cbed0c5700cca5fee7` |
| outcome / json | `a8eec965df43a2b55200d7b884c97495a991dfdda175da0759d3e3ecc6119d53` |
| result / json | `b7ef576335dfdda92b7376dba0d45626e05ac46e90aa77f931e41b2ed3ef91ae` |
| reconcile / csv | `5cded0f4c4c8c492d1d8ec130fc4e6eedf866cc52b252f7a5a83ac4835f57843` |
| reconcile / json | `58aa16b3a4eea15039a0d4555ce740c8e4f0e4d64a033da7a0a387b10d8a6950` |
| reconcile / sql | `9c97dd6c9eb33d20a9cf63be8c16a9f310aa4a0ba812746690ad180ddeb3e09d` |

Independently reproduced source fingerprint `f58e99306cb86e4e0d56c60968a118f3be3734206c558a349aa4cbe24b9ad6b9` from 124 immutable Git files using the reviewed directory/lockfile hashing convention. The hashed code and lockfile are unchanged from correction `b1111f6`, reviewed in QA `18ae406`. Saved dependency pin `210f7528bbe05100a572f0816a3b4a2cd6be7c625daf79cd6dd8a1913b443ac5` and Node v24.13.0 pin `aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287` agree across receipts; this is not a new verification of execution-time installed bytes. The preserved launcher hash and its Node/approval/result references agree with issuance.

Recomputed configuration hash `0951845473ca1636591a36473b2ce18a3dc6f85057c0a0059a2247e799744615` and mapping hash `aa86c47cb215ee4abe678c94f5026e59814739368373786ddba44ca7e6e00a86`. Configuration exactly matches the original approval, including the pinned CA bytes; applicable manifest configuration and continuation fields agree. Original approval provenance/time and previous approval/follow-up hashes are retained. New request `7373e02f-9943-49d7-9a11-de57a4cd3bc3` and run are distinct from each other, the original run/request and retained approval ID. This specific approval satisfies QA's request-freshness caveat without changing the validator.

UTC chronology agrees: issued **21:46:26.027**, claimed **21:46:43.647**, outcome **21:47:04.710**, expiry **22:01:26.027**, all on 11 October. Claim/outcome fall within the 15-minute window. The separate earlier local manifest refusal remains historical startup evidence, not an additional managed attempt or this run's primary error.

## Failed work and acknowledged cleanup

The result records primary `RESTRICTED_PROOF/PROOF_FAILED` and independent cleanup `CLEANUP_OBSERVATION/CLEANUP_REQUIRED`. Provisioning was attempted and its COMMIT acknowledged, not unknown; restricted proof was dispatched. The reviewed control flow therefore places the successful exact-state preflight before that COMMIT. No completed proof, binding readback or verified backend tuple was returned: `proof:null`, `rows:null`, `runOwnedBackends:[]`.

Cleanup COMMIT was acknowledged, including role disabling/password clearing. Its later observation found **one** restricted-role backend; there were **zero** exact-target termination checks and **zero** credential denials. The acknowledged credential changes are preserved despite the failed cleanup status. The receipt provides no physical tuple linking that backend to this run or authorizing its termination. The generic primary code does not establish the failing child operation or a provider incompatibility; CORE's separate bounded read-only diagnosis owns that question.

## Narrow read-only containment

Independently decoded the original CSV and compared its embedded JSON exactly with the saved parsed JSON. The SQL is an explicit read-only transaction with local timeout/environment setup and final ROLLBACK. At **2026-10-11T21:49:29.044445+00:00**, database/observer `postgres`, it reports both restricted roles NOLOGIN and validity `-infinity`, with the selected inherit/superuser/bypass/create-role flags false. There are no related backends within the query's current-database role/run-label scope and no matching advisory guard locks.

Scoped user/retained-approval counts are each 1; principal, mapping, identity-audit and application-session counts are each 0. This shows the intended binding absent at that observation, not a fresh field-by-field approval/user/history verification. The query does not measure the identity fence or password catalog. Password clearing remains the helper's COMMIT acknowledgement, not an independent catalog observation.

TL reports no recovery write or manual termination; the saved recovery SQL is read-only. The backend's disappearance mechanism is not established. The later empty inventory supersedes the earlier remaining-backend count only at its observation time. It does not supply the unperformed two credential-denial checks, prove indefinite cache containment or turn either this continuation or original run `da5ba51b-315b-48d6-8832-681c31b60c2a` into a success. Provider logging remains unverified and `core05Accepted:false` is preserved.

**QA performed only local immutable-receipt parsing, hashing and source reconciliation. No tests, helper/manifest execution, managed/provider calls, private input, private-ledger access, recovery writes or new agents. Only this QA report changes.** Both approvals remain consumed; original evidence and failure dispositions remain intact.

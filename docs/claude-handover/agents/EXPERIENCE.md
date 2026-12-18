# EXPERIENCE handoff

## Owner response

EXPERIENCE handoff for the private evaluation repository. This uses existing records only; no new audit or execution was performed. Latest TL-reported integration: `660278a99d0515951fa9d03fa0fa1422e9299753`.

- **Owned scope/files:** EXP-01 mental-performance and expert-booking specifications, types and synthetic fixtures. Owned type files are [mentalPerformanceTypes.ts](imulab-client/lib/mentalPerformanceTypes.ts) and [expertSessionTypes.ts](imulab-client/lib/expertSessionTypes.ts). Owned specifications reside under [mental](imulab-backend/src/mental) and [experts](imulab-backend/src/experts); fixture/check files reside under [mental tests](imulab-backend/test/mental) and [expert tests](imulab-backend/test/experts). Shared routers, providers, contracts, configuration and migration registration remain TL-owned.

- **Accepted work and evidence:** Initial package `453c042` covers six MentalFitness entities and eight expert/session entities, generic Maya identity, versioned content, permissions, DST, approval, capacity, cancellation and waitlists. Correction `26c3c07` distinguishes pending, definitively failed and unknown payments, adds symmetric buffer checks and retains uncertain seat capacity; accepted and merged at `0902da1`, with 70 passing checks. Draft.2 acknowledgement is `e2c1be7`. Final frozen-interface alignment is **`4a3d4416ea056ef86daaa7ee5f986f0969bd44e1`**, accepted within specification scope, merged at `231fdf7` and recorded in `41e67d7`. It adds exact grant/approval mappings, ReservationGroup references and legs, immutable schedule/terms pins, and explicit migration ambiguity handling. Local evidence: **117 passing domain checks**, strict focused TypeScript, changed-type lint and ownership checks. TL additionally reported full client typecheck passing.

- **Evidence limits / preparation only:** All EXPERIENCE evidence is local and synthetic. There is **no managed-provider or physical-phone evidence from this workstream**. Test assertions are not authentication, authorization or transactional implementations. Migration tables are fixtures, not registered SQL migrations. Content rights, availability, commercial policies and event receipts remain synthetic; approved-live collections are empty. No outstanding unaccepted EXPERIENCE implementation is recorded, and no EXP-02+ runtime was built.

- **Current dependencies:** TL-02 is frozen and Supabase is selected. EXP-02+ still requires its explicit dispatch, accepted CORE-04/06 prerequisites and applicable content, expert-availability and commerce dependencies. Latest TL context says managed app-session remains unaccepted, the latest one-run proposal is **HELD for specific permission**, and FE-02 remains held until CORE-07. Earlier permissions must not be reused as fresh operational grants.

- **Next smallest authorised task:** This handoff only. Await a new scoped TL dispatch before further implementation; specification acceptance does not release EXP-02+.

Previously used focused checks, from the repository root:

```sh
node --test imulab-backend/test/mental/*.test.mjs imulab-backend/test/experts/*.test.mjs
node docs/technical-lead/sprint/check-ownership.mjs --owner EXPERIENCE --base ce3fffd --head HEAD --committed-only
git diff ce3fffd HEAD --check
```

Focused TypeScript used `--noEmit --strict --target es2022 --module esnext --moduleResolution bundler --allowImportingTsExtensions --skipLibCheck` against the two owned type files and four legacy/frozen fixture files. Detailed evidence and commands are retained in [FROZEN-1.0.0.md](imulab-backend/src/experts/FROZEN-1.0.0.md).

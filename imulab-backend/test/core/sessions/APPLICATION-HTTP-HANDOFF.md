# CORE-05 own-session application API candidate

12 October 2026. Grant e77f3a0075af592f037470b9aa7b7af706b64242, integration
baseline f1ecfe5, merged normally at 883604669245e697f59ebf730f568158491da332.
Existing CORE history is preserved. QA review and TL integration are pending.

## Delivery and ownership

- Real Node HTTP composition in src/application.mjs, narrow auth/applicationSession
  and handlers/sessionHandlers modules. Actual accepted provider, lifecycle, SQL
  clock, runtime and durable store are used; no mock identity in application code.
- POST/GET /auth/session and POST /auth/logout only, plus safe health/CORS. Every
  other application/service/domain route is concealed 404, with no legacy import.
- Fieldwise frozen safe DTO, fresh own-user policy, per-request server-only receipt
  keys, no provider credentials or stored-row spreads. See APPLICATION-HTTP-CONTRACT.md
  for exact method/body/status/expiry and error behavior before central wiring.
- The sole authority change supplies its already-verified frozen actor as work's
  second argument and clears it on every transaction attempt. Existing one-argument
  callbacks remain compatible. Policy, final pre-COMMIT checks, pre-renewal deadline,
  SQL/online verification, receipt privacy and lifecycle semantics are unchanged.
- HTTP parse errors additionally receive no-store. Session deadline cancellation
  lets the accepted runtime report precise uncertainty, then bounds a still-pending
  dependency's HTTP response with safe nonretryable 503 after a 25ms grace. Late
  success cannot emit a protected body, and admission stays held until work settles.
- No router.mjs edit: application-router.patch provides separate trusted factory
  exports for TL, not a legacy fallthrough or startup switch. git apply --check
  passes. server.mjs, env.mjs, dependency files, migrations and grants are unchanged.
  Production startup still fails closed; no listener starts by importing the factory.

No frozen semantic change, new resource, agent, dependency, managed call, private
credential request or deployment occurred. Accepted direct run5ab11197 and provider
evidence are reused, never replayed. This is local HTTP acceptance evidence only.

## Focused execution, including failures

Node v24.13.0; pinned disposable PostgreSQL17.6 and existing pg/jose. Only the new
application-http.test.mjs ran. **All 14 distinct leaf groups have passing evidence**;
this is not a claim that one final full-suite run passed. Passed groups were reused
when correcting fixture-only failures, as requested. No accepted component suite
was repeated.

1. Initial run: 0/15 results passed, 1578.738208ms. Every leaf stopped in setup:
   the synthetic own-user update omitted the existing required revision increment.
2. Next run: 0/15 passed, 1224.78ms. Setup then correctly hit the existing stored
   credential-key constraint. Removed prohibited synthetic password/token fields;
   email/private-note and falsely asserted role/capabilities remain as projection
   sentinels. No schema or safeguard was weakened.
3. Next run: 11 leaves passed; 3 fixture groups plus their parent failed,
   3689.451625ms. Duplicate-header fixture lacked required HTTP Host, while the
   historical session fixture violated initial-activity rules. All application
   code already had its final tested bytes in this run.
4. Filtered correction: strict bearer/body group passed; 2 expiry groups and parent
   failed, 1080.370708ms. Advancing historical activity in one jump correctly hit
   the existing <30-minute update guard.
5. Final filtered correction: both expiry groups plus parent passed (3/3),
   1095.03025ms. Synthetic historical activity is now seeded by valid 20-minute
   updates, with all registered triggers/RLS/schema intact. No test clock replacement
   or trigger disabling. No further code change or broad rerun was needed.

Base command, from repository root:

```sh
ulimit -S -c 0 && ulimit -H -c 0 &&
TMPDIR=/private/tmp \
CORE04_TOOL_ROOT=/private/tmp/imulab-boundary-tools-20261010 \
CORE04_POSTGRES_BIN=/private/tmp/imulab-boundary-tools-20261010/node_modules/@embedded-postgres/darwin-arm64/native/bin \
node --test imulab-backend/test/core/sessions/application-http.test.mjs
```

Run4 adds this option after --test:
`--test-skip-pattern='activation,|A/B isolation|deny-all|forged,|provider uncertainty|database uncertainty|logout commits|client cancellation|slow body|trusted composition|HTTP deadline'`.
Run5 adds `strict bearer|` to that alternation. Node reports only selected groups,
not a count of excluded groups; all actual runs report zero cancelled/skipped.

The 14 groups cover actual HTTP activation/read, database/application reconstruction,
same-session refresh, A/B isolation, SQL-derived role/capabilities, input injection,
conditional-cache/idempotency headers, strict credential sources/body bounds,
unsupported routes/CORS/admission, forged/expired/unbound/substituted/revoked tokens,
both limiting pre-renewal deadlines and tombstones, provider/storage uncertainty,
late final provider denial, uncertain post-COMMIT receipt, local logout before failed
provider cleanup, cancellation before activation and after provisional activity,
slow/malformed HTTP, source/config/production guards, and the bounded late-dependency
HTTP response. The last uses a deliberately late route dependency; all lifecycle/
identity groups use the actual runtime, provider adapter, ES256 verification and SQL.

Every completed run removed its disposable PostgreSQL directory and HTTP sockets
and observed zero external network attempts. Successful leaf teardown checks found
zero active SQL transactions. Secrets are absent from HTTP projections and recorded
application SQL; token-bearing raw synthetic failures become allowlisted errors.
The local network guard allows only private disposable SQL/HTTP Unix sockets;
fetch/TLS/HTTPS/UDP/external connects are blocked. This proves no managed TLS/Auth,
browser/mobile behavior, TCP deployment reachability or physical-phone acceptance.

## Exact candidate hashes

Paths relative to imulab-backend. Tests/fixture-only corrections after run3 affect
only the formerly failing groups; unchanged passing groups retain their evidence.
Handoff and proposal documents are pinned by the candidate commit itself.

| File | SHA-256 |
| --- | --- |
| src/application.mjs | f3ce143498e2e7b980bee34cf3d605f3d4ad4fc58e612b5bdf4f1780ab86f69b |
| src/auth/applicationSession.mjs | 3df60e3f3624287e132011fbeae2a5f78590db7891e346598435fcc1fd89e4c7 |
| src/auth/sessionAuthority.mjs | 44b9136e1a2736a9ad4a8f96f5e1ba0ba30682cef17b33a4c19eae5f5b88e1d8 |
| src/handlers/sessionHandlers.mjs | 097bb31e07686ac80dbd3654a820795336703c1480f22448ab853631e0fba8d6 |
| src/http.mjs | 84343b3e9febdef43cf5c6ef034c31d1bf64ec2cff2170c1d935761c064fc404 |
| test/core/sessions/store-fixture.mjs | 17c05d04b659b7a3c00a8a75e4064b58117dd007f4722649d5b42bdadc9c8386 |
| test/core/sessions/http-local-only.mjs | f2253877d346f6c0055a5f02713693bb9e01603a43c1dfe651fd78cc128774e8 |
| test/core/sessions/application-http-fixture.mjs | 2cf8bcab7c127e29c7e17f703957c6f66777391a02705c01a39962f241532f42 |
| test/core/sessions/application-http.test.mjs | 527fe7b7927a98cecb3ea6b02d8ef1da38ff1a80ae55c3937a7fb96143d99e27 |
| test/core/sessions/application-router.patch | d113b8f944958b3fe801197d05d582629469254e2afa3ff50d04e73b41bc4dfd |
| test/core/sessions/APPLICATION-HTTP-CONTRACT.md | 741994ba3c88d95074ca99158b8e5744f3123efef9fc54d467f1fc9bfffe5962 |

## Next owner actions

QA independently reviews these exact bytes and reuses this distinct evidence.
TL applies/reviews the separate router export patch and accepts the integrated
boundary. APPLICATION-MANAGED-PROPOSAL.md describes one smallest actual session
operation, with separate packaging, independent review and explicit managed
approval required. No executable one-use bundle, issuance window or private entry
is prepared by this candidate. CORE-05 as a whole, profile and phone gates stay open.

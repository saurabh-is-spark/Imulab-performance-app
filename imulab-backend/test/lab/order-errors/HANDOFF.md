# CORE-03 LAB order exception redaction — review candidate

30 September 2026. Implements only the bounded release in
`docs/technical-lead/sprint/CORE_03_LAB_ERROR_RELEASE.md`.

## Branch and scope

- Candidate branch: `codex/sprint-lab-error-redaction` in worktree7218.
- Exact starting integration commit: `dfc374ce2a405eaaeef3c1cac916c15a7bc1a462`.
- Preserved branch: `codex/sprint-bloods` at
  `87bc1971a580f2c092cc344019cb8ac0458f167b`.
- Production edits: only `src/handlers/labOrderHandlers.mjs` and the exported
  `LabOrderConflictError` marker/existing duplicate throw in `src/lab/upsert.mjs`.
- Tests and this handoff live only in `test/lab/order-errors/`.

The provider catch has no exception binding and retains `skipped:false` and
`status:0`, with only `body:{error:"Lab order submission failed."}`. It neither
inspects the thrown value nor adds logging. The real existing order/sample
duplicate check now throws the typed marker with its original fixed internal
message. Only that marker produces the fixed409/`IDEMPOTENCY_CONFLICT` envelope:
`"Lab order already exists."`, a server-generated request ID, `retryable:false`,
and no details. Every other caught value is passed to the existing
`sendRequestError` helper rather than classified from its message or properties.

## Runtime evidence

The 15 focused tests start the actual `src/server.mjs`, router, handler, shared
HTTP boundary, adapter payload builder, and JSON store on an ephemeral loopback
port. Each child has an isolated temporary working directory/store and an
explicit synthetic-only environment, without inherited vendor credentials or
dotenv files. The demo seed data and additional test records are synthetic.

Only provider `postOrder` work is substituted for normal/provider/duplicate
cases. Persistence-failure cases additionally intercept only the handler's
`createCanonicalOrder` import: other exports are re-exported from the real
upsert module. No handler/router/HTTP implementation is replaced. These injected
failures occur at that boundary, not during a partially completed disk write.

Child fetch/WebSocket, HTTP/HTTPS clients, TCP connect (including socket connect),
TLS connect and UDP creation are blocked; external SDK resolution is rejected.
The parent sends HTTP only to `127.0.0.1`. No real vendor order is sent.

Coverage includes:

- Positive synthetic provider control with unchanged201 panel fields and stored
  accepted provider fields.
- Provider Error, string, object, nested cause and opaque Error/getter failures;
  fixed stored `httpStatus:0` and fixed `labResponse`, unchanged prototype local201.
- Both real duplicate branches independently (existing order only and sample
  only), proven typed marker, unchanged duplicate-check store bytes, and safe409.
- Unknown persistence Error/string/object/cause/opaque failures, an ordinary
  Error with the exact old duplicate message, and a forged name/code object;
  all yield safe500/`INTERNAL_ERROR`, never409.
- Exact error envelope keys/messages, `retryable:false`, matching generated
  `X-Request-ID`, no echo of supplied correlation, and healthy requests afterward.
- No secret/health sentinel in response bodies, reloaded persisted stores or
  child ordinary stdout/stderr. Message/stack/cause/serialization getter counts
  and attempted external transport counts stay zero.
- Every pre-existing synthetic record, including unrelated patients, orders,
  samples, markers, raw payloads, users, consents and mappings remains intact.

## Commands and results

Node `v24.13.0`. From `imulab-backend`:

```sh
node --test test/lab/order-errors/order-errors.test.mjs
node --test test/lab/*.test.mjs
npm run check
node --check src/handlers/labOrderHandlers.mjs
node --check test/lab/order-errors/failures.mjs
node --check test/lab/order-errors/server-probe.mjs
node --check test/lab/order-errors/order-errors.test.mjs
```

- Pre-fix actual-server reproducer: 1 positive control passed; 14 error cases
  failed against the released starting code.
- Post-fix focused HTTP suite: 15/15 passed.
- Existing LAB regressions: 41/41 passed, including configured-auth and
  nonnumeric persistence/reload runtime paths. Frozen fixture normalization is
  specification evidence only, not LAB-04/05 runtime acceptance.
- Backend check: syntax/adapter-canonical checks passed; existing root CORE
  tests passed16/16. No unrelated broad suites were run.
- Additional changed/new JavaScript syntax checks passed.
- Initial sandboxed HTTP attempt could not reach server readiness; loopback
  tests then ran successfully with approved local-listener permissions. That
  initial attempt is not counted as application regression evidence.

From the repository root:

```sh
git diff --check
node docs/technical-lead/sprint/check-ownership.mjs --owner LAB --base dfc374ce2a405eaaeef3c1cac916c15a7bc1a462
```

Whitespace and LAB ownership checks passed. TL must independently verify and
accept the exact candidate commit before integration.

## Explicit limitations and holds

This is exception redaction/classification only, not remote-order success.
The prototype still calls the provider before checking/persisting the local
order and returns local201 after a provider throw. Duplicate and injected
persistence-failure paths still append the existing outbound raw payload before
failing; tests record that unchanged behaviour, not atomicity or rollback.
Returned provider response retention, trusted patient matching, approved ingress,
idempotency/lifecycle redesign, retries and credential configuration are outside
this correction. No shared router/http/provider/configuration, frozen contract,
existing LAB-03 fixture or storage schema was edited. No new transaction or
durability guarantee is claimed. LAB-04/05, CORE-05 and downstream holds remain;
no main merge, deployment, paid service or vendor action is authorized by this
candidate.

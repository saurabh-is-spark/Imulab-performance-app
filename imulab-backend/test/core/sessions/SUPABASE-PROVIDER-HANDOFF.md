# Supported Supabase provider adapter candidate

10 October 2026. Inactive implementation under TL grant `17e5b0b`, locally
cherry-picked as `8312e85`. The grant document was absent on CORE's branch; its
modify/delete conflict was resolved by retaining TL's exact document. Package,
lock and grant files match `17e5b0b` byte-for-byte. No additional dependency edit.
Lifecycle `bc4b352` is unchanged; QA acceptance `6bfca69` is reused.

## Compatibility correction after TL review

TL identified that initial candidate `ac99f2d` read only modern `code`, unlike the
retained probe's `credentialErrorCode`. The correction copies those exact
normalization semantics into the provider adapter: an own `error_code` takes
precedence, its value must be a retained credential code, and an accompanying
`code` must equal either the numeric HTTP status or the same credential reason.
Conflicts, unknown legacy reasons, mismatched statuses and numeric strings remain
uncertainty503. Both current-user checking and local sign-out use the normalized
reason; legacy `session_not_found` is invalid authority and successful already-
absent cleanup, respectively. There is no fallback to a conflicting modern field.
Only this normalization, its focused tests and this handoff changed after review.

## JWKS correction after QA review

QA `1625971` independently reproduced malformed provider metadata `ext: "true"`
becoming credential401 in `f709b4f`. The correction adds one pre-cache condition:
optional JWK `ext` must be boolean. The pinned resolver's other selection metadata
(`kty`, `crv`, `alg`, `kid`, `use`, `key_ops`) was already validated. No blanket
error remapping is introduced: valid-signature controls with `ext: true/false`
pass; malformed ext values remain503 before caching; bad signatures and unknown
kids still produce401. Additional focused malformed-key cases cover duplicate
key operations, null use and an unusable EC point, all uncertainty503.

QA's exact hash-pinned regression was read but neither edited nor executed against
a different source hash, per TL's follow-up. Its malformed-ext case is reproduced
in the affected provider test. QA will repin and run the independent regression;
acceptance remains held until QA closes this finding. The original independently
red reproduction remains evidence, not a passing result for the old candidate.

## Scoped delta

- `imulab-backend/src/auth/supabaseProvider.mjs`
- `imulab-backend/test/core/sessions/supabaseProvider.test.mjs`
- `imulab-backend/test/core/sessions/SUPABASE-PROVIDER-HANDOFF.md`

`createSupabaseProvider(configuration)` returns `{ verify, provider: { check,
signOut } }` for the existing authority/lifecycle factories. Nothing is wired to
routes or startup. Configuration requires `projectRef`, its exact HTTPS Supabase
`issuer`, the exact corresponding `jwksUrl`, a modern `sb_publishable_` key, and
explicit budgets: `requestMs`, `responseBytes`, `headerBytes`, `jwksCacheMs`,
`jwksCooldownMs`, `jwksMaxKeys`. There are no production defaults. Response/header/
key-count ceilings are enforced as well as the supplied bounds.

## Binding behavior

- JWT verification uses centrally pinned `jose` 6.2.12, not test crypto. ES256,
  configured keys/issuer, exact authenticated audience, UUID subject/session,
  human role/assurance, non-anonymous status, bounded integer timestamps and the
  signed original anchor are required. Zero exp/nbf leeway, the existing inclusive
  30-second future-iat allowance and no future-anchor tolerance are retained.
  Only minimal required verified claims are returned, not arbitrary JWT metadata.
- Only configured JWKS GET, current-user GET and local sign-out POST are reachable.
  Native HTTPS pins hostname/SNI, path, port443 and certificate verification with
  bundled roots; no agent reuse, redirects, token-selected key URLs, login, refresh,
  admin calls, request bodies or database access. Tokens go only in the exact
  request's bearer header; JWKS receives no bearer credential.
- Each current-user check performs its own request with `no-store`; there is no
  cached user/session authority or in-flight user-request sharing. It returns only
  actual provider subject/status. The accepted authority component compares that
  subject with independently verified claims; no response session ID is invented.
- Public-key caching alone has configured monotonic TTL/cooldown and bounded key
  count. Concurrent cold lookups share one key fetch; an unknown kid can cause at
  most one eligible refresh per verification. A fresh cache during cooldown yields
  known no-matching-key401; expired cache/outage never falls back to stale keys.
  Aborted/late key responses cannot populate the cache or regain authority.
- Normalized modern/legacy credential codes are invalid only with status400/401/403/422. Unknown
  errors, rate limits, server errors, malformed data and dependency failures are
  safe503; private error bodies/messages never escape. Anonymous users deny.
  Nonempty `banned_until` metadata alone is uncertainty503: this check interface
  has no trusted SQL-clock argument, so it must not turn a potentially historical
  ban timestamp into an irreversible local revocation. Explicit `user_banned`
  credential errors still return invalid status.
- Local cleanup uses only the supplied token and has no automatic retry. A204 or
  retained known `session_not_found` response is successful cleanup; other known
  credential errors are401 and uncertainty503. The accepted lifecycle remains
  responsible for local revoke/fence/audit before calling it outside SQL.
- The per-call total bound covers transport, body consumption and verification.
  Abort signals, monotonic liveness checks, bounded headers/bodies, reader
  cancellation and native socket destruction reject late or oversized responses.

## Focused execution and integrity

Only the affected provider test file ran. Latest JWKS correction result: **41
passing results (40 leaves plus parent)**, zero failures/skips/cancellations,
**319.983958 ms**:

```sh
node --test imulab-backend/test/core/sessions/supabaseProvider.test.mjs
```

The initial32-result run and pre-review37-result expansion (314.74125 ms) passed.
That expansion added native JSON buffering and redirect/compression/size/timeout
teardown checks and tightened ban metadata classification. The review correction
adds legacy reasons across all retained statuses, legacy cleanup and conflicting/
unknown field cases for both operations. There were no failing intermediate
provider runs; the original tests did not cover the compatibility gap TL found.
The compatibility correction passed40 results in325.802416 ms. QA subsequently
found the distinct malformed-ext gap; this candidate's41-result run covers it.
No lifecycle or managed suite was rerun for either correction.

Coverage includes real synthetic jose signatures and JWT negatives, exact temporal
edges, fixed endpoint/key configuration, key rotation/cache expiry/concurrency,
same-token uncached status changes and separate subjects, safe error mapping,
response bounds, cancellation/late-key denial and single-attempt local sign-out.
Default native HTTPS is exercised with local request/response event doubles;
certificate settings are asserted, not proven by a managed TLS connection.
The existing network guard asserts zero external attempts. No disposable database,
managed provider call, secret input, resources or agents were used. No earlier
clock/lifecycle/managed evidence was rerun. Test output remains in chat tool results.

The exact installed `jose` directory was copied from TL's backend without install
or lifecycle scripts; recursive comparison with TL's copy returned no differences.
The adapter and test hashes at the final passing run are:

| Path under `imulab-backend/` | SHA-256 |
| --- | --- |
| `src/auth/supabaseProvider.mjs` | `e64658d5805a811309725257acfbd5c2c88ee37e914960b56f1818ca4199d698` |
| `test/core/sessions/supabaseProvider.test.mjs` | `77a9f6b3f75b296fd24f5ee82b758a3de46263d77024f23b285d2ad6797a48df` |

## Remaining gates

No unresolved focused test failure. Independent QA and explicit runtime adoption
remain required. Actual project/publishable-key/source-hook binding and reviewed
budgets, production schema/least privileges/bootstrap, application policy and
DTO/error/route composition remain separate gates. Managed run7/8/13 facts are
reused without claiming this adapter itself made managed calls or fixing run13's
historical timing failure. No routes, startup, lifecycle/shared authority, schemas,
frozen contracts or managed configuration changed in this candidate.

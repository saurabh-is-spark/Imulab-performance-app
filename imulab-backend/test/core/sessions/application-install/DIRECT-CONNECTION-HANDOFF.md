# Direct staging helper — local package for QA

12 October 2026. Implements `CORE05_DIRECT_CONNECTION_PACKAGE.md` only. Normal
merge `b6d8329` preserves integration `6c59c9f` and CORE history, including the
previous CORE-owned pooler-review handoff. No shared/runtime/domain/dependency,
migration, role-grant, client, route or provider setting changed.

## Target and authorization boundary

- Fixed mode: `direct`; endpoint: `db.rmypuzdijophgopiyixy.supabase.co:5432`;
  database: `postgres`; project/environment remain the existing staging target.
- Plain wire users: `postgres`, `imulab_session_runtime`,
  `imulab_identity_operator`. Pooler-qualified names and endpoint substitution
  are rejected. Accepted runtime receives the same exact managed source with
  these explicit users; no runtime code change or connection fallback is added.
- Pinned CA, TLS verification/hostname behavior and TLS1.2 minimum are unchanged.
  Source/dependency/Node pins, private input, single-use ledger, budgets, role
  restrictions/expiry and reviewed diagnostic/IPC limits are unchanged.
- Approval schemas are now `core-application-binding-direct-approval-v1` (fresh)
  and `core-application-binding-direct-approval-v2` (exact retained continuation).
  The concrete configuration must include `fixed.connectionMode:"direct"` and
  the fixed direct host. Both old pooler schema names are rejected even when other
  fields are current. Old approval records stay consumed; no ledger was reset.
- Current occupied staging identity requires **direct v2**, with the unchanged
  exact `retainedContinuation` metadata. No user/approval/history recreation or
  deletion is allowed. Result receipts additionally identify `connectionMode`.

Owner provisioning, restricted clocks/bootstrap/empty-policy proof, exact readback,
NOLOGIN/password clearing/expiry, exact verified PID/start/database/role targeting,
fresh former-credential denial and separate primary/cleanup failures are unchanged.
There is no new reconnect loop, pooler comparison or automatic retry. Denial now
targets the direct endpoint only. Historical pooler cache is not revalidated or
claimed purged; legacy conservative cache/recovery receipt fields remain intact.

## Newly exercised private-child boundary

`binding-packet.mjs` extracts the production encoder, strict FD3 reader/validator
and runtime/operator pool construction without changing their packet shape or
limits. Both the real worker and local fixture call these same functions.

The distinct positive test now passes generated secrets from the parent through
the actual private pipe to a separate clean child, then into real pg/PostgreSQL
SCRAM authentication for both roles. It executes the accepted clock/bootstrap/
empty-policy functions, strict stdout/FD4 collector, owner readback and cleanup;
a fresh private child observes both former-credential denials. Original retained
user/approval/history rows compare equal before/after. A second case changes the
runtime secret in that packet: real SCRAM rejects it as `28P01` at runtime ACQUIRE,
no backend identity is authorized, and cleanup plus both denials still complete.

**Precise limit:** the separate fixture validates synthetic approval/source pins
and replaces only the transport with a private Unix socket, SSL disabled locally.
It validates the production direct options before that replacement and retains
plain role/password assignment. This is real private-child delivery and real
SCRAM, but not a positive launch of the production managed-only entrypoint or a
managed TLS/authentication test. There is no CLI/environment switch exposing the
fixture transport. Production host/source/TLS gates remain strict; structural
tests cover direct options and accepted managed pool binding. No success beyond
this tested boundary is inferred.

## Focused results and initial failure

Only `direct-connection.test.mjs` ran: **5 results passed (4 leaves plus parent),
1449.44875 ms**, no failures/skips in the final run. Proof telemetry/reply were
2355/361 bytes; denial telemetry/reply were 658/292 bytes, each within 4096 bytes.
The wrong-secret proof was 469/312 bytes. Both cases ended with both roles
disabled/expired, cleared password fields and zero restricted backends. Disposable
clusters were removed; network guards prevented external networking.

Initial run: 2 passing unit checks and 3 failing SQL results (two leaves plus
parent). The parent's macOS TMPDIR differed from the clean child's default temp
root, so the unchanged network guard rejected the local socket. This was a fixture
location issue, not evidence of bad SCRAM credentials. The final invocation uses
the same `/private/tmp` root; a fail-fast assertion now documents that requirement.
No guard, clean-environment rule or helper behavior was weakened to pass it.

```sh
ulimit -S -c 0 && ulimit -H -c 0
TMPDIR=/private/tmp \
CORE04_TOOL_ROOT=/private/tmp/imulab-boundary-tools-20261010 \
CORE04_POSTGRES_BIN=/private/tmp/imulab-boundary-tools-20261010/node_modules/@embedded-postgres/darwin-arm64/native/bin \
node --test imulab-backend/test/core/sessions/application-install/direct-connection.test.mjs
```

Existing fixture/schema expectations were updated, not broadly rerun. Accepted
runtime/provider/diagnostic/cleanup/terminal evidence is reused. TL's saved direct
TCP/TLS receipts from 06:14:35/06:15:32 UTC are also reused: they sent no startup,
authentication or SQL and prove neither managed login nor deployed-host IPv6.

## Operator handoff — held, not an executable approval

QA must review this exact package; TL then integrates it and generates fresh clean
integrated-source/Node/dependency/configuration pins. Do not reuse candidate pins
after integration, an old pooler approval, or the previous diagnostic-comparison
proposal. No executable approval window, launch bundle or password prompt was
prepared here.

A separately authorized direct-v2 run must use fresh run/request UUIDs, the exact
original retained application approval/approver/time, direct fixed configuration,
current expiry and all existing acknowledgements. Its only managed delta remains
temporary credentials/LOGIN for the two existing restricted roles, the reviewed
synthetic binding/fence/audit, then bounded cleanup and two direct denials. Existing
owner-only private input remains parent-only and must not be reset or requested
until that explicit release. Any failure or unknown outcome requires reconciliation,
not another endpoint or another attempt under the consumed approval.

No managed calls, live credentials, managed role activation, new resource or paid
service occurred. Pooler failure cause remains unproven. CORE-05, deployment,
athlete authentication/profile and physical-phone acceptance remain open.

## Exact changed code/test hashes

Paths are relative to this directory; both handoffs are additionally pinned by
the correction commit. `BINDING-HELPER-HANDOFF.md` only adds the new handoff pointer.

| File | SHA-256 |
| --- | --- |
| `application-binding.mjs` | `f17b0aacc05bb5420d924e44827d07c4e7c15075ca7b2bca99ff57ee08ca5f35` |
| `binding-policy.mjs` | `11e58e323f79fbf3fd4af34e0a9da0ece225b33829d0bf347936b11c3187862c` |
| `binding-proof.mjs` | `d263fe52d5474d035420111c7d3ffa3e9ba72612f5312c3d687193d514954437` |
| `binding-packet.mjs` | `277d0ff1f542c0e74f9a7d965b4586408291efb67d7f1bfb243eba43923887b4` |
| `binding-fixture.mjs` | `0c9f26d8ed68a229aa70b682df596d15473836066b64f0b05f78750def942d35` |
| `binding.test.mjs` | `e69f2ac93245799ecff527e7b4370502c3c87d6765549de3aed633d58c60cd92` |
| `binding-correction.test.mjs` | `ac0066fe0a4569295996383b4c67c8fcbc912410604f1d1eef507dc118f13bb4` |
| `direct-connection.test.mjs` | `d29a36ce664746eea690cd8fca484d6d3757918eb7f97acda9f213faf2f4be84` |
| `direct-scram-worker-fixture.mjs` | `1f9926965521fe347679ff51e709e8d9722bc6ada26c1d66daee0ea07326153b` |

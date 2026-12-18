# Current direct-connection blocker

## 29 October observation: lookup and TLS pass in the recorded Codex context

The handover agent's one assigned OS-backed lookup succeeded with pinned Node/options. TL's subsequent credential-free TCP/TLS observation passed in329ms with the same host and CA, TLSv1.3, zero authentication/startup/SQL packets and destroyed sockets. Receipts and probe source are in `evidence/engineering-handover/`. This establishes current reachability in that permitted Codex execution context only; it does not identify the original failure cause, prove user-Terminal equivalence or guarantee a future connection.

An initial probe invocation stopped locally on an overly strict check for omitted `family`, before DNS/TCP. The installed Node source confirms omission means family0; the diagnostic check was corrected and both initial source/receipt preserved. No application/security guard changed. The actual primary/recovery manifest also matches the accepted pins with the reviewed shell/core-limit environment. Local invocation mistakes and their zero-managed-call limits are recorded in `EH-001-readiness-20261029.json`.

The fresh one-use proposal is CORE05_APPLICATION_PROPOSAL_20261029.md, with non-executable held records and no issued approval. It needs specific permission, readiness and fresh operator preflight before any managed mutation or private input. QA is reviewing the saved evidence without another network or application run. CORE-05 and the phone journey remain unaccepted.

## 28 October update: actual driver hostname resolution failed

The approved application-session run `fe2b156e-4ce0-4d75-bf5b-401107739016` failed at connection acquisition with `ENOTFOUND`, one owner connection attempt and zero SQL. No athlete login or runtime provisioning occurred. This supersedes the 27 October readiness conclusion for the current run; the earlier successful TLS receipt remains historical evidence only. The precise local resolver/network cause is not yet established. Cleanup is independently reconciled by QA, and the consumed operation will not be retried automatically. See CORE05_APPLICATION_MANAGED_RESULT_20261028.md. No password reset is indicated by this result.

## 27 October update: current network blocker cleared

At 17:16:57 UTC, one credential-free connection to the unchanged direct staging endpoint passed in 482 ms over IPv6, with TLSv1.3, verified hostname and the exact pinned CA. The socket was destroyed. Zero authentication attempts, PostgreSQL startup packets or SQL queries occurred. Receipt: `evidence/core05-application-staging/direct-tls-20261027.json`. The user had confirmed being on a BA flight during the previous network observation; that context is consistent with the failure, but does not retrospectively establish the discarded errors from the earlier application attempts.

The local readiness check then found the pinned temporary dependency folder missing (`MODULE_NOT_FOUND`). TL restored eleven identical local packages plus three SHA-512-verified, locked npm archives, without install scripts or repository dependency changes. A reusable non-secret copy is retained in `tmp/core05-reviewed-tools-20261027/`. The actual recovery operator's manifest inspection, including the primary package, now exits zero and matches every independently reviewed source/dependency/configuration pin. See `tool-restoration-20261027.json` and `readiness-20261027.json` beside the network receipt. No behavioural suite, agent delegation, password prompt or managed application run was repeated.

The current next step is the already-reviewed one-use application-session operation, subject to specific approval/readiness and fresh dashboard preflight. Password correctness and managed application composition are not established by the network check. Do not request a password reset or describe this as a phone pass.

## Historical 21 October finding

21 October 2026, 16:20-16:22 UTC. TL performed credential-free observations after the user asked to continue diagnosis. No authentication, PostgreSQL startup, SQL, hook change, role change, private input or managed application run occurred. The reserved application run remains held and unclaimed.

## Observations

- The ordinary Node/OS hostname lookup failed with `ENOTFOUND` before creating a TCP socket. The local interface snapshot had no non-internal, non-link-local IPv6 address.
- One explicit AAAA query using the current DNS configuration succeeded and returned one IPv6 record. Therefore the hostname is not established to be nonexistent.
- A read-only IPv6 default-route lookup succeeded. A route entry alone does not establish connectivity; do not report that the Mac has no IPv6 default route.
- One explicit IPv6 TCP attempt to the address returned for the exact staging hostname failed with `EHOSTUNREACH` after 92 ms. The socket was destroyed. Zero application bytes, usernames, passwords, startup packets or SQL were sent.

This establishes that the Mac cannot currently reach the reviewed direct database endpoint over IPv6. It is a present network prerequisite failure, not evidence that either password is wrong. It does not retrospectively prove the cause of the earlier 21 October managed failures, whose underlying errors were discarded. The exact network/router policy responsible remains unverified. Multiple idle Terminal windows cannot cause this hostname/host-reachability result.

The same direct endpoint passed credential-free TCP/TLS and the accepted managed bootstrap on 12 October. The current implementation still selects that direct endpoint; it has not reverted to the pooler.

## Provider notice

The authenticated dashboard displayed a general technical-issue banner. The linked official incident, read at approximately 16:19 UTC, concerns Management API and project creation, resizing and restoration in all regions. It is in Monitoring with a fix applied. Its published affected components do not include Postgres or Auth. The main status view reported no Postgres incident for eu-central-1. This does not prove that this particular project is healthy, but does not establish the incident as our connection failure's cause.

Source: https://status.supabase.com/incidents/01M5FHP5PVQBY4NVTBBH9XG0CH

## Smallest next action

Use a trusted network with working IPv6 reachability to the existing direct endpoint. The user controls the Mac's network connection. TL should make one credential-free reachability/TLS check after the network changes, before requesting private passwords or enabling the hook. Do not repeat the managed application test while the endpoint is unreachable. No DNS, VPN, firewall, provider, timeout, pooler, TLS or paid-resource change is authorised or necessary to try a suitable existing network.

Once reachability passes, the exact reviewed application run still needs its specific permission/readiness and fresh preflight. Existing provider, local-runtime and 12 October direct/bootstrap acceptance remain valid. No new phone/profile capability is claimed. No extra agent/test round was launched for these observations.

## Exact receipts

Under `evidence/core05-application-staging/`:

- `direct-reachability-20261021.json`: OS lookup failure and interface-family observation.
- `direct-dns-20261021.json`: successful explicit AAAA query.
- `direct-route-20261021.json`: IPv6 default route present.
- `direct-ipv6-20261021.json`: actual TCP `EHOSTUNREACH`, zero application bytes and socket destruction.

These are TL observations, not independent QA acceptance or an application-session proof. Historical receipts remain unchanged.

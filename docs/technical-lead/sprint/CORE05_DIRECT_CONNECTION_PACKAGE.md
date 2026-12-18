# CORE-05 direct staging connection package

12 October 2026. TL local implementation grant after the user's instruction to
continue. Supabase remains selected. This does not release managed authentication,
temporary role activation, bootstrap, hook activation, API deployment or phone use.

## Decision and existing evidence

The consumed pooler run has exact-run-correlated password rejection. Cache lag is
a documented hypothesis, not proven historical cause. Do not spend further work
proving the pooler's behaviour when the supported direct path is available.

The existing project's Connect dashboard identifies
`db.rmypuzdijophgopiyixy.supabase.co:5432`, database `postgres`, direct wire user
`postgres`, IPv6 by default. One credential-free TCP check passed at
2026-10-12T06:14:35Z. One PostgreSQL SSLRequest/TLS check passed at
2026-10-12T06:15:32Z with verified hostname, pinned CA and TLSv1.3. Neither sent a
startup packet, username, password or SQL. Receipts are in
`evidence/core05-application-staging/direct-{reachability,tls}-20261012.json`.
The preceding 11 October reachability command was never executed because automatic
approval review hit usage limits. Current usage allows work again; no credits or
service were purchased.

Existing `bindSessionPool` already accepts an exact managed source and explicit
wire username. Using the direct endpoint therefore requires no frozen-contract,
identity architecture, database privilege or domain/runtime change. This is only
the bounded staging helper's connection choice. Future deployed-host networking
must be verified separately; local IPv6 success is not deployment acceptance.

## CORE local scope

Adapt the existing application-install connection helper for this one explicitly
pinned direct endpoint. CORE owns changes only under
`imulab-backend/test/core/sessions/application-install/`.

- Preserve project/database/CA and hostname verification, source/approval pins,
  private credential delivery, diagnostic redaction, request budgets and single-use
  ledger. Use plain direct PostgreSQL role names rather than pooler suffixes.
- Old pooler approvals/commands stay consumed and must not authorize direct use.
  Make target/mode explicit in the new concrete approval package and reject target
  substitution. No fallback between endpoints and no reconnect/retry loop.
- Preserve exact retained synthetic user/approval/history checks. Existing runtime
  and operator roles retain all their current restrictions and bounded expiry.
- Preserve cleanup: disable/clear/expire touched roles, retain primary and cleanup
  errors separately, exact verified backend identity before any termination, and
  fresh former-credential denial. No broad termination or grant expansion.
- Keep the existing reviewed clock, synthetic identity bootstrap and empty-policy
  proof; do not add athlete Auth calls, profile operations or business API work.
- Add only distinct focused validation needed by the target change and the known
  untested boundary: actual private child credential delivery through disposable
  PostgreSQL SCRAM success/failure, without managed calls or real secrets. Reuse
  accepted domain/lifecycle evidence and explain any unavoidable test limitation.
- Return exact changed files, focused results, hashes and a concise operator
  handoff. Do not prepare an executable approval window or prompt for a password.

No runtime, client, shared contract/provider, database migration, role grant,
provider setting, paid resource or other owner path is released. If direct support
cannot fit this bounded scope, stop with the specific reason instead of expanding.

QA independently reviews the package and saved evidence. TL integrates only the
accepted exact files, then presents the concrete one-use managed scope separately.
Authentication, profile and physical-phone acceptance remain open.

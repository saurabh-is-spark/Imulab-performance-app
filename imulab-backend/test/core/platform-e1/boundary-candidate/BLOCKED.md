# Historical tooling blocker (resolved)

TL subsequently restored reviewed tooling under
`/private/tmp/imulab-boundary-tools-20261010` and released local execution.
See `HANDOFF.md` for the implemented experiment, passing focused results and
remaining limitations. The original failed prerequisite attempt below is
retained as historical evidence, not the current execution status.

10 October 2026. Base `40fa1e8926393dfdd181776989018ad40b831678`, isolated
branch `codex/core05-boundary-candidate`. **At that point: experiment not implemented or run.**
This is an execution prerequisite failure, not a security counterexample or
evidence for accepting the candidate. All four required evidence groups and
the invoker-hook proposal remain outstanding.

## Observed blocker

The release requires real disposable SERIALIZABLE PostgreSQL, reuse of existing
tooling, and no dependency installs. Both recorded temporary tool directories
are absent:

- `/private/tmp/imulab-core04-tools`
- `/private/tmp/imulab-core05-tools`

Neither `postgres` nor `pg_ctl` resolves on PATH. Node's `createRequire` cannot
resolve `pg` from this checkout's backend or the integration checkout's client
(`MODULE_NOT_FOUND` in both cases). Targeted local searches did not locate an
alternative installation; this is not a claim that none exists anywhere.

The existing helper was invoked without modification:

```sh
CORE04_TOOL_ROOT=/private/tmp/imulab-core04-tools \
CORE04_POSTGRES_BIN=/private/tmp/imulab-core04-tools/node_modules/@embedded-postgres/darwin-arm64/native/bin \
node --input-type=module -e 'import { startPostgres } from "./imulab-backend/test/core/persistence/postgres.mjs"; const database = await startPostgres(); try { console.log(database.version); } finally { await database.dispose(); }'
```

Result: exit 1 on Node v24.13.0, `ENOENT` resolving
`/private/tmp/imulab-core04-tools` at `postgres.mjs:12`, before temporary directory
creation or any PostgreSQL process. The recorded command's binary path was not
reached; its current version cannot be verified. No test pass is claimed.

## Cleanup and scope

The helper failed before allocating a cluster, socket or client. Its temporary
directory inventory after the attempt contained zero `ic04-` entries. No
candidate tests, existing regression suites, external network, managed calls,
credential reads, dependency installs, grants or hooks were run. No runtime,
shared, probe, migration or frozen files changed. Only this note is added.

Held branches remain unchanged:

- `codex/core05-disposition`: `96c0cbaeb516801cac1909b20914117986f931a6`
- `codex/sprint-core-e1-operator`: `318cf4483ff9f75007f62f7cb06c12b48afbb84f`
- `codex/sprint-core-access`: `975adda5c2dd8293b8fec1666cd33142544902fc`

## Smallest next action

Supply the existing reviewed PostgreSQL 17.6 binary directory and a tool root
containing the installed `pg` package, usable by `CORE04_POSTGRES_BIN` and
`CORE04_TOOL_ROOT`. If the installation was removed, restoring it needs a
separate scope decision because this release expressly forbids installs.
Do not substitute mocked SQL or a managed connection. Once tooling is available,
implement and execute the four released evidence groups in this directory only.
D-02/D-03 remain frozen; G1/G2 and CORE-05 acceptance remain open.

# Staging and phone path for the profile milestone

31 October 2026. TL plan for the Claude repository. Nothing here is authorised or executed. Existing one-use approvals do not transfer.

## The gap

The held CORE-05 proposal (`CORE05_APPLICATION_PROPOSAL_20261029.md`) proves provider sign-in, the application session, persisted-session reconstruction, logout and refusal of the former session. It states that it "does not implement profile saving", it is pinned to source `310f6ad`, which predates the profile routes and migration 0004, and it creates no schema. Approving it alone would therefore not advance the profile milestone beyond sign-in.

Reaching the milestone on staging needs, in addition: migration 0004 applied to the staging database, runtime grants on the new table, an application build that enables the `profile` option, a second synthetic athlete exercised for isolation, and a physical phone that can reach the API.

## Options for the managed work

| | Scope | Cost to prepare | Risk |
| --- | --- | --- | --- |
| A | Run the held CORE-05 operation as prepared, then later a separate profile operation | None for the first; a new operator package for the second | Two password windows and two cleanup reviews |
| B | One new combined operation: apply 0004, grant, sign in A, save, reopen across reconstruction, logout, B denied, cleanup | A new operator package (policy, schedule, worker, pins, held records) built from the reviewed one and rehearsed on disposable PostgreSQL, then independent QA | A mid-run failure is harder to attribute; the held record is superseded |

Recommendation: B. It re-proves everything the held run proves (it is a superset), can use one owner-connection window and one cleanup review, and the schema change is a single reviewed step. The held run stays available if you prefer A. Correction after reading the operator code: B needs a new pinned execution source (the reviewed package refuses any `src` that differs from `ed1ef4b`) and an athlete B created at the provider by you; see `PROFILE_MANAGED_OPERATION_DESIGN_20261031.md` for the exact steps and size.

## What TL will build and verify before asking

1. A profile variant of the managed operator package. No existing pinned file changes; the variant is a new directory with its own manifest. Request, SQL and connection caps stay as tight as the reviewed ones, with the extra profile calls counted exactly.
2. A local rehearsal of the same package against disposable PostgreSQL 17.6 and the synthetic provider.
3. Independent QA of the package, its pins and its cleanup, by a reviewer who did not write it.
   The operation must run `grantRuntime` for the runtime role after migration 0004 is applied (QA finding F-13): migrating alone leaves the role without privilege on `athlete_profiles`, so the profile calls would fail. Afterwards the inventory must confirm the runtime role has SELECT, INSERT and UPDATE on the table and no DELETE or TRUNCATE, and must check which roles own or back up the schema: row-level security is forced on `athlete_profiles`, so a non-superuser owner or backup role would be bound by it (the local test owner is a superuser, so this was not exercised).
4. A held, non-executable approval record that states the exact operation, caps and cleanup, as the earlier ones do.

## Decisions needed from you, in order

1. **Option A or B** for the managed operation (recommended: B).
2. **Where the staging API runs for the phone test.** (a) On this Mac, reached over the local network by the phone in an explicit demo-mode build: no cost, no hosted service, HTTP on a trusted network only. (b) A hosted service such as the Render target named in the selection record: a paid resource that needs your specific approval and a production-grade HTTPS origin.
3. **Phone and build route.** Which device (iPhone or Android), and whether to use a local development build (Xcode or Android Studio) or EAS. EAS and Apple device signing may need accounts or cost.
4. **Staging network readiness** from your own Terminal, immediately before any managed run. The 28 October failure was a name-resolution error whose cause is still unknown.

## Approval wording still to come

Before any managed step I will present: the exact operation and identifiers, the caps, the cleanup, what changes in the database, and what stays unchanged, and wait for your specific yes. Passwords are entered only in the reviewed hidden local prompt, never in chat or files.

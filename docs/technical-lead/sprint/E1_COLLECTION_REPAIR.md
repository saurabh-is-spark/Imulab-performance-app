# Local repair of the run12 collection failure

10 October 2026. Base f37508d. Test tooling only, no managed retry released.

Run12's process-start estimate cannot establish when the 45-second window opens.
The replacement emits a non-secret local cue at the actual probe window entry.
The fixed timer starts before cue creation. The operator binds it to the exact
source, approval and existing consumed run claim in the private local ledger.
No tokens, identities, samples, keys or passwords are written. The launcher,
its private-input pipe and single final stdout report stay unchanged.

The cue is created once with exclusive/no-follow creation, private ownership and
mode checks, and fsync. Readiness failure before dispatch prevents provider calls.
A write failure at window entry interrupts the observation and reaches existing
session cleanup. Ordinary observation modes do not create a cue. Existing
provider schedule, timeout, source gates, report disposition and cleanup remain.

The TL reader accepts only complete, bounded content with the exact bindings and
an open window. Empty/partial files never signal readiness; invalid/stale cues,
completed attempts and unsafe paths stop. Its output is coordination evidence
only. A valid cue does not establish database provenance or successful capture.

Twelve focused offline tests passed: eight producer/probe/ledger tests and four
reader tests. The offline guard observed zero network attempts in the probe
tests. The earlier eight-test pass was superseded by this twelve-test pass after
bounded reads and cancellation handling were added. No managed checks repeated.

Independent QA must review the exact delta and its source pin before release.
Browser rehearsal must show explicit target selection after a displaced tab,
fresh URL/editor verification, query insertion and capture inside the window.
This local rehearsal cannot establish provider compatibility.

## Next managed procedure, still held

Preserve run7/8 and run12's valid managed evidence. Do not repeat their completed
logout schedules. A future authorised source comparison would use the reviewed
cue reader against its exact new source/approval/run, not pgrep or a delay guessed
from process start. Wait at most the approval's input/execution deadline; stop on
reader STOP or completed outcome. A cue needs enough remaining time for the
measured browser operation and the SQL's five-second timeout; otherwise do not
execute the query or extend the window.

Select the exact prepared SQL tab/URL, verify the project and editor, paste the
unchanged reviewed SQL, execute once and retain its actual result. The final
report and separate database comparison remain mandatory; never convert the cue
into source authority. Finish existing cleanup and hook disablement independently.
The previous one-use approval remains consumed. No password entry is requested.

## Browser rehearsal result

The native Chrome rehearsal recovered from a deliberately wrong local tab,
selected the exact file URL, verified the editor, pasted the unchanged reviewed
SQL and captured a local result in 17,291 ms after the cue opened. The 45-second
window was respected. Evidence is in evidence/platform-e1/collection-repair/.
No SQL was sent to Supabase. This proves the local targeting sequence, not
managed page latency or a provider result. The temporary window was closed.

## Independent review and current limit

Existing QA wrote PLATFORM_E1_COLLECTION_CUE_REVIEW.md accepting candidate
d6792fb as local non-authorizing collection tooling, with no concrete blockers.
The QA turn then hit its account usage limit before committing or sending its
final message. TL preserved the exact authored bytes and provenance separately.
No replacement agent, review bypass or paid purchase was used. The later browser
rehearsal is TL evidence, not independently reviewed provider evidence.

The account's automatic approval review also failed to send the additional
rehearsal note to QA, citing usage exhaustion, not an unsafe-action finding.
No further managed attempt is approved or started. The missing source comparison
requires a future fresh synthetic session because run12 sessions were cleaned up;
previous passwords were not retained. The completed login/logout schedules remain
valid and are not reopened. No user entry is needed while the release is held.

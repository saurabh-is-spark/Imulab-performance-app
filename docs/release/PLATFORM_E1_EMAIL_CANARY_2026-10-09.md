# Independent QA — staging email canary

9 October 2026. **ACCEPTABLE as bounded historical managed hook-path denial evidence; not a lifecycle execution release.** QA read the four supplied local artifacts and visually inspected the PNG, against the safeguard acceptance recorded in `PLATFORM_E1_INDEPENDENT_REVIEW.md` (SQL SHA-256 `17b40f820992be352c692e4c1f7cd0f245b3e60272f44540a2459c92bf84efcd`). No managed request, secret access, test rerun or configuration change was performed by QA.

## Evidence reviewed

Source directory: `/Users/christymarshall/Desktop/IMULAB_app/docs/technical-lead/sprint/evidence/platform-e1/`. These are hashed working-tree snapshots, not claimed to be committed or independently fetched from Supabase by QA.

| Artifact | SHA-256 |
|---|---|
| `email-preflight-managed-2026-10-09.json` | `6a1dd31164ab50af23eb200c765a5605b53ae57023d211454e26a77df3fdc0d1` |
| `email-canary-auth-log-2026-10-09.png` | `e025544058cf967b634d7a9f6317779307880d525be26d6d4eab43ca5dff5ce8` |
| `email-canary-auth-log-2026-10-09.txt` | `522d2350f9360a2583fd6ae421414f6344dcec76b0d60096f0a44193067936a6` |
| `email-canary-user-search-2026-10-09.txt` | `f5446788ebe709b26bd7b36ef9f45f1b63426318a25ff411bec4e2938450c76d` |

## What is established

- The image and Auth-log text agree on POST `/invite`, HTTP403 and the displayed time **9 October 2026, 15:13:45**; Europe/London is the supplied operator time interpretation, not an independently visible screenshot timezone. The text supplies the full message, **“Email delivery is disabled in synthetic staging.”**, matching the accepted constant-denial function. The screenshot clips the message but corroborates the request path/status/time and staging project labels.
- Together with the reported installed constant body, this is evidence of the denial reaching the **actual Auth request path**, not merely a successful direct SQL function call. Project `rmypuzdijophgopiyixy` is identified in the JSON/text artifacts. TL records one submitted synthetic invitation represented by two log entries; QA counts one canary, not two independent requests. No request-correlation identifier is included in the log excerpts.
- The catalog snapshot is consistent with the accepted constant body, postgres ownership, invoker mode, immutable volatility and empty search path. It records Auth-role USAGE/EXECUTE without schema CREATE or EXECUTE grant option. Existing owner/platform-administrator powers are visible and remain part of the trusted-administrator boundary, not a claim that only one role can ever invoke or alter the function. The snapshot's embedded prior `independentReview` label was not treated as a substitute for this review.

This supports **hook-path denial for that observed invitation**. It is not a delivery-provider/SMTP audit, proof that no mail could leave by any other path, or proof that the hook is still enabled now. The four artifacts do not contain a complete fresh hook-binding, disabled-signup or transitive-role attestation. The referenced raw SQL-result CSV was not among the supplied artifacts and was not independently checked.

## Dashboard reconciliation limit

The exact-address filter shows no matching **visible** account, with no loading indicator and Refresh available. That corroborates the absence of a visible canary user under that filter; it is not an authoritative account/session inventory or a cleanup API receipt. The same excerpt shows an estimated total of 10 users: its generic “No users in your project” empty-state text must not be interpreted as an empty project. No raw address is reproduced here. Do not infer zero sessions, refresh families, hidden/stale accounts or other residual resources, nor promote this to inventoried cleanup.

## Fresh receipts and release boundary

**Fresh timed receipts are still required before any lifecycle run.** The preflight JSON supplies a date, not a precise observation timestamp from which a launcher freshness limit can be checked. Bind fresh protected project/operator, exact enabled Send Email function, disabled public signup, relevant effective privilege/member checks and approved fixture/device inventory to the exact launcher/harness/protocol/mode/approval record. Carry this canary's original observed time into the required canary receipt only if it remains within the launcher's approved freshness window; never redate the historical observation or invent a window. Stale or missing evidence requires the corresponding authorized re-observation, not a silent pass. QA has not authorized or performed another canary here.

TL reports launcher `b6d3aca` integrated at `029aca3` after 22 owner tests and 3 additional TL adversarial groups. Those are **TL's** launcher review/results, not an independent launcher review performed in this note. The separate subagent reviewer hit usage before completion; no acceptance is attributed to that reviewer.

No login, refresh, MFA, logout/session lifecycle, immutable session-start, transaction-current provider authority, SQL fence or athlete-session proof follows from this invitation denial. CORE-05/QA-02 and existing release holds remain unchanged; no zero-session inventory or security-count improvement is claimed. This note changes only the evidential status of the supplied historical email-denial observation.

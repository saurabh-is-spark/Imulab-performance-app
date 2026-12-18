# QA: private-entry format feedback

10 October 2026. **ACCEPTED AS LOCAL TEST TOOLING ONLY.** No blocking finding in the four-file delta; no managed retry or CORE-05 acceptance is released.

## Scope and provenance

- Candidate `2885dfa428349ded99c6743bf44d434321740adf`, parent `982ef66a00003618fbad8539a4e517e4da005b24`, changes exactly the four TL-assigned files in the focused grant and ownership record. Fifteen supporting inputs remain byte-identical, including launcher/bootstrap, operator, probe, ledger, transport, private descriptor, hook SQL, QA protocol/guard and lockfile.
- `terminal-input.mjs` SHA-256: `09fb86efc85110b8169bbf60ab87e5121e257ff90561b166aaf2ba1ab6075bed`; `operator-policy.mjs`: `2a5942563238e4790a053940ebe1083b4275e5aee8165200eb48b95ec02e6069`; `launcher.test.mjs`: `3aff77dc9c8440c950622542ac343dd80982af484ac9309faabb7bcde850eaf2`.

## Independent disposition

The extracted predicates preserve the existing publishable-key regex and string-type/12–1024 JavaScript-length password limits. Final `validCredentials` still applies them with the unchanged identity/schema/distinctness checks. No trimming, normalization, provider verification or weaker acceptance rule is added.

Each field is checked before being acknowledged or appended. Rejection emits only fixed field guidance, clears the mutable entry buffer and returns from that data callback; its `finally` zeroes the entire rejected chunk, including trailing bytes. This guarantee is per received chunk, not a claim that separately delivered future chunks can be identified as one paste. The user must re-enter only the named field.

The rejection path neither calls `prompt()` nor resets either deadline. Original 120-second field/420-second total timers, monotonic deadline checks, cancellation, raw no-echo mode, terminal restoration/destruction and final buffer cleanup remain. The change does not claim JavaScript strings can be securely zeroed; no new persistence, arbitrary messages or secret-value output is introduced.

Full binding validation still occurs before child dispatch; ledger claiming, source/runtime checks, the private descriptor and dedicated-terminal `exec` closure are unchanged. The two edited executable files already belong to the checked source manifest, so old source-bound approval bundles cannot silently authorize their new hashes. Correcting a field is within the same consumed invocation and original deadlines, not authority to replay or begin a new managed run.

## Reused evidence and limits

Read TL's existing `/private/tmp/imulab-run10-entry-focused.tap`: **11 reported nodes pass** (10 leaf cases plus the deadline container), zero failures/cancellations/skips, 1971.242625ms. Exact output SHA-256: `29c299f7b39e7e452565557e3dfadabc02a2222d65e888d62bcda11f8241fe6b`. Inspected tests cover predicate boundaries, real-PTY correction/privacy, same-chunk multiline discard, editing/cancellation, sentinel `exec` closure and unchanged deadlines including late correction. These are TL's retained results, not QA reruns. TL's separately pending operator/source-binding checks are not claimed here.

Source inspection and the retained focused evidence resolve this delta without a new case. QA ran zero tests or managed calls, read no real credentials, started no agent, installed nothing and changed only this QA note. Run10 reconciliation is not repeated or revised; the user's intended-format confirmation does not establish the previously rejected bytes or field. Run9's anchor cause remains unknown. Any further managed attempt requires a fresh specific release; CORE-05, QA-02 and physical-phone acceptance remain open/gated.

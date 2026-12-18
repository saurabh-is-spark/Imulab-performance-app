# CORE-05 network observations and held proposal: QA review

29 October 2026. **ACCEPTED for evidence/proposal review only; managed execution remains HELD.** The fresh one-run proposal is reviewable and preserves the accepted operation and cleanup limits. No blocking inconsistency found in the supplied evidence. This does not resolve the historical failure cause, establish user-Terminal equivalence or guarantee future connectivity, authentication, CORE-05 acceptance or phone capability.

## Evidence and observation limits

Reviewed saved sources/receipts under `/Users/christymarshall/Desktop/IMULAB_app/docs/technical-lead/sprint/evidence/engineering-handover/`, the new `CORE05_APPLICATION_PROPOSAL_20261029.md` and referenced `CORE05_APPLICATION_MANAGED_OPERATOR.md` in that sprint directory. QA performed file/hash comparisons and read-only source inspection only: no tests, probe/validator/manifest invocation, credential/ledger access, network/provider/managed operation or external message.

- **Assigned DNS observation:** the10:32:45 UTC receipt records one lookup of the pinned host using family0/ADDRCONFIG/all:true, yielding one IPv6 address in207.476ms. It identifies pinned Node24.13.0, immediate environment reset and the permitted unsandboxed Codex context. This is not evidence about the earlier user Terminal or a future network state.
- **Initial TLS preparation failure preserved:** the15:49:59 receipt reports LOOKUP_OPTIONS_MISMATCH with zero actual lookup invocations, connection attempts or SSLRequest bytes. The initial source rejects the omitted family before calling dns.lookup. Both initial source and receipt remain intact. This was a local probe precondition failure, not a provider failure.
- **Exact probe correction:** compared both source files; the only change is a comment and `options.family !== 0` becoming `(options.family ?? 0) !== 0`. The observed callback options omit family. Host, ADDRCONFIG, all:true and one-lookup checks remain unchanged. This standalone nullish-default handling is neither a runtime/security-guard change nor a DNS fix. No additional executable-input contract is inferred.
- **Actual TCP/TLS observation:** the15:51:02 receipt records one lookup and one connection attempt, IPv6, authorized TLSv1.3,329ms, and both socket destruction flags true. Source pins the Node binary and accepted CA hash, uses the exact database hostname/port, SNI, rejectUnauthorized:true and minimum TLSv1.2. Its only PostgreSQL write is the8-byte SSLRequest; after the one-byte server response it negotiates TLS and destroys the sockets. There is no startup/authentication/SQL implementation. Recorded authentication/startup/SQL counts are zero. The TLS connection's own lookup is distinct from the earlier standalone DNS observation; no claim of only one DNS call across both observations is made.
- **No wider network conclusion:** this establishes one successful certificate-verified boundary observation in the stated Codex context, not a database login, application test, root-cause repair or repeatability guarantee. The28 October ENOTFOUND failure remains failed and consumed with its previously reviewed cleanup evidence; it is not relabeled successful.

## Source, manifests and held records

The reserved checkout remains clean at `310f6ad03a93a7db2f419edb17220591d7d546dd`. Selected execute/recovery-policy file hashes still match their accepted pins. Saved readiness and held source objects exactly match the previously accepted source/configuration/dependency/Node/package pins, including primary package `e6f889cedbbcda2cf909dfbd8c234a9d39b3f3b836d785db421975e70eac67b1` and recovery package `62959c143c2bc885fbacef050d2456069e7d6445d9a19b6211c17a0d6a5393bb`.

The readiness receipt records actual recovery-manifest exit0 using reviewed hard/soft core limits and immediate environment reset. QA compared the saved pins, not reran the inspector or independently regenerated its output. Both earlier local preparation stops are disclosed: missing shell limits, then inline execArgv rejected by the unchanged host guard. Source confirms the actual --manifest branch checks host/source and returns before any approval claim, password or recovery operation. These are not managed/provider failures.

Held primary `262a4eab-bc49-482f-b5d2-7ad06dda0e3d` and conditional recovery `210d948a-c6f8-404a-bb6c-8ebf28435f27` are correctly linked. Their bytes match the saved rejection-receipt hashes. Issuance/expiry and approval/evidence fields remain null; primary cleanupReady and other readiness attestations remain false. The saved15:55:15 receipt records APPROVAL_INVALID for each real validator and both IDs unclaimed. Static policy inspection agrees that null issuance/expiry cannot pass. QA did not rerun validators or re-inspect private ledgers; unclaimed status is a timestamped receipt, not a perpetual guarantee. No executable approval or live permission window is established.

## Unchanged operation and remaining gates

- Existing staging project, synthetic A and original binding only. Same private application-session/reconstruction/logout/denial sequence; no profile persistence, new route, phone API, bootstrap, privilege, identity architecture, infrastructure, deployment or main change.
- Primary remains90s work plus at most30s containment, absolute120s; child provider-cleanup reserve15s;26 HTTPS dispatches (login1/JWKS4/current-user20/local-logout1), HTTP6, SQL600 and physical database attempts12. No outer retry, pooler fallback, relaxed TLS or extended timeout. Held caps equal previously reviewed caps.
- Normal manual envelope remains two hook setting changes and the same three read-only scripts once before and once after. The referenced operator record retains the bounded runtime-only disable/password-clear/expiry action, exact captured-tuple termination limit of eight and independent final inventory. Manual containment does not substitute for required former-credential denial; uncertainty remains reconciliation, not a pass. Dashboard work/background traffic is not claimed inside the automatic request/time caps.
- Conditional recovery remains separately claimed, A-only, one login/global signout, five HTTPS requests and30s. It requires a real failed consumed primary, stopped child, contained runtime, disabled hook, exclusively reserved A and fresh residual-session evidence no older than five minutes. Empty inventories cannot authorize recovery. Existing bounded pre/post recovery inventory rules and preservation of the failed primary/application history remain unchanged. Recovery cannot rerun application proof or affect B.
- **Still required:** specific new human approval for the complete bounded primary/conditional-cleanup scope; actual fresh local/operator readiness and safeguards; exact reviewed wrapper, source/configuration pins, receipt hashes and issuance/expiry; hidden local credential entry only after those checks. The15-minute permission window is not active. Previous consumed permissions and generic continuation cannot release this proposal. A new readiness failure stops before password collection.
- Actual managed result, independent cleanup evidence, QA review and TL scope acceptance remain outstanding. Whole CORE-05, CORE-06/07, FE-02/03, profile and physical-phone gates remain open. QA acceptance here permits no hook change, credential request, managed retry or declaration that EH-001's original cause is resolved.

## Reviewed artifact hashes

SHA-256; EH-001 paths are relative to the handover evidence directory above, and proposal/operator paths to its sprint directory:

| Artifact | SHA-256 |
| --- | --- |
| `EH-001-lookup-20261029.json` | `a36cd648e51bb740120b3718813cec70652df23cb9dd581bd1f5d479e69a97cb` |
| `EH-001-tls-20261029.json` | `b8e63e19c1579d875a4ff77ea2793f6334d89c0590573b91b581600de8d7502e` |
| `EH-001-tls-boundary-20261029.json` | `987c479ffd6f725910a973d26d03d9fc048039e780e298937a3d39e637c377e9` |
| `EH-001-tls-probe-initial-20261029.mjs` | `293af852826b3ade72916b7d80279ac9f19cc921b98562c283c494f7a4525822` |
| `EH-001-tls-probe-20261029.mjs` | `40a1d652bb6d96b861229525106751e835078b39400f40b71993b1abf68231d3` |
| `EH-001-readiness-20261029.json` | `de547e671f0b9ec449bcf832aa88da78198ff28cc0033a39b42b8a41772bcda1` |
| `EH-001-held-check-20261029.json` | `ca20df94e6b8f18ea1e6d10dd0f972ee3721984b565ba73373521be9dcbf7bfd` |
| `EH-001-primary-held-20261029.json` | `7357b8817fa5ad53aeff3cb372b1a58fcc8bc9f2f41a8a89d84ed5982bb54987` |
| `EH-001-recovery-held-20261029.json` | `5e04431cbfcbba0f7bebc3eb4b01f5b1d8816d9c8525f41ff6180c8237f91339` |
| `CORE05_APPLICATION_PROPOSAL_20261029.md` | `9d28cf6b4530f0e1f87027c0cc9dd34dae34ae6eee7cca053ba7cb61d29246fc` |
| `CORE05_APPLICATION_MANAGED_OPERATOR.md` | `bd4a0be9abc3a380b967f93076482351c76d5ea48a438373f92da9a5f84fb49e` |

Only this QA report is added. No source, receipt, held record or prior failure evidence was modified.

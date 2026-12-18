# QA addendum: binding recovery follow-up

11 October 2026. **Accepted as a narrow recovery observation:** at `2026-10-11T13:53:51.975927+00:00`, the saved follow-up reports both restricted roles NOLOGIN with validity `-infinity` and `backends: []`. This supersedes the earlier residual-backend observation in QA `4b670900272f85675f26fcc920aa0e5bab585d05` only as of that timestamp. No termination action is indicated by this snapshot; it does not establish future absence.

Independently hashed and parsed integration's currently uncommitted `connection-followup-20261011.csv` and `.json`; they agree exactly. Original CSV SHA-256: `83a5c63ad39004fc4c63364a307ebffcd1ba0e4f8ced8adbb73a03f39fabe94c`. Parsed JSON SHA-256: `0743b305b8939dbf86c070d2fc0ede516c028a86c4b986e14b155387efb95356`. Preserve these exact bytes with the execution/recovery record.

The export reports `user_exact:true`. Every returned approval identity/mapping/role/approver field matches the original saved approval: ID `b872dc81-b0a9-4bfb-8dda-25a6db144882`, fixed client subject/external subject/issuer, null partner and original approver reference. Its retained database approval timestamp is `2026-10-11T13:40:28.361907+00:00`. This reconciles the intended owner-provisioned footprint; it is not evidence of completed restricted-operator bootstrap.

TL reports no manual termination or other recovery mutation. The disappearance mechanism is not established by this receipt. An intermediary read-only query was submitted without a captured result; **no outcome or additional evidence is attributed to it**.

The original run `da5ba51b-315b-48d6-8832-681c31b60c2a` remains `FAILED/CLEANUP_REQUIRED`, with its original result, consumed approval and QA failure review preserved unchanged. No password-clearing proof, fresh credential-denial result, pooler-cache guarantee, completed bootstrap or whole CORE-05/QA-02/phone acceptance follows. Do not rerun provisioning or delete retained history; CORE's local correction and any continuation require separate review. QA performed only local saved-evidence reconciliation, with no tests, managed calls, private input or runtime changes.

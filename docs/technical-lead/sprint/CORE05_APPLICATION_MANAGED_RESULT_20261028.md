# Application-session staging result, 28 October

**FAILED; application composition remains unaccepted.** Run `fe2b156e-4ce0-4d75-bf5b-401107739016` reached the accepted database connection code and returned `ENOTFOUND` at `ACQUIRE_OR_SOCKET_VERIFY`. One owner connection was attempted; zero SQL statements were dispatched. Runtime provisioning, the application child and athlete login did not start. This result does not establish whether either password is correct.

Execution source remains the clean reviewed CORE checkout at `310f6ad03a93a7db2f419edb17220591d7d546dd`. The local launcher correction was independently accepted by QA before release. Its environment reset fixes the separate pre-input failure recorded in CORE05_LAUNCHER_FINDING_20261028.md; it does not fix or explain network name resolution.

## Facts and limits

- The pinned database host is `db.rmypuzdijophgopiyixy.supabase.co`, port 5432. The error is from connection acquisition, before database authentication or SQL.
- The exact driver error class is now retained. It is not the password-rejection class `SQLSTATE_28P01`.
- The local cause of name resolution failure, such as resolver configuration or current network behavior, is not established by this receipt. No DNS, VPN, firewall, provider or pooler change has been made.
- The successful 27 October credential-free TLS receipt is historical evidence of that connection only. It does not establish current resolver availability or override this failed actual driver result. Earlier claims that the network blocker was cleared are superseded for this run.
- No automatic retry is permitted. The one-use approval is consumed and the command is retired. Both passwords stayed in the reviewed private process input; they are absent from retained evidence.

## Cleanup

TL restored the token hook disabled. The three reviewed read-only postflight scripts passed. Final inventory equals the initial inventory except its observation timestamp: zero A provider sessions, application sessions, restricted connections, restricted locks and guard locks; both restricted roles remain disabled and expired. The original synthetic binding, principal and history remain unchanged. No A-only recovery is warranted.

The automatic false values for fresh runtime-credential denial and password-clear acknowledgement are **not exercised**, because provisioning never began. They are not accepted as passing runtime security checks. `provisioningCommitUnknown` is false; the child is stopped and the socket removed. Independent QA confirmed FAILED, CONSUMED; CLEANUP RECONCILED in turn 01a181ee-9aa9-7c71-8871-3cee3c2a65ad. The canonical result hash matches the outcome and the receipt hashes reconcile. Managed application acceptance remains open.

## Next bounded action

CORE completed its read-only trace: checkedOwner -> pg Pool/Client -> net.Socket.connect(5432, hostname) -> OS-backed dns.lookup, using family: 0, hints: dns.ADDRCONFIG, all: true. The smallest proposed next check is one bounded, credential-free lookup with exactly those options and the pinned Node/environment, without TCP or passwords. It has not been run. Success would not by itself prove connectivity or authorise another managed attempt. No code change, network probe or test was performed by CORE. Do not select a different provider, pooler, address, TLS policy or network configuration as an unreviewed workaround. No new user password entry or paid resource is needed for this analysis.

The complete evidence directory is `evidence/core05-application-staging/run-20261028-fe2b156e/`. It contains original result/exit code, approval and source pins, copied consumed-run ledger records, exact postflight SQL and dashboard receipts, parsed inventories, retirement and TL cleanup review. The independent QA verdict and CORE finding are recorded as qa-review.json and core-resolver-review.json. The next phone milestone remains blocked on managed application-session acceptance and its recorded CORE-06/07/profile prerequisites.

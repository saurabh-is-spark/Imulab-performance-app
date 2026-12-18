# QA: direct staging database/bootstrap result

12 October 2026. **ACCEPTED — bounded database/bootstrap prerequisite only.** The one approved run `5ab11197-73b8-4dff-8ea2-5f3954b9a302`, execution `66b0d7536b2dc29b1d00ccb6dd3d3986742c4863`, reconciles as `PASSED_DB_BOOTSTRAP_ONLY`, exit 0. No work, cleanup or worker-teardown failure is reported. Whole CORE-05, application session activation, API/profile, deployment and physical-phone acceptance remain unaccepted; no downstream gate is waived.

## Exact receipt chain

Independently parsed and hashed TL's saved local `direct-*-20261012.*` receipts under `docs/technical-lead/sprint/evidence/core05-application-staging/`. Result, claims, retirement and inventory files were uncommitted when reviewed; this acceptance binds the exact bytes below, which TL must preserve with the release evidence. No private ledger, live executable bundle or credentials were accessed.

| Receipt suffix / extension | SHA-256 |
| --- | --- |
| approval / json | `8ac0555ed99e77e05ffe5b66d14e98c5c6c99873bb79daa439a55acf98e79e54` |
| issued / json | `2a80bc66cbe3d5245180104a889f35b520047ecf0707a993045e0593dfb7301e` |
| launch / sh | `3d0a040391480d6c9688a819f5402c57f384f9ad5a68ce0b33f365990a668965` |
| result / json | `55eeba1149cd3ac6fcb4ac88955ab8a909bc8ba4fbc1ea7dc06d5b5df72f69e9` |
| run-claim and approval-claim / json (identical) | `b75ab52c7980c76701d1ee29e493170a7c6a052758b00f4b8456391a6cd0e26d` |
| outcome / json | `90600426c4cabbc11933944380c4545cac645a5e676199d7fc6f42ebf953b70e` |
| retirement / json | `88e89ad4984c5a7b8e1eb9dcbbd05f2d8f0a67146b90efac6363f761f1a82e22` |
| reconcile / csv | `3219f28221c49eb173703ed5a875b4b8e9d78d71b7700613ade6be16826807b5` |
| reconcile / json | `8c680f234e2333b60f52de4bddea309303bdd331413774607ff430bc2e9989f8` |
| reconcile / sql | `8ab4854b9d4e05cef6d1231cf4fad2786acb359bbbee676623c1e1a2db9fb0b8` |

Approval, issuance, result, both claim copies and outcome agree on their applicable run/source/hash fields. Outcome binds the exact result bytes and exit 0; both claims say `CONSUMED_NO_AUTOMATIC_RETRY`. Launcher bytes match issuance/retirement and pin the expected Node executable hash and exact approval/result paths. Retirement's saved artifact hashes agree. Its earlier `independentInventory:PENDING` is superseded by the later inventory, not rewritten as if that evidence already existed. Retirement reports `CONSUMED_RETIRED_NO_RETRY`; QA did not inspect the temporary launch path.

UTC chronology on 12 October: issued **07:02:05.422**, claimed **07:03:04.048**, outcome **07:03:16.824**, retired **07:03:45.608**, independently observed **07:04:27.543509**, expiry **07:17:05.422**. Claim/outcome are inside the exact 15-minute approval window. No retry is authorized by successful closeout.

## Source, configuration and provenance

Independently reproduced execution `filesSha256` **`08be7cd1e241f257b63b70806e8b92b2fa5ae02bae3f600f84f9907d5c650362`** from 133 immutable Git files. Executable code matches accepted candidate `f2a97db`; the only hashed-tree difference is omission of the historical `POOLER-AUTH-REVIEW-HANDOFF.md`. This explains the changed fingerprint without a runtime change. Reused QA `1c94d88` and accepted local/provider evidence; ran no tests or manifests.

Saved dependency pin `210f7528bbe05100a572f0816a3b4a2cd6be7c625daf79cd6dd8a1913b443ac5` and Node v24.13.0 pin `aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287` agree across execution receipts and prior accepted pins. These are reconciled execution attestations, not a new historical installed-byte inspection.

Recomputed configuration SHA-256 **`202683b0efbee36fa3dbeb72ca0a5c19a88a200fd26aa5205469d43b3bd46873`** and mapping SHA-256 **`c9c9f8cda39f60a4485c0f25f0fa6c6a9d9057d6ec4675181b3f21180c871081`** match issuance/result. Approval is direct v2 for `db.rmypuzdijophgopiyixy.supabase.co:5432`, database `postgres`, existing staging project, mode `direct`, with the accepted CA bytes. Fresh request `079e261b-2a44-42cc-bc3d-57411937e1df` and run differ from both failed runs/requests and retained approval ID. Original synthetic mapping, approver, microsecond approval time and retained-continuation hashes match accepted provenance; all four acknowledgements remain true. Issuance records specific user approval/private-input readiness, not authority for a wider action.

## Accepted proof and containment

The source-linked result records acknowledged provisioning COMMIT, two restricted transaction clocks, completed synthetic operator bootstrap, empty-policy denial, zero provider calls and zero business callbacks. Exact helper readback validates one issuer/external-subject mapping, one enabled client principal linked to the original approval, one enabled revision-1 identity fence, one `bootstrap_approved` audit for the new request/operator role, and zero application sessions. Proof and cleanup-denial worker lanes complete with no active stage or recorded failure; both teardown lanes complete.

Two verified direct identities are recorded: runtime PID `1284250`, backend start `2026-10-12 07:03:12.79872+00`; operator PID `1284251`, start `2026-10-12 07:03:13.533837+00`; both database `postgres`. Cleanup acknowledges NOLOGIN/password clearing/expiry, observes zero remaining restricted backends and records **two fresh explicit former-credential denials against the direct endpoint**. Its two exact-target checks are not evidence that two live sessions were killed: already-absent tuples can require no termination. `reconciliationRequired:false` and `recovery:NONE` agree with the completed bounded procedure.

Independently decoded the original inventory CSV and compared it exactly with the observation inside the saved JSON; SQL/CSV hashes match that wrapper. The read-only transaction reports at **07:04:27.543509 UTC** both restricted roles NOLOGIN/expired, selected inherit/superuser/bypass/create-role flags false, no related current-database role/run-label backends, and no matching advisory guard locks. Counts are user/retained approval/principal/mapping/enabled revision-1 fence/audit each 1, sessions 0.

That inventory corroborates presence and containment at its timestamp. It is not a new field-by-field user/approval/history comparison or password-catalog read. Exact preconditions, preservation of original records/history and exact binding values rely additionally on the unchanged reviewed continuation/readback path and source-linked completed proof; password clearing is the helper's COMMIT acknowledgement. No broader privilege or indefinite-backend absence claim follows.

## Remaining gates

Direct denials do not prove invalidation of older shared-pooler cached credentials. Provider verifier logging remains unverified. Both historical failed runs and their consumed approvals remain failed/consumed; direct success does not establish their root cause. `core05Accepted:false` is preserved. No additional managed attempt, Auth/profile/API operation, deployment, resource creation or phone use is released.

**QA performed only local saved-receipt parsing/hashing and execution-source reconciliation. No tests, managed calls, private input, private-ledger access or runtime/shared-code changes. Only this QA report changes.**

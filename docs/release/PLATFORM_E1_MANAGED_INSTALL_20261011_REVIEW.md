# QA: managed application installation evidence

11 October 2026. **ACCEPTED for the scoped staging installation and separate catalog verification. No concrete reconciliation blocker.** Evidence commit `4a385ca15b8f18c1e4472770573c6dfd3a2bdb90` is consistent with package `03d7a7f5a4c5072f07cfa093f7862a2842f15590`, accepted by QA `647f57284375805bd5e3f1caaa81f58a3033bf2a`. This does not accept whole CORE-05, usable application connections, QA-02 or phone behavior.

## Receipt and source reconciliation

Independently hashed the original CSV bytes, parsed each single JSON receipt, and compared every field with its committed JSON and the accepted manifest. Both CSV/JSON pairs and the execution report match current integration files byte-for-byte. The approved SQL also matches the evidence commit and current integration files exactly:

- `install.sql`: `6bb4f38786c9b988ff76f22126170807651c029fed4aaa7865002b9cb2bf5a1f`.
- `verify.sql`: `f284c746688f9535fb4bbf6c152764f558458435af4497e227a4b72f35ce8d37`.

| Original export | Verified CSV SHA-256 | Exact state |
| --- | --- | --- |
| `install-20261011.csv` | `e4cb58aa1d7ce95a28e9757283d7c03949ba3482353c5e1b3afe4fa683179307` | `metadata_verified_before_commit` |
| `verify-20261011.csv` | `94c7715eb3ad4e7bd19df8e59905dde95af856da9c9b57f7f57fea1046093bde` | `metadata_verified_read_only` |

Both contain exactly owner/database `postgres`, project reference `rmypuzdijophgopiyixy`, server version `170006`, migrations `[1,2,3]`, `roles_have_login:false`, and application catalog digest `7248fa89942d082c04df64c57ee59d05e5ef47784077ccb292658791dc76a06b`. Parsed JSON hashes are respectively `15b8e474711c2747fd8e6dede8bb2cbef7e86deb8af681dcdae11b44e24a984d` and `b2728ead20d9b9ac574ebad5ea6f2f0766e44a721f0c039deeb72f55a59f94e8`. The execution report SHA-256 is `38254351f1c9a09fa875afc83046c05d71039f0abe5670306f008e8e66170dea`.

## Execution provenance and disposition

TL's committed operator/result records report the user's direct “continue” to the exact bounded request, visible staging-project/URL confirmation, pre-use SQL hashing, one complete installer submission and one separate fresh-query verifier execution around12:52–12:54 UTC. They distinguish the failed pre-execution desktop-open attempt and the detected, unexecuted combined draft, subsequently discarded. No retry, repair or additional dashboard-generated RLS changes are reported. These are retained TL execution observations, not a new independent QA browser observation; editor URLs identify observation tabs, not guaranteed saved queries. The receipt's project field is constant in the approved SQL, so target attribution also relies on that recorded UI verification.

The pre-COMMIT receipt alone is insufficient. Acceptance relies on TL's reported normal batch completion **and the separate successful verifier request/export**, whose approved SQL first requires the exact catalog proof. Together these establish matching committed application schema/ledger, role attributes, RLS, grants and other covered catalog metadata at the observation time. The actual managed DDL environment did not prevent this exact installation or its proof: that closes bounded installation compatibility only, not all vendor-event behavior or all provider-owned contents.

The reviewed source creates both restricted roles NOLOGIN with PASSWORD NULL and inserts only migration-ledger rows. The verification confirms the NOLOGIN catalog baseline; QA did not inspect credentials. TL reports no identity/approval/profile/session seeding, hook/provider activation, Data API/signup/email change, paid resource or deployment. Earlier limitations remain: no recovery drill/current restore-point proof, no tested TLS-backed application connection, no general provider-side-effect guarantee and no future-state monitoring.

**The exact inert staging installation is accepted as completed evidence.** Credential provisioning/LOGIN, actual connections, controlled synthetic bootstrap, application policy/routes and the phone milestone remain separately reviewed work. QA performed only local receipt/source reconciliation: zero tests, installer reruns, browser/provider/database calls, secret access, agents or resources. Only this QA report changes; earlier evidence and canonical QA counts are unchanged.

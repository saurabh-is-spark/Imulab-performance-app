# QA handoff

## Owner response

## QA handoff ;  30 October 2026

### Ownership
QA owns independent contract/access-control testing, CI validation and release evidence; not other agents’ runtime implementation.

QA-owned files are under:
- `tests/security/platform-e1/`
- `tests/security/core03-validation/`
- `docs/release/`

Last QA branch used: `codex/core03-validation-qa`. Earlier work remains on `codex/platform-e1-qa`. TL reports integration at `660278a99d0515951fa9d03fa0fa1422e9299753`; this handoff does not independently re-audit it.

### Accepted work and evidence
- **CORE-03 validation helper, local slice only:** candidate `c72bedf46199dbffe1e68d88f14581afa1ceb1d8`; QA commit `075cd40e760965fe68aa7efeeb8387dc5275089f`. Three independent probes passed: structural schema snapshots, exact 128-node compilation boundary, and optional-field accounting at the 4096-unit work boundary. Owner’s six focused tests were reviewed and reused. No routes adopted; no complete CORE-03 acceptance implied.
- **Parent connection diagnostics, local only:** accepted primary `7d168f55b2345e983e30c31cddcf6ac68c9c9d98` and recovery re-pin `310f6ad03a93a7db2f419edb17220591d7d546dd`. QA acceptance commit: `4b29c358c3ff89b640fdf67fa48da51f0695376a`. Actual pinned-driver reproduction passed with `DRIVER_CONNECTION_TIMEOUT`, unchanged failure semantics and redaction. Original finding remains preserved in `2aaceeef180d36252833eb86227e7b6294d6d68c`.
- **Network observations/proposal review only:** QA commit `603901a4c62ff314596b259f7caf961a41dabaa0`. Saved DNS/TLS observations, initial local failures, held-record hashes and unchanged operation/cleanup limits reconcile. This accepted neither managed execution nor readiness in the user’s Terminal.
- **Earlier managed evidence is narrower:** provider global-signout/A-isolation review `a776790089e0810e1d5a5b4c11553259e01d8cef`; direct database/bootstrap review `eed4e9777db6f115c2bbc6eee07c9232b7b81976`. Neither establishes the managed application journey. Their old permissions are not reusable.

### Unaccepted work and blockers
The managed application-session milestone remains **NOT ACCEPTED**. Run `fe2b156e-4ce0-4d75-bf5b-401107739016` failed with owner-acquisition `ENOTFOUND`, one connection attempt, zero SQL and no application proof. Saved cleanup evidence reconciled: hook disabled, unchanged baseline, zero scoped sessions/connections/locks, restricted roles disabled/expired. Credential-denial/password-clearing checks were **not exercised**, not passed. The approval is consumed.

Later successful credential-free TLS observation does not explain that historical failure, guarantee future connectivity or prove Terminal equivalence. The latest one-run proposal remains **HELD** for specific human permission and fresh readiness.

TL-02 is frozen; Supabase is selected. FE-02 remains held until CORE-07. No reviewed evidence establishes profile persistence or physical-phone capability.

### Next smallest authorised task
No new implementation or execution is authorised by this handoff. Await TL’s next precisely scoped QA assignment. Managed work additionally requires explicit human approval, fresh readiness, exact pins and independent cleanup review.

### Focused commands already used
```sh
CORE03_VALIDATION_ROOT=/Users/christymarshall/.codex/worktrees/core03-request-validation/IMULAB_app node --test tests/security/core03-validation/review-c72bedf.test.mjs
```

```sh
ulimit -S -c 0 && ulimit -H -c 0 && TMPDIR=/private/tmp CORE05_OWNER_DIAGNOSTICS_ROOT=/Users/christymarshall/.codex/worktrees/99f4/IMULAB_app node --test tests/security/platform-e1/review-ac18337-timeout.test.mjs
```

Syntax checks used `node --check`; whitespace checks used `git diff --check`. Nothing was rerun for this handoff.

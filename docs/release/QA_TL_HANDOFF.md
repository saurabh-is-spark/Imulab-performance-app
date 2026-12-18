# QA handoff to Technical Lead

Scope remains QA-01 implementation and QA-02 fixtures. Application baseline `a6f4acf` is preserved; no reset, rebase, merge, runtime edit, branch push or deployment is included. QA changes are confined to `.github/workflows/`, `ops/qa/`, `tests/contracts/`, `tests/security/` and `docs/release/`.

## Shared integration requests

1. Review and integrate `.github/workflows/qa-baseline.yml`. It pins Node 24.13.0/npm 11.6.2 and installs existing locks with lifecycle scripts disabled. Workflow/tool policy review remains with TL; no shared package/config edit is applied here.
2. Keep type/lint/security lanes required and failing until owner fixes and real integration evidence exist. Do not treat the passing fixture lane as a release gate replacement. The `audit` lane is labelled observational.
3. Wire the TL-owned `docs/technical-lead/sprint/check-ownership.mjs` into central CI once accepted sprint documents are on the tested base. Resolve a trusted owner and base/head refs centrally; fetch enough history to resolve them. Do not duplicate the ownership map in QA or accept an untrusted PR-supplied owner. Proposed invocation:

```sh
node docs/technical-lead/sprint/check-ownership.mjs --owner QA --base <approved-application-or-synchronized-base> --head <qa-commit> --worktree <qa-worktree> --committed-only
```

The starting QA branch does not contain the full accepted sprint documentation commit `e13fc78`; importing central documents or silently skipping a missing ownership gate would misrepresent integration. The central script can verify this QA commit read-only from the original checkout using base `a6f4acf`. No change to that script is proposed or applied. After synchronization, TL should choose the appropriate common base so unrelated central-doc additions/deletions are not attributed to QA.

Follow-up at integration `db4b487`: the TL-owned tool's `--worktree` option was independently exercised successfully. `FE01_INTEGRATION_CHECK.md` records the accepted FE-01 fix against a separate clean integration snapshot; the original QA application baseline and its evidence are preserved.

4. Provide a QA test adapter after contract freeze: real session issuance, injectable server time, authoritative session revoke/logout, per-test durable repository reset, grant mutation and side-effect observers. Replace fixture BLOCKED statuses only when exact matrix cases actually run with authorized positive controls. Test code must not forge RequestActor objects to prove authentication.
5. Approve versioned DTO/error adapters centrally. The current user fixture includes legacy `name`/email and the current error is a string; the candidate safe identity DTO uses `displayName`/capabilities and structured errors. Keep legacy compatibility changes explicit. Do not overwrite observed fixtures with desired wire shapes before implementation.

## Review of TL-02 candidate

Reviewed read-only: `docs/technical-lead/sprint/CONTRACTS.md`, candidate `0.1.0-draft.1`, and its 37 policy/transition examples. It remains NOT FROZEN. Hosting, identity and storage decisions remain unverified. This review does not authorize dependent runtime integration.

The candidate already specifies concealed inaccessible-resource 404s, missing/invalid-session 401s, least-privilege capabilities, selector intersection, concrete cross-grant tuple union, explicit cycle selectors, no implicit export permission and reauthorization before idempotent replay. Preserve these distinctions when connecting QA fixtures. A 403 for general capability denial and 404 for inaccessible resource are distinct; route-specific fixtures should select the exact outcome after freeze.

QA proposes 18 additional concrete negative examples in `tests/security/fixtures/tl02-negative-cases.json`. These elaborate existing desired rules rather than claiming implementation acceptance:

| Area | Additional executable examples requested |
|---|---|
| Credentials | Wrong issuer/audience/environment; exact expiry boundary; revoked credential replay after restart; caller-supplied role/actor/capabilities; capability removal while a session remains active |
| Actor classes | Service credential rejected on human APIs; human credential rejected on vendor ingress |
| Grants | Missing/unknown/empty selectors; read without export; activity without cycle; no health access through admin relationship capabilities |
| Revocation | Revoke while AI work is paused; revoke after PDF preparation/open-screen cache; no final publication or cached export after revoke |
| Context | AI body supplies another subject's measurements; server must resolve only authorized stored inputs |
| Review | Valid reviewer capability on the wrong assignment or result revision |
| Projection | Recursive credential/provider-token/raw-payload/private-draft redaction; filtering before pagination/counts; indistinguishable absent versus inaccessible-resource errors |

Each proposed case carries synthetic setup and expected outcomes and remains BLOCKED. Also retain the nine independent consent scenarios in `access-matrix.mjs`, including two coaches/two athletes and marker/system positive controls. For revoke during AI work, TL/CORE should specify the cancellation boundary for work already dispatched; at minimum, no new dispatch after revoke and no unauthorized final projection. No extra vendor activity is authorized by these fixtures.

## Owner dependencies

| Owner/ticket | Required before relevant checks can turn green |
|---|---|
| ATHLETE FE-01 | Remove conditional-hook errors |
| LAB LAB-01 | Remove duplicate panel style and marker-system properties |
| COACH COACH-01 | Resolve missing TrendPoint; relevant warnings remain recorded |
| CORE CORE-01 | Allowlisted credential-free user projections on lookup/list/login |
| CORE CORE-05/CORE-06 | Trusted expiring/revocable sessions and route/resource policy, including global alternatives and admin |
| COACH COACH-03/COACH-04 | Durable independent grants, marker/system filtering, immediate revocation on every read |
| TL TL-02/CORE-07 | Frozen interfaces, trusted client transport, ownership gate and workflow review |
| CORE/WEAR/LAB/ATHLETE | AI context/revocation, cycle consent/revocation, published-only exports and open-screen cache invalidation |

Missing provider methods are assigned by domain in `API_INVENTORY.md`; route registration and provider/DTO glue remain TL edits. No domain runtime fixes are applied by QA.

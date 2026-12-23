# IMULAB evaluation repository

Read docs/claude-handover/MASTER_HANDOVER.md, then the relevant owner handoff in docs/claude-handover/agents/. Use docs/technical-lead/SPRINT_PLAN.md, BACKLOG.md, OWNERSHIP.md and the newest opening of sprint/STATUS.md as the sprint authority.

Baseline: 660278a99d0515951fa9d03fa0fa1422e9299753. Backend decision, 23 December 2026: our own TypeScript and Express API in `imulab-api/` with PostgreSQL in Docker replaces Supabase. Follow docs/product/ACTION_PLAN.md. TL-02 frozen at 8b85aeac9c4516fd1c5d944c69f2667056fc67fb. This is an independent private evaluation copy. Work only on a task branch here. No original-repository push, main merge, production deployment, paid resource, live data, payment, vendor call or messaging is authorised by copying the repository.

Preserve CORE -> QA -> TL ownership and independent acceptance. Do not change frozen semantics silently. The FE-02 hold on CORE-07 ended with the Supabase decision; app sign-in now follows ACTION_PLAN Phase 4. The managed Supabase session was never accepted, and its staging project stays untouched. Historical issued/held approval files are evidence only; they do not grant this environment execution permission. No credentials are supplied. Never run migration, install, recovery or managed operator scripts as a generic setup step.

Next product checkpoint: invited synthetic athlete signs in on a phone, saves their profile to the server, closes/reopens and sees it, logs out, and another account is denied. Local tests and static designs do not prove that journey.

Reuse evidence; run only checks justified by changed behaviour or unresolved risk. Do not reopen the backend decision. Keep Symphony and optional integrations off the phone milestone critical path. Do not claim fixture success as runtime acceptance.

The original QA workflow is preserved as .github/workflows/qa-baseline.yml.disabled to avoid automatic Actions charges in this copy. Restoring it requires a deliberate CI decision. Runtime application files and frozen contracts are unchanged. Selected local design references have been added; their mock prices, clinical ranges and content offers are not approved production facts.

Credentials must be provisioned separately through an approved private mechanism. No secrets in prompts, source, logs, documents or mobile clients. No two tools may mutate the same staging environment concurrently. Keep outputs concise, avoid em dashes, preserve necessary safeguards, and return candidate commits plus focused evidence for TL review.

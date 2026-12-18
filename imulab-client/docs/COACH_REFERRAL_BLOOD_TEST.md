# Coach referral: blood tests only (mock rules)

**Product rule (as implemented in mock data + `mockBackend`):**

- When **Coach A** recruits **Coach B** (`CoachProfile.referredByPartnerId`, `partnerJoinedAt` on B’s profile).
- For **365 days** after B’s `partnerJoinedAt`, each **blood test sale** attributed to B (client linked to B → new panel / commission line) generates:
  - **B**: selling partner line — `source: "blood_test"`, **20%** of panel gross (aligned with dashboard panel revenue model).
  - **A**: referral override — `source: "coach_referral_blood_test"`, **3%** of the **same** blood test gross.
- **Supplements / ESN** care-plan checkout **do not** create referral lines (`source: "esn"` unchanged).

**Idempotency:** Commission lines use `orderId` `blood-{panelId}`; duplicates are skipped.

**Demo seed:** Partner **Cammy (2)** referred **Michael (5)**. Client **Riley (9)** is linked to Michael; panel `p9-riley` produces ledger lines for both Michael and Cammy.

**Production:** Move rates and window to config; enforce recruitment only via signed partner agreement; consider calendar-year vs rolling 365 days in legal copy.

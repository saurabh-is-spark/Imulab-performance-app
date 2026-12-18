# IMULAB — QA & TestFlight checklist

Use this for one structured sweep before external testers. Check **Pass** / **Fail** / **N/A** and note build number + device.

## Environment

- [ ] Build: `____________`  iOS `____`  Android `____`
- [ ] Backend: `mock` / `http` / `hybrid` (note env vars)

---

## Day 1 — Auth

- [ ] Client login success + wrong password message (expect **Invalid email or password**)
- [ ] With API URL wrong / airplane mode: expect **Can't reach IMULAB** (not a credential error)
- [ ] Partner login success + wrong password message
- [ ] Admin login (if in scope)
- [ ] Sign out returns to login; no stale session on tab switch

---

## Day 2 — Wearables

- [ ] Device Health / wearables screen loads; Garmin flow or “not available” is clear
- [ ] No red screen when Health APIs unavailable (simulator / permissions)

---

## Day 3 — Results & sharing

- [ ] Client: results list readable; open panel detail — ranges/values legible on dark theme
- [ ] Client: **Share results** — must read policy before agree; share completes
- [ ] Partner: open shared client — privacy acknowledgement once; scoped markers/panels match consent

---

## Day 4 — Retest & ordering

- [ ] Client: retest calendar → **Order retest** path reaches order screen
- [ ] Order blood test: loading / error / empty catalog states behave
- [ ] Partner: plan review — retest date validation (future dates); reminder preview shows

---

## Day 5 — Stack builder & wellness

- [ ] Partner: recommend plan — data-quality pill when no/partial/heavy OOR data; **no build** when no data
- [ ] Partner: confirm plan screen shows wellness disclaimer
- [ ] Partner: Step 3 notes + **Send** shows wellness confirmation alert
- [ ] Client: stack empty states route to sensible next steps

---

## Day 6 — Checkout & orders

- [ ] Client: accepted plan → **Buy one-off** / **Subscribe** (if eligible) opens browser or handles error
- [ ] Client: **Plans** — “Your supplement orders” lists recent orders after purchase
- [ ] Partner: client results — **Supplement orders** card when orders exist
- [ ] Subscription CTA hidden when stack has non–subscription-eligible lines

---

## Cross-cutting

- [ ] No blocking redbox in Metro during flows above
- [ ] Tab bar only shows MVP destinations
- [ ] External links (checkout, test purchase) return to app without crash

---

## Sign-off

- [ ] Ready for TestFlight: **Yes / No** — Notes: ________________________________

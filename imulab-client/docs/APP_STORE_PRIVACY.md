# App Store privacy labels & policy URLs

Apple and Google ask **what data leaves the device** and **why**. This app touches **health-ish** and **account** data — answer honestly; “data not collected” when you do collect destroys trust and risks rejection.

## URLs in product (update to your live pages)

Defined in code: `lib/support.ts`

| Constant | Default | Action |
|----------|---------|--------|
| `PRIVACY_POLICY_URL` | `https://www.imulab.co/privacy` | Host a real page: what you collect, legal basis, retention, DPO/contact. |
| `TERMS_OF_USE_URL` | `https://www.imulab.co/terms` | Optional but recommended before public launch. |
| `SUPPORT_EMAIL` | `support@imulab.co` | Inbox someone monitors. |

Link the privacy URL from your **website**, **App Store description**, and optionally an in-app **Profile / Legal** row later.

---

## App Store Connect — App Privacy (iOS)

When you create the app record, complete **App Privacy**:

Typical declarations for IMULAB-like apps (adjust to your **actual** backend):

| Data type | Examples | Linked to user? | Used for |
|-----------|----------|-----------------|----------|
| **Health & Fitness** | Blood markers, wearable summaries | Yes | App functionality, analytics (if you use it) |
| **Contact Info** | Email, name | Yes | Account, support |
| **Identifiers** | User ID, device/session if you log it | Yes | App functionality, fraud (if applicable) |
| **Usage Data** | Product interaction if tracked | Optional | Analytics |

If you use **Sentry**, you likely declare **Diagnostics** (crash data) — see Sentry’s own privacy docs.

**Tracking:** If you don’t cross-app track for ads, say **No** to “Do you or your third-party partners track?” unless your analytics qualify as tracking under Apple’s definition.

---

## Google Play — Data safety

Mirror the same honesty in Play Console **Data safety** form. Align with your privacy policy text.

---

## Expo / native disclosures

Permission strings already live in `app.json` (HealthKit, Health Connect, Face ID, photos). Update wording if your **actual** use changes.

---

## Before first public TestFlight / production

- [ ] Privacy policy URL **200 OK** and matches the questionnaire
- [ ] Support email **works**
- [ ] GDPR / UK: controller + DPO details on the policy (you already reference IMULAB addresses in share flow — keep consistent)

*Not legal advice — have counsel review before wide public launch.*

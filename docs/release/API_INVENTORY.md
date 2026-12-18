# QA API inventory

Current application snapshot: `ed91dcdd59e6525d4892ef0ec22870cf6a624561`, including the shared changes introduced by `ac5c491`. Original `a6f4acf` evidence remains in `BASELINE_RESULTS.md`, its committed JSON, and the accepted technical-lead crosswalk/reproducer.

All 63 provider methods are compared with the 37 router signatures. Method outcome and intended backend route presence are separate:

| Method outcome | Count | Meaning |
|---|---:|---|
| routed-unverified | 15 | Route present; no functional/authenticated integration claim |
| missing | 31 | Captured HTTP method/path has no backend implementation |
| disabled-before-http | 4 | Garmin lifecycle throws before HTTP; two intended backend routes exist as 503 holds, two are absent |
| disabled-server | 3 | User lookup/list/roster are permanently rejected with 403 for now |
| demo-only | 1 | Login works only in explicit isolated demo mode; production login is unavailable |
| held-projection | 1 | Wearable insight intentionally strips stale Garmin connection/metrics |
| stub | 6 | Unconditional empty-array responses |
| placeholder | 1 | Generated coach workspace, not persistence |
| noop | 1 | No HTTP request or implemented policy receipt |

The provider makes 58 captured HTTP requests across the representative method cases; four held methods and the no-op make none. There are still 33 missing intended backend method/path combinations: 31 requested ones plus two held Garmin lifecycle paths. Four additional non-Garmin lifecycle branches are captured independently with provider `oura` and remain missing; this is branch coverage, not four extra provider methods or an Oura integration claim.

The real `garminHold.ts`, `wearableProviders.ts` and support module run in the QA VM. Only `fetchWithTimeout` is replaced. Runtime imports are explicitly allowlisted; a new import requires QA review. Representative session/user/list/wearable responses exercise actual normalization instead of returning `{}` for every call.

| Client method | HTTP | Intended fixture path | Route presence | Method outcome |
|---|---|---|---|---|
| authenticate | POST | `/auth/login` | present | demo-only |
| getUserByEmail | GET | `/users/by-email` | present | disabled-server |
| getPanelsByClientId | GET | `/clients/3/panels` | present | routed-unverified |
| getPanelById | GET | `/panels/audit` | present | routed-unverified |
| getPanelForClientById | GET | `/clients/3/panels/audit` | present | routed-unverified |
| getPanelForPartnerById | GET | `/partners/2/panels/audit` | present | routed-unverified |
| getPanelsForPartnerClient | GET | `/partners/2/clients/3/panels` | present | routed-unverified |
| getPanels | GET | `/clients/3/panels` | present | routed-unverified |
| getUsersByRole | GET | `/users` | present | disabled-server |
| updateUserProfilePhoto | PUT | `/users/audit/profile-photo` | missing | missing |
| linkClientToPartnerByIds | POST | `/admin/links` | missing | missing |
| linkClientToPartner | POST | `/clients/link-partner` | missing | missing |
| assignClientToPartner | POST | `/admin/links` | missing | missing |
| getClientsByPartnerId | GET | `/partners/2/clients` | present | disabled-server |
| getPartnerClientInvites | GET | `/partners/2/client-invites` | missing | missing |
| createPartnerClientInvite | POST | `/partners/2/client-invites` | missing | missing |
| getPartnerMetrics | GET | `/partners/2/metrics` | present | routed-unverified |
| createPanelForClient | POST | `/clients/3/panels` | present | routed-unverified |
| getProductsCatalog | GET | `/catalog/products` | present | stub |
| getCarePlansForClient | GET | `/clients/3/care-plans` | present | stub |
| getCarePlansForPartnerClient | GET | `/partners/2/clients/3/care-plans` | present | stub |
| createAutoCarePlanDraft | POST | `/partners/2/clients/3/care-plans/auto-draft` | missing | missing |
| rebuildCarePlanDraftWithAi | POST | `/partners/2/care-plans/audit/ai-rebuild` | missing | missing |
| updatePartnerCarePlanDraft | PATCH | `/partners/2/care-plans/audit` | missing | missing |
| sendCarePlanToClient | POST | `/partners/2/care-plans/audit/send` | missing | missing |
| respondToCarePlan | POST | `/clients/3/care-plans/audit/response` | missing | missing |
| purchaseCarePlanProducts | POST | `/clients/3/care-plans/audit/purchase` | missing | missing |
| getProductOrdersForClient | GET | `/clients/3/product-orders` | present | stub |
| getProductOrdersForPartnerClient | GET | `/partners/2/clients/3/product-orders` | present | stub |
| getPartnerCommissionSummary | GET | `/partners/2/commissions/summary` | missing | missing |
| getPartnerCommissionLedger | GET | `/partners/2/commissions/ledger` | missing | missing |
| getAdminCommissionLedger | GET | `/admin/commissions/ledger` | missing | missing |
| markCommissionsPaid | POST | `/admin/commissions/mark-paid` | missing | missing |
| getPartnerCoachWorkspace | GET | `/partners/2/coach-workspace` | present | placeholder |
| updatePartnerCoachProfile | PATCH | `/partners/2/coach-profile` | missing | missing |
| updatePartnerPayoutBankDetails | PATCH | `/partners/2/payout-bank-details` | missing | missing |
| getPartnerNotifications | GET | `/partners/2/notifications` | missing | missing |
| markPartnerNotificationsRead | POST | `/partners/2/notifications/mark-read` | missing | missing |
| sendAdminEmailBroadcast | POST | `/admin/email-broadcasts` | missing | missing |
| getAdminEmailBroadcasts | GET | `/admin/email-broadcasts` | missing | missing |
| getPartnerDirectoryProfile | GET | `/partners/2/directory-profile` | missing | missing |
| preparePartnerDirectoryProfile | POST | `/partners/2/directory-profile/prepare` | missing | missing |
| getWebsiteDirectoryExport | GET | `/website-directory/export` | missing | missing |
| updatePartnerSubscriptionPlan | PUT | `/partners/2/subscription` | missing | missing |
| getDataSharingConsent | GET | `/clients/3/partners/2/consent` | present | routed-unverified |
| upsertDataSharingConsent | PUT | `/clients/3/partners/2/consent` | missing | missing |
| revokeDataSharingConsent | POST | `/clients/3/partners/2/consent/revoke` | missing | missing |
| sharePanelWithPartner | POST | `/clients/3/panels/audit/share` | missing | missing |
| getAuditEventsForClient | GET | `/clients/3/audit-events` | missing | missing |
| getAuditEventsForPartnerClient | GET | `/partners/2/clients/3/audit-events` | missing | missing |
| getWearableProviders | GET | `/wearables/providers` | present | routed-unverified |
| getWearableProviderFlags | GET | `/wearables/flags` | present | routed-unverified |
| getWearableInsightForClient | GET | `/clients/3/wearables` | present | held-projection |
| connectWearableProviderForClient | POST | `/clients/3/wearables/garmin/connect` | missing | disabled-before-http |
| disconnectWearableProviderForClient | POST | `/clients/3/wearables/garmin/disconnect` | missing | disabled-before-http |
| beginWearableCloudConnection | POST | `/clients/3/wearables/garmin/oauth/start` | present | disabled-before-http |
| completeWearableCloudConnection | POST | `/clients/3/wearables/garmin/oauth/complete` | present | disabled-before-http |
| getWearableSyncStatusesForClient | GET | `/clients/3/wearables/sync-status` | present | routed-unverified |
| getWearableAdminSnapshots | GET | `/admin/wearables/clients` | present | stub |
| getClientAiSummary | POST | `/clients/3/ai/summary` | present | routed-unverified |
| getClientAiRecommendations | POST | `/clients/3/ai/recommendations` | present | routed-unverified |
| getClientAiQaAnswer | POST | `/clients/3/ai/qa` | present | routed-unverified |
| logOnboardingPolicyAcceptance | — | — | — | noop |

No outcome is classified as functional API coverage. A safe 403/503 hold, an empty cycle projection, a demo token or a sanitized provider response is not a trusted actor/resource authorization implementation. The QA-02 matrix retains all 354 cases and all 54 strict anonymous/forged assertions.

The direct cycle route, service callbacks and ingress/reconcile routes remain in the router fixture. Callback/OAuth 503 holds and empty cached-cycle projection are tested separately from CORE-06 policy. The current audit is `tests/security/audit-probe.mjs`; the original script at `tests/security/fixtures/audit-probe.mjs` is unchanged and checked against its original SHA-256.

# IMULAB — existing-file ownership map

Proposed primary editor for every tracked file at audited baseline `a6f4acf` (186 files). No assignment has yet been executed. Each row has exactly one primary editor. All other agents may read but must not edit that file without a scoped reassignment by TL. This inventory covers current files; proposed domain modules and test folders are specified in SPRINT_PLAN.md. Audit documents are TL/QA-owned.

TL files require central integration/review. CORE-owned database/schema changes and any new migrations also require TL review. Shared contract/package/layout changes are never concurrent edits. Domain owners provide patches/specifications for TL to integrate.

## TL — 32 existing files

| Exact file | Primary editor | TL review |
|---|---|---|
| [.gitignore](</Users/christymarshall/Desktop/IMULAB_app/.gitignore>) | TL | Required |
| [imulab-backend/.env.example](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/.env.example>) | TL | Required |
| [imulab-backend/package-lock.json](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/package-lock.json>) | TL | Required |
| [imulab-backend/package.json](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/package.json>) | TL | Required |
| [imulab-backend/src/handlers/panelHandlers.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/handlers/panelHandlers.mjs>) | TL | Required |
| [imulab-backend/src/router.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/router.mjs>) | TL | Required |
| [imulab-client/.env.example](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/.env.example>) | TL | Required |
| [imulab-client/.gitignore](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/.gitignore>) | TL | Required |
| [imulab-client/.vscode/extensions.json](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/.vscode/extensions.json>) | TL | Required |
| [imulab-client/.vscode/settings.json](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/.vscode/settings.json>) | TL | Required |
| [imulab-client/app.config.js](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app.config.js>) | TL | Required |
| [imulab-client/app.json](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app.json>) | TL | Required |
| [imulab-client/app/(protected)/(admin)/_layout.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(admin)/_layout.tsx>) | TL | Required |
| [imulab-client/app/(protected)/(client)/_layout.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/_layout.tsx>) | TL | Required |
| [imulab-client/app/(protected)/(partner)/_layout.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(partner)/_layout.tsx>) | TL | Required |
| [imulab-client/app/(protected)/(partner)/clients/_layout.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(partner)/clients/_layout.tsx>) | TL | Required |
| [imulab-client/app/(protected)/_layout.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/_layout.tsx>) | TL | Required |
| [imulab-client/app/_layout.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/_layout.tsx>) | TL | Required |
| [imulab-client/eas.json](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/eas.json>) | TL | Required |
| [imulab-client/eslint.config.js](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/eslint.config.js>) | TL | Required |
| [imulab-client/lib/mockDb.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/mockDb.ts>) | TL | Required |
| [imulab-client/lib/roleRouting.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/roleRouting.ts>) | TL | Required |
| [imulab-client/lib/types.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/types.ts>) | TL | Required |
| [imulab-client/package-lock.json](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/package-lock.json>) | TL | Required |
| [imulab-client/package.json](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/package.json>) | TL | Required |
| [imulab-client/services/api.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/services/api.ts>) | TL | Required |
| [imulab-client/services/backend.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/services/backend.ts>) | TL | Required |
| [imulab-client/services/contracts.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/services/contracts.ts>) | TL | Required |
| [imulab-client/services/providers/httpBackend.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/services/providers/httpBackend.ts>) | TL | Required |
| [imulab-client/services/providers/hybridBackend.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/services/providers/hybridBackend.ts>) | TL | Required |
| [imulab-client/services/providers/mockBackend.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/services/providers/mockBackend.ts>) | TL | Required |
| [imulab-client/tsconfig.json](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/tsconfig.json>) | TL | Required |

## CORE — 11 existing files

| Exact file | Primary editor | TL review |
|---|---|---|
| [imulab-backend/data/.gitkeep](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/data/.gitkeep>) | CORE | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/claudeClient.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/claudeClient.mjs>) | CORE | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/env.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/env.mjs>) | CORE | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/handlers/authHandlers.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/handlers/authHandlers.mjs>) | CORE | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/http.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/http.mjs>) | CORE | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/lab/db.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/lab/db.mjs>) | CORE | Required |
| [imulab-backend/src/lab/performanceBaselineSeed.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/lab/performanceBaselineSeed.mjs>) | CORE | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/lab/seed.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/lab/seed.mjs>) | CORE | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/server.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/server.mjs>) | CORE | Normal domain PR; shared contracts remain locked |
| [imulab-backend/testClaudeConnection.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/testClaudeConnection.mjs>) | CORE | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(admin)/email-broadcast.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(admin)/email-broadcast.tsx>) | CORE | Normal domain PR; shared contracts remain locked |

## ATHLETE — 55 existing files

| Exact file | Primary editor | TL review |
|---|---|---|
| [imulab-client/app/(auth)/login.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(auth)/login.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(auth)/signup.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(auth)/signup.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/coach-history.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/coach-history.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/coach.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/coach.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/index.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/index.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/onboarding.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/onboarding.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/profile-preview.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/profile-preview.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/profile.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/profile.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/privacy-policy.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/privacy-policy.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/index.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/index.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/assets/images/android-icon-background.png](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/assets/images/android-icon-background.png>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/assets/images/android-icon-foreground.png](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/assets/images/android-icon-foreground.png>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/assets/images/android-icon-monochrome.png](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/assets/images/android-icon-monochrome.png>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/assets/images/favicon.png](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/assets/images/favicon.png>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/assets/images/icon.png](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/assets/images/icon.png>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/assets/images/partial-react-logo.png](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/assets/images/partial-react-logo.png>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/assets/images/react-logo.png](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/assets/images/react-logo.png>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/assets/images/react-logo@2x.png](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/assets/images/react-logo@2x.png>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/assets/images/react-logo@3x.png](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/assets/images/react-logo@3x.png>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/assets/images/splash-icon.png](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/assets/images/splash-icon.png>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/auth/AuthContext.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/auth/AuthContext.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/AnimatedEntrance.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/AnimatedEntrance.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/AnimatedTabIcon.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/AnimatedTabIcon.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/AppErrorBoundary.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/AppErrorBoundary.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/AppLaunchScreen.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/AppLaunchScreen.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/AskJamesHeaderButton.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/AskJamesHeaderButton.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/AuroraBackground.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/AuroraBackground.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/Card.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/Card.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/CinematicHero.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/CinematicHero.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/ClientBackHeaderButton.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/ClientBackHeaderButton.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/EditorialPillTabs.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/EditorialPillTabs.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/FloatingTabBarBackground.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/FloatingTabBarBackground.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/FlowStepper.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/FlowStepper.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/HomeMotionReel.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/HomeMotionReel.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/PremiumTabBar.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/PremiumTabBar.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/PressableScale.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/PressableScale.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/ProductImage.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/ProductImage.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/ScreenScaffold.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/ScreenScaffold.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/SkeletonBlock.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/SkeletonBlock.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/SlidingPillTabBar.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/SlidingPillTabBar.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/DESIGN_UX_PRINCIPLES.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/DESIGN_UX_PRINCIPLES.md>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/NORTH_STAR.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/NORTH_STAR.md>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/apiBaseUrl.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/apiBaseUrl.ts>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/editorialStackOptions.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/editorialStackOptions.tsx>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/openingVideoSource.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/openingVideoSource.ts>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/sentry.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/sentry.ts>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/support.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/support.ts>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/tabBarAnchor.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/tabBarAnchor.ts>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/tabBarStyles.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/tabBarStyles.ts>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/theme.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/theme.ts>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/services/clientOnboarding.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/services/clientOnboarding.ts>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/services/demoProfilePreview.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/services/demoProfilePreview.ts>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/services/jamesHistoryStorage.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/services/jamesHistoryStorage.ts>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/services/nutrition.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/services/nutrition.ts>) | ATHLETE | Normal domain PR; shared contracts remain locked |
| [imulab-client/services/skipClientOnboarding.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/services/skipClientOnboarding.ts>) | ATHLETE | Normal domain PR; shared contracts remain locked |

## LAB — 31 existing files

| Exact file | Primary editor | TL review |
|---|---|---|
| [imulab-backend/src/handlers/labOrderHandlers.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/handlers/labOrderHandlers.mjs>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/handlers/labWebhookHandlers.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/handlers/labWebhookHandlers.mjs>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/lab/adapters/alderley.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/lab/adapters/alderley.mjs>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/lab/adapters/registry.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/lab/adapters/registry.mjs>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/lab/canonical.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/lab/canonical.mjs>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/lab/check.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/lab/check.mjs>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/lab/ids.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/lab/ids.mjs>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/lab/mapToPanel.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/lab/mapToPanel.mjs>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/lab/markerCatalog.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/lab/markerCatalog.mjs>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/lab/upsert.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/lab/upsert.mjs>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/order-blood-test.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/order-blood-test.tsx>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/panel/[id].tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/panel/[id].tsx>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/results.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/results.tsx>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/retest-calendar.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/retest-calendar.tsx>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(partner)/retest-alerts.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(partner)/retest-alerts.tsx>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/panel.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/panel.tsx>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/HealthScoreBadge.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/HealthScoreBadge.tsx>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/MarkerCard.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/MarkerCard.tsx>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/MarkerRangeBar.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/MarkerRangeBar.tsx>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/MarkersImprovementModal.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/MarkersImprovementModal.tsx>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/TrendChart.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/TrendChart.tsx>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/CLINICAL_OVERSIGHT_LEAN.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/CLINICAL_OVERSIGHT_LEAN.md>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/markerInsights.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/markerInsights.ts>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/markerKeys.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/markerKeys.ts>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/markerRange.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/markerRange.ts>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/markerSystems.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/markerSystems.ts>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/markerTrends.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/markerTrends.ts>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/markerValue.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/markerValue.ts>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/panelPdf.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/panelPdf.ts>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/retestCalendar.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/retestCalendar.ts>) | LAB | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/testCatalog.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/testCatalog.ts>) | LAB | Normal domain PR; shared contracts remain locked |

## WEAR — 17 existing files

| Exact file | Primary editor | TL review |
|---|---|---|
| [imulab-backend/src/garmin.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/garmin.mjs>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/handlers/garminAuthHandlers.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/handlers/garminAuthHandlers.mjs>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/handlers/garminWebhookHandlers.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/handlers/garminWebhookHandlers.mjs>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/handlers/wearableHandlers.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/handlers/wearableHandlers.mjs>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/store.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/store.mjs>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-backend/src/workers/garminQueueWorker.mjs](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/src/workers/garminQueueWorker.mjs>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(admin)/wearables.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(admin)/wearables.tsx>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/device-health.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/device-health.tsx>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/garmin-debug.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/garmin-debug.tsx>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/garmin-backend-contract.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/garmin-backend-contract.md>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/garmin-integration-plan.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/garmin-integration-plan.md>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/deviceHealth.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/deviceHealth.ts>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/garminContract.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/garminContract.ts>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/wearableProviders.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/wearableProviders.ts>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-client/services/cycleInsights.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/services/cycleInsights.ts>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-client/services/deviceHealth.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/services/deviceHealth.ts>) | WEAR | Normal domain PR; shared contracts remain locked |
| [imulab-client/services/nativeCycleSync.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/services/nativeCycleSync.ts>) | WEAR | Normal domain PR; shared contracts remain locked |

## COACH — 22 existing files

| Exact file | Primary editor | TL review |
|---|---|---|
| [imulab-client/app/(protected)/(admin)/assign-client.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(admin)/assign-client.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(admin)/index.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(admin)/index.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/consent-center.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/consent-center.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/link-partner.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/link-partner.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/plans.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/plans.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/share-results.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/share-results.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(client)/stack.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(client)/stack.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(partner)/clients/client-results.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(partner)/clients/client-results.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(partner)/clients/index.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(partner)/clients/index.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(partner)/clients/plan-review.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(partner)/clients/plan-review.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(partner)/clients/recommend-plan.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(partner)/clients/recommend-plan.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(partner)/dashboard.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(partner)/dashboard.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(partner)/index.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(partner)/index.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(partner)/settings.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(partner)/settings.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/AuditTimeline.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/AuditTimeline.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/CoachRecruitModal.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/CoachRecruitModal.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/ProgrammeSectionCard.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/ProgrammeSectionCard.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/components/WellnessDisclaimer.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/components/WellnessDisclaimer.tsx>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/DIET_NUTRITION_PLAN_BRAINSTORM.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/DIET_NUTRITION_PLAN_BRAINSTORM.md>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/allergyRisk.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/allergyRisk.ts>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/imulabPulse.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/imulabPulse.ts>) | COACH | Normal domain PR; shared contracts remain locked |
| [imulab-client/services/allergyRiskCheck.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/services/allergyRiskCheck.ts>) | COACH | Normal domain PR; shared contracts remain locked |

## COMMERCE — 8 existing files

| Exact file | Primary editor | TL review |
|---|---|---|
| [imulab-client/app/(protected)/(admin)/payouts.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(admin)/payouts.tsx>) | COMMERCE | Normal domain PR; shared contracts remain locked |
| [imulab-client/app/(protected)/(partner)/products.tsx](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/app/(protected)/(partner)/products.tsx>) | COMMERCE | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/AFFILIATE_GYM_COACH_PROGRAM.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/AFFILIATE_GYM_COACH_PROGRAM.md>) | COMMERCE | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/COACH_REFERRAL_BLOOD_TEST.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/COACH_REFERRAL_BLOOD_TEST.md>) | COMMERCE | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/ORG_ONBOARDING_COACH_VS_GYM.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/ORG_ONBOARDING_COACH_VS_GYM.md>) | COMMERCE | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/PRODUCT_ORDERS_API.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/PRODUCT_ORDERS_API.md>) | COMMERCE | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/currency.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/currency.ts>) | COMMERCE | Normal domain PR; shared contracts remain locked |
| [imulab-client/lib/openExternalCheckout.ts](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/lib/openExternalCheckout.ts>) | COMMERCE | Normal domain PR; shared contracts remain locked |

## EXPERIENCE — 0 existing files

New domain modules only; no existing runtime files to modify.

## QA — 10 existing files

| Exact file | Primary editor | TL review |
|---|---|---|
| [imulab-backend/README.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-backend/README.md>) | QA | Normal domain PR; shared contracts remain locked |
| [imulab-client/MVP_TRACKER.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/MVP_TRACKER.md>) | QA | Normal domain PR; shared contracts remain locked |
| [imulab-client/PARKING_LOT.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/PARKING_LOT.md>) | QA | Normal domain PR; shared contracts remain locked |
| [imulab-client/README.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/README.md>) | QA | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/APP_STORE_PRIVACY.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/APP_STORE_PRIVACY.md>) | QA | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/EAS_PREVIEW_BUILD.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/EAS_PREVIEW_BUILD.md>) | QA | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/HAPPY_PATH_DEMO_SCRIPT.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/HAPPY_PATH_DEMO_SCRIPT.md>) | QA | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/LAUNCH_CONFIDENCE.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/LAUNCH_CONFIDENCE.md>) | QA | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/QA_TESTFLIGHT_CHECKLIST.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/QA_TESTFLIGHT_CHECKLIST.md>) | QA | Normal domain PR; shared contracts remain locked |
| [imulab-client/docs/SENTRY_SETUP.md](</Users/christymarshall/Desktop/IMULAB_app/imulab-client/docs/SENTRY_SETUP.md>) | QA | Normal domain PR; shared contracts remain locked |

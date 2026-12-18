// Documentation-only inventories for the audited checkout.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const directory = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(directory, '../../..');
const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
const coreBackend = new Set(['src/server.mjs','src/env.mjs','src/http.mjs','src/claudeClient.mjs','src/handlers/authHandlers.mjs','src/lab/db.mjs','src/lab/seed.mjs','src/lab/performanceBaselineSeed.mjs','testClaudeConnection.mjs']);
const wearBackend = new Set(['src/garmin.mjs','src/store.mjs','src/handlers/garminAuthHandlers.mjs','src/handlers/garminWebhookHandlers.mjs','src/handlers/wearableHandlers.mjs','src/workers/garminQueueWorker.mjs']);
const labClient = new Set(['lib/panelPdf.ts','lib/testCatalog.ts','lib/retestCalendar.ts','components/MarkerCard.tsx','components/MarkerRangeBar.tsx','components/MarkersImprovementModal.tsx','components/TrendChart.tsx','components/HealthScoreBadge.tsx']);
const coachClient = new Set(['components/AuditTimeline.tsx','components/ProgrammeSectionCard.tsx','components/CoachRecruitModal.tsx','components/WellnessDisclaimer.tsx','lib/imulabPulse.ts','lib/allergyRisk.ts','services/allergyRiskCheck.ts']);
const wearClient = new Set(['services/deviceHealth.ts','services/nativeCycleSync.ts','services/cycleInsights.ts','lib/deviceHealth.ts','lib/wearableProviders.ts','lib/garminContract.ts']);
const tlClient = new Set(['lib/types.ts','lib/mockDb.ts','lib/roleRouting.ts','services/api.ts','services/backend.ts','services/contracts.ts']);
function owner(file) {
  if (!file.startsWith('imulab-')) return 'TL';
  const part = file.slice(file.indexOf('/') + 1);
  if (/^package(-lock)?\.json$/.test(part) || /^\.(env|gitignore|vscode)/.test(part) || /^(app\.config\.js|app\.json|eas\.json|tsconfig\.json|eslint\.config\.js)$/.test(part)) return 'TL';
  if (file.startsWith('imulab-backend/')) {
    if (coreBackend.has(part) || part.startsWith('data/')) return 'CORE';
    if (wearBackend.has(part)) return 'WEAR';
    if (part === 'src/router.mjs' || part === 'src/handlers/panelHandlers.mjs') return 'TL';
    if (part.startsWith('src/lab/') || /src\/handlers\/lab/.test(part)) return 'LAB';
    return 'QA';
  }
  if (part.endsWith('/_layout.tsx') || tlClient.has(part) || part.startsWith('services/providers/')) return 'TL';
  if (labClient.has(part) || part.startsWith('lib/marker')) return 'LAB';
  if (coachClient.has(part)) return 'COACH';
  if (wearClient.has(part)) return 'WEAR';
  if (['lib/openExternalCheckout.ts','lib/currency.ts'].includes(part)) return 'COMMERCE';
  if (part.startsWith('app/(protected)/(client)/')) {
    const route = part.slice('app/(protected)/(client)/'.length);
    if (['results.tsx','panel/[id].tsx','order-blood-test.tsx','retest-calendar.tsx'].includes(route)) return 'LAB';
    if (['link-partner.tsx','consent-center.tsx','share-results.tsx','plans.tsx','stack.tsx'].includes(route)) return 'COACH';
    if (['device-health.tsx','garmin-debug.tsx'].includes(route)) return 'WEAR';
    return 'ATHLETE';
  }
  if (part.startsWith('app/(protected)/(partner)/')) {
    if (part.endsWith('/products.tsx')) return 'COMMERCE';
    if (part.endsWith('/retest-alerts.tsx')) return 'LAB';
    return 'COACH';
  }
  if (part.startsWith('app/(protected)/(admin)/')) {
    if (part.endsWith('/wearables.tsx')) return 'WEAR';
    if (part.endsWith('/payouts.tsx')) return 'COMMERCE';
    if (part.endsWith('/email-broadcast.tsx')) return 'CORE';
    return 'COACH';
  }
  if (part === 'app/(protected)/panel.tsx') return 'LAB';
  if (part.startsWith('docs/')) {
    if (part.includes('garmin-')) return 'WEAR';
    if (/PRODUCT_ORDERS|AFFILIATE|COACH_REFERRAL|ORG_ONBOARDING/.test(part)) return 'COMMERCE';
    if (part.includes('CLINICAL_OVERSIGHT')) return 'LAB';
    if (/DESIGN_UX|NORTH_STAR/.test(part)) return 'ATHLETE';
    if (part.includes('DIET_NUTRITION')) return 'COACH';
    return 'QA';
  }
  if (part.endsWith('.md')) return 'QA';
  return 'ATHLETE';
}
const groups = ['TL','CORE','ATHLETE','LAB','WEAR','COACH','COMMERCE','EXPERIENCE','QA'];
let doc = '# IMULAB — existing-file ownership map\n\nProposed primary editor for every tracked file at audited baseline `a6f4acf` (186 files). No assignment has yet been executed. Each row has exactly one primary editor. All other agents may read but must not edit that file without a scoped reassignment by TL. This inventory covers current files; proposed domain modules and test folders are specified in SPRINT_PLAN.md. Audit documents are TL/QA-owned.\n\nTL files require central integration/review. CORE-owned database/schema changes and any new migrations also require TL review. Shared contract/package/layout changes are never concurrent edits. Domain owners provide patches/specifications for TL to integrate.\n';
for (const group of groups) {
  const owned = files.filter(file => owner(file) === group);
  doc += `\n## ${group} — ${owned.length} existing files\n\n`;
  if (!owned.length) { doc += 'New domain modules only; no existing runtime files to modify.\n'; continue; }
  doc += '| Exact file | Primary editor | TL review |\n|---|---|---|\n';
  for (const file of owned) {
    const review = group === 'TL' || file === 'imulab-backend/src/lab/db.mjs' ? 'Required' : 'Normal domain PR; shared contracts remain locked';
    doc += `| [${file}](<${root}/${file}>) | ${group} | ${review} |\n`;
  }
}
fs.writeFileSync(path.join(directory, '../OWNERSHIP.md'), doc);
const probe = JSON.parse(fs.readFileSync(path.join(directory, 'api-probe-results.json'), 'utf8'));
const stubs = new Set(['getProductsCatalog','getCarePlansForClient','getCarePlansForPartnerClient','getProductOrdersForClient','getProductOrdersForPartnerClient','getWearableAdminSnapshots']);
let crosswalk = '# Client HTTP provider → local backend crosswalk\n\nAudit date: 18 September 2026; baseline `a6f4acf`. The 63 entries are client methods, not distinct endpoint counts. 33 return 404/405 for the expected method/path, one makes no HTTP request, and 29 have a matching route. A route existing is not proof of auth, persistence, useful data or a functioning external integration. Six routed methods below unconditionally return empty arrays; the coach workspace is constructed placeholder data.\n\nGenerated by transpiling the existing provider with a fake transport, then invoking safe backend routes in-process against a temporary synthetic store. Outbound fetch is prohibited. Seven implemented POST paths were identified from source but deliberately not invoked in the inventory. Path IDs below are fixtures. Optional alternate branches of a method are not an exhaustive path inventory. See AUDIT.md for the separate direct Garmin cycle fetch and non-provider lab/webhook routes.\n\n| Client method | Method | Fixture path | Observation |\n|---|---|---|---|\n';
for (const row of probe.routes) {
  let observation = row.classification;
  if (stubs.has(row.name)) observation = 'ROUTED STUB: unconditional empty array';
  if (row.name === 'getPartnerCoachWorkspace') observation = 'ROUTED PLACEHOLDER: generated profile/active starter subscription';
  crosswalk += `| ${row.name} | ${row.method ?? '—'} | ${row.path ? '`' + row.path + '`' : '—'} | ${row.status ? row.status + ': ' : ''}${observation} |\n`;
}
fs.writeFileSync(path.join(directory, 'API_CROSSWALK.md'), crosswalk);
console.log(JSON.stringify({ trackedFiles: files.length, ownership: Object.fromEntries(groups.map(group => [group, files.filter(file => owner(file) === group).length])), methods: probe.routes.length }));

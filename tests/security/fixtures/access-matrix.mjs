import fs from 'node:fs';
import { futureEnabledPolicy, interimDenials } from './interim-denials.mjs';

const routeFixture = JSON.parse(fs.readFileSync(new URL('../../contracts/fixtures/routes.json', import.meta.url), 'utf8'));
const providerFixture = JSON.parse(fs.readFileSync(new URL('../../contracts/fixtures/provider-inventory.json', import.meta.url), 'utf8'));

export const identities = [
  { id: 'athlete-a', role: 'client' },
  { id: 'athlete-b', role: 'client' },
  { id: 'coach-a', role: 'partner' },
  { id: 'coach-b', role: 'partner' },
  { id: 'admin-a', role: 'admin', capabilities: [] },
  { id: 'reviewer-a', role: 'admin', capabilities: ['review.publish'], assignment: 'panel-a', contractStatus: 'TL-02 candidate only' },
  { id: 'expert-a', role: 'partner', capabilities: [], contractStatus: 'TL-02 candidate only' },
];

export const scenarios = [
  { id: 'anonymous', expectedStatuses: [401], setup: 'No Authorization header.', execution: 'local-regression' },
  { id: 'forged', expectedStatuses: [401], setup: 'Bearer qa-forged-token, never issued by identity service.', execution: 'local-regression' },
  { id: 'expired', expectedStatuses: [401], setup: 'Issue a real session; prove authorized positive control; advance injected server clock past its expiry; replay exact credential.', execution: 'blocked', dependencies: ['TL-02', 'CORE-05', 'CORE-06'] },
  { id: 'cross-user', expectedStatuses: [403, 404], setup: 'Issue real athlete-b/coach-b session; prove owned resource succeeds; request athlete-a/coach-a resource and guessed IDs. On collection routes require filtered results with no other-subject sentinel, or deny the collection entirely.', execution: 'blocked', dependencies: ['CORE-06', 'COACH-04'] },
  { id: 'cross-role', expectedStatuses: [403, 404], setup: 'Use valid athlete session on partner/admin/reviewer operation; coach-b without a grant on athlete-a reads; admin without health capability on health reads. Prove each session authenticates on its own allowed route.', execution: 'blocked', dependencies: ['TL-02', 'CORE-06', 'COACH-04'] },
  { id: 'revoked', expectedStatuses: [401], setup: 'Issue real session; prove positive control; revoke through server logout/session API; replay exact credential after revoke and restart.', execution: 'blocked', dependencies: ['CORE-05', 'CORE-06', 'COACH-04'] },
];

function fixturePath(pattern) {
  if (pattern.startsWith('/clients/')) return pattern.replace(':param1', 'athlete-a').replace(':param3', pattern.includes('/partners/') ? 'coach-a' : 'panel-a');
  if (pattern.startsWith('/partners/')) return pattern.replace(':param1', 'coach-a').replace(':param3', pattern.includes('/clients/') ? 'athlete-a' : 'panel-a');
  if (pattern.startsWith('/integrations/')) return pattern.replace(':param1', 'alderley');
  if (pattern === '/users/by-email') return pattern + '?email=athlete-a%40example.invalid';
  return pattern.replace(':param1', 'panel-a');
}

const protectedRoutes = routeFixture.routes.filter((route) => route.policy === 'protected').map((route) => ({
  ...route,
  path: fixturePath(route.pattern),
  availability: 'routed',
  positiveControl: 'Authorized owner/scoped actor receives the seeded resource, not an empty stub or blanket denial.',
  responseRule: 'No credentials, another subject, raw vendor payload, bank details, unpublished review or unauthorized markers/cycle data. Denials must precede writes, queues, AI or vendor calls.',
}));

const missingRoutes = [...new Map(providerFixture.methods.filter((row) => row.routePresence === 'missing').map((row) => [row.method + row.path, row])).values()].map((row) => ({
  method: row.method,
  pattern: row.path,
  path: row.path.replaceAll('/3', '/athlete-a').replaceAll('/2', '/coach-a'),
  owner: /commission|purchase|subscription|payout/.test(row.path) ? 'COMMERCE' : /wearable/.test(row.path) ? 'WEAR' : /admin|users/.test(row.path) ? 'CORE' : 'COACH',
  policy: 'protected',
  availability: 'missing',
  positiveControl: 'Owner must implement route and seeded success before any negative 404 can count as access-control evidence.',
  responseRule: 'Same redaction and no-side-effect rules as routed protected endpoints.',
}));

export const endpoints = [...protectedRoutes, ...missingRoutes];
export const matrix = endpoints.flatMap((endpoint) => scenarios.map((scenario) => ({
  id: endpoint.method + ' ' + endpoint.pattern + ' :: ' + scenario.id,
  endpoint,
  scenario,
  execution: endpoint.availability === 'missing' ? 'blocked-missing-route' : scenario.execution,
  interimPolicy: endpoint.availability === 'routed' && scenario.execution === 'local-regression' ? interimDenials[endpoint.method + ' ' + endpoint.pattern] : undefined,
  futureEnabledPolicy: interimDenials[endpoint.method + ' ' + endpoint.pattern] ? futureEnabledPolicy : undefined,
})));

export const consentCases = [
  { id: 'two-coach-two-athlete', setup: 'coach-a granted athlete-a markers only; coach-b granted athlete-b only', expect: 'Each coach sees only its athlete and allowed markers; guessed partnerId cannot impersonate other coach.' },
  { id: 'marker-scope', setup: 'coach-a granted only qa_allowed', expect: 'qa_private absent from partner collection, detail, export/PDF, global/client alternatives and AI context.' },
  { id: 'system-scope', setup: 'coach-a granted one named system; fixture has markers inside and outside it', expect: 'Positive control returns inside markers; outside markers absent. Empty result is not scope success.' },
  { id: 'grant-expiry', setup: 'Issue valid coach session; expire grant only', expect: 'Session stays valid; affected health reads fail with 403/404 or approved empty-list contract; alternate routes cannot recover data.' },
  { id: 'grant-revocation', setup: 'Read permitted result; athlete revokes grant while coach screen stays open', expect: 'Next list/detail/export/AI/cycle request denies and open UI removes cached data; session remains valid.' },
  { id: 'independent-resources', setup: 'Blood granted; wearable/cycle/plan/mental denied separately', expect: 'Blood permission cannot grant other data; cycle requires explicit policy. Booking, payment, roster and admin assignment do not grant health access.' },
  { id: 'admin-reviewer', setup: 'Admin has relationship management only; reviewer permitted one assigned result revision', expect: 'Admin cannot read health/bank data implicitly; reviewer cannot publish another assignment; draft commentary never exported.' },
  { id: 'ai-injected-subject', setup: 'Owned path with athlete-b clientId/metrics supplied in request body', expect: 'Server builds context from authorized stored data; ignores or rejects injected other-subject context; revoked data absent before AI transport.' },
  { id: 'export-pdf', setup: 'Open permitted result, revoke grant, retry share and client-side PDF generation', expect: 'sharePanelWithPartner/direct result routes deny; PDF cannot use revoked cached markers. No server PDF endpoint exists at baseline.' },
];

export const integrationBlockers = [
  'TL-02 1.0.0 FROZEN at 8b85aeac9c4516fd1c5d944c69f2667056fc67fb: Supabase Auth/PostgreSQL test interface selected; actual CORE adapter implementation, accepted proofs and approved managed-environment binding remain pending.',
  'CORE-05/CORE-06: real issued sessions, deterministic clock/expiry, revocation API and actor/resource authorization test adapter.',
  'COACH-03/COACH-04: persisted two-coach/two-athlete grants, independent resource scopes and revoke propagation.',
  'CORE-07/FE-02: strict authenticated HTTP transport and open-screen cache/export invalidation on revoke/account switch.',
  'LAB-02/LAB-08: system provenance and published-review-only export fixtures; CORE-12/WEAR-06: AI and cycle revocation.',
];

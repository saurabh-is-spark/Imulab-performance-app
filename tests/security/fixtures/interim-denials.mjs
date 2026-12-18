const userLockdown = {
  capability: 'user-directory-locked',
  status: 403,
  body: { error: 'User lookup is unavailable.' },
};
const garminHold = {
  capability: 'garmin-held',
  status: 503,
  body: { error: 'Garmin is unavailable. Partner approval, secure account authorization, and verified data sync are not yet established.' },
};

export const interimDenials = {
  'GET /users': {
    ...userLockdown,
    uniformPaths: ['/users?role=client', '/users?role=admin', '/users?role=qa-missing-role'],
  },
  'GET /users/by-email': {
    ...userLockdown,
    uniformPaths: ['/users/by-email?email=athlete-b%40example.invalid', '/users/by-email?email=qa-missing%40example.invalid', '/users/by-email'],
  },
  'GET /partners/:param1/clients': {
    ...userLockdown,
    uniformPaths: ['/partners/coach-b/clients', '/partners/qa-missing/clients'],
  },
  'POST /clients/:param1/wearables/garmin/oauth/start': {
    ...garminHold,
    uniformPaths: ['/clients/athlete-b/wearables/garmin/oauth/start', '/clients/qa-missing/wearables/garmin/oauth/start'],
  },
  'POST /clients/:param1/wearables/garmin/oauth/complete': {
    ...garminHold,
    uniformPaths: ['/clients/athlete-b/wearables/garmin/oauth/complete', '/clients/qa-missing/wearables/garmin/oauth/complete'],
  },
};

export const futureEnabledPolicy = {
  execution: 'blocked',
  expectedStatuses: [401],
  scenarios: ['anonymous', 'forged', 'expired', 'revoked'],
  prerequisites: ['Accepted implementation of the frozen TL-02 selected adapter', 'CORE-05', 'CORE-06', 'Explicit capability enablement'],
  positiveControl: 'Before enabling these routes, issue a real verified scoped session and prove a seeded authorized request succeeds. Then omit, forge, expire or revoke its credential and require 401 with no private data or effects. A static hold, demo token, empty stub or missing route is not an authorized positive control.',
};

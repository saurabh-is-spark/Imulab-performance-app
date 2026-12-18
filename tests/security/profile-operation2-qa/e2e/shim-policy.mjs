import { stagingTarget as real } from "../../../../imulab-backend/test/core/sessions/profile-operation2/policy.mjs?real";
export * from "../../../../imulab-backend/test/core/sessions/profile-operation2/policy.mjs?real";
export const stagingTarget = new Proxy({ ...real }, { get: (values, key) => globalThis.__QA?.target?.[key] ?? values[key] });
// The probes sit uncommitted in the tree, so the real inspection refuses. Issuing and the clean tree are tested separately on a temporary clone (issuers).
export const inspectSource = () => globalThis.__QA.source;

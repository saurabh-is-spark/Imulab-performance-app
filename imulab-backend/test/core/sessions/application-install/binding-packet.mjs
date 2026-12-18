import { readPrivateInput } from "../../platform-e1/private-input.mjs";
import { exact, fixed, poolOptions, stop } from "./binding-policy.mjs";

export function encodeRestrictedPacket(approvalText, approvalHash, credentials, phase) {
  const payload = Buffer.from(JSON.stringify({ approvalText, approvalHash, phase,
    credentials: { runtime: credentials.runtime.password, operator: credentials.operator.password } }));
  if (payload.length > 65536) { payload.fill(0); stop("APPROVAL_INVALID"); }
  return payload;
}

export async function readRestrictedPacket() {
  const text = await readPrivateInput(3);
  let value; try { value = JSON.parse(text); } catch { stop("APPROVAL_INVALID"); }
  if (!exact(value, ["approvalText", "approvalHash", "phase", "credentials"]) || !["proof", "cleanup-denial"].includes(value.phase) || !exact(value.credentials, ["runtime", "operator"]) ||
      Object.values(value.credentials).some(password => typeof password !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(password)) ||
      value.credentials.runtime === value.credentials.operator) stop("APPROVAL_INVALID");
  return value;
}

export function createRestrictedPools(Pool, approval, credentials) {
  return { runtime: new Pool(poolOptions(approval, fixed.runtimeRole, credentials.runtime)),
    operator: new Pool(poolOptions(approval, fixed.operatorRole, credentials.operator)) };
}

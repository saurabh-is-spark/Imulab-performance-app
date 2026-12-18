import { exact, safeCode, stop } from "./binding-policy.mjs";

export const workerStages = Object.freeze(["HOST_GUARD", "PRIVATE_PACKET", "SOURCE_APPROVAL", "POOL_SETUP",
  "RESTRICTED_PROOF", "ROLE_BIND", "ACQUIRE", "SOCKET_VERIFY", "IDENTITY_QUERY", "IDENTITY_VALIDATE",
  "IDENTITY_EMIT", "LABEL_DIAGNOSTIC", "CLOCK", "OPERATOR_BOOTSTRAP", "EMPTY_POLICY", "PROOF_COMPLETE",
  "CREDENTIAL_DENIAL", "DENIAL_ATTEMPT", "DENIAL_COMPLETE", "POOL_CLOSE"]);
const roles = Object.freeze(["NONE", "RUNTIME", "OPERATOR"]);
const preparation = new Set(["HOST_GUARD", "PRIVATE_PACKET", "SOURCE_APPROVAL", "POOL_SETUP",
  "RESTRICTED_PROOF", "PROOF_COMPLETE", "CREDENTIAL_DENIAL", "DENIAL_COMPLETE"]);
const errors = new Map([
  ...["APPROVAL_INVALID", "APPROVAL_EXPIRED", "SOURCE_MISMATCH", "TARGET_MISMATCH", "DEADLINE",
    "COMMIT_OUTCOME_UNKNOWN", "PROOF_FAILED", "CHILD_FAILED", "CLEANUP_REQUIRED", "AUTHENTICATION_UNAVAILABLE"].map(code => [code, code]),
  ...["CLEAN_STARTUP_REQUIRED", "CORE_DUMPS_NOT_DISABLED"].map(code => [code, "HOST_GUARD"]),
  ...["PRIVATE_DESCRIPTOR_REQUIRED", "PRIVATE_PIPE_REQUIRED", "PRIVATE_INPUT_TIMEOUT", "PRIVATE_INPUT_INVALID",
    "PRIVATE_INPUT_TOO_LARGE"].map(code => [code, "PRIVATE_INPUT"]),
  ...["28P01", "28000", "42501", "57014", "55P03", "40001", "40P01", "08003", "08006", "57P01"].map(code => [code, `SQLSTATE_${code}`]),
  ...["ECONNRESET", "ETIMEDOUT", "ECONNREFUSED", "ENOTFOUND", "EPIPE", "EBADF", "EAGAIN"].map(code => [code, code]),
  ...["CERT_HAS_EXPIRED", "ERR_TLS_CERT_ALTNAME_INVALID", "DEPTH_ZERO_SELF_SIGNED_CERT",
    "UNABLE_TO_VERIFY_LEAF_SIGNATURE", "UNABLE_TO_GET_ISSUER_CERT_LOCALLY"].map(code => [code, "TLS_FAILURE"]),
]);
const errorClasses = new Set(["OTHER", ...errors.values()]);
export const diagnosticClass = error => errors.get(error?.bindingCode) ?? errors.get(error?.operatorCode) ?? errors.get(error?.code) ?? "OTHER";
export const unobservedStep = async (stage, role, action) => action();

function validPoint(value, teardown, failure = false) {
  return value === null || exact(value, failure ? ["stage", "role", "errorClass"] : ["stage", "role"]) &&
    workerStages.includes(value.stage) && roles.includes(value.role) && (value.stage === "POOL_CLOSE") === teardown &&
    preparation.has(value.stage) === (value.role === "NONE") && (!failure || errorClasses.has(value.errorClass));
}

export function validDiagnostics(value) {
  return exact(value, ["work", "teardown"]) && ["work", "teardown"].every(name => {
    const lane = value[name];
    return exact(lane, ["active", "lastCompleted", "failure"]) && validPoint(lane.active, name === "teardown") &&
      validPoint(lane.lastCompleted, name === "teardown") && validPoint(lane.failure, name === "teardown", true);
  });
}

export function createWorkerDiagnostics(emit = () => {}) {
  const lanes = { work: { stack: [], lastCompleted: null, failure: null }, teardown: { stack: [], lastCompleted: null, failure: null } };
  const accept = frame => {
    if (!Array.isArray(frame) || ![3, 4].includes(frame.length)) stop("CHILD_FAILED");
    const [stageIndex, roleIndex, event, errorClass] = frame;
    if (!Number.isInteger(stageIndex) || !Number.isInteger(roleIndex)) stop("CHILD_FAILED");
    const stage = workerStages[stageIndex]; const role = roles[roleIndex]; const teardown = stage === "POOL_CLOSE";
    if (!validPoint({ stage, role }, teardown) || ![0, 1, 2].includes(event) ||
        frame.length !== (event === 2 ? 4 : 3) || event === 2 && !errorClasses.has(errorClass)) stop("CHILD_FAILED");
    const lane = teardown ? lanes.teardown : lanes.work;
    const point = Object.freeze({ stage, role });
    if (event === 0) {
      if (lane.stack.length >= 4 || teardown && lanes.work.stack.length ||
          !teardown && (lanes.teardown.stack.length || lanes.teardown.lastCompleted || lanes.teardown.failure)) stop("CHILD_FAILED");
      lane.stack.push(point);
    } else {
      const current = lane.stack.at(-1);
      if (!current || current.stage !== stage || current.role !== role) stop("CHILD_FAILED");
      lane.stack.pop();
      if (event === 1) lane.lastCompleted = point;
      else lane.failure ??= Object.freeze({ ...point, errorClass });
    }
  };
  const publish = frame => { accept(frame); emit({ diagnostic: frame }); };
  const snapshot = () => Object.fromEntries(Object.entries(lanes).map(([name, lane]) => [name,
    { active: lane.stack.at(-1) ?? null, lastCompleted: lane.lastCompleted, failure: lane.failure }]));
  const step = async (stage, role, action) => {
    const prefix = [workerStages.indexOf(stage), roles.indexOf(role)]; let completed = false;
    try {
      publish([...prefix, 0]);
      const value = await action();
      completed = true; publish([...prefix, 1]); return value;
    } catch (error) {
      if (!completed) try { publish([...prefix, 2, diagnosticClass(error)]); } catch {}
      throw error;
    }
  };
  return Object.freeze({ accept, snapshot, step });
}

export async function diagnosedReply(diagnostics, work, teardown) {
  let proof; let reason;
  try { proof = await work(diagnostics.step); }
  catch (error) { reason = ["COMMIT_OUTCOME_UNKNOWN", "TARGET_MISMATCH", "DEADLINE", "CLEANUP_REQUIRED"].includes(safeCode(error)) ? safeCode(error) : "PROOF_FAILED"; }
  try { await teardown(diagnostics.step); } catch { reason ??= "PROOF_FAILED"; }
  return reason ? { status: "FAILED", reason, diagnostics: diagnostics.snapshot() } :
    { status: "PASSED", proof, poolsClosed: true, diagnostics: diagnostics.snapshot() };
}

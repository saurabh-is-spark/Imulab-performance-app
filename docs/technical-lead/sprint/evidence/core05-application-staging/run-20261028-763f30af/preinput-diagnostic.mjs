import { checkHost, readApprovalBundle } from "/Users/christymarshall/.codex/worktrees/99f4/IMULAB_app/imulab-backend/test/core/platform-e1/launcher.mjs";
import { inspectSource, validate, hash } from "/Users/christymarshall/.codex/worktrees/99f4/IMULAB_app/imulab-backend/test/core/sessions/application-managed/policy.mjs";
const report = { schemaVersion: "core-application-preinput-diagnostic-v1", environmentNames: Object.keys(process.env).sort(), managedCalls: 0, passwordReads: 0, ledgerClaims: 0, stages: [] };
let stage = "HOST_GUARD";
try {
  checkHost(); report.stages.push({stage,passed:true});
  stage="APPROVAL_FILE_READ";
  const text=readApprovalBundle(process.argv[2]);report.stages.push({stage,passed:true});
  stage="SOURCE_INSPECTION";
  const source=inspectSource();report.stages.push({stage,passed:true});
  stage="APPROVAL_VALIDATION";
  validate(text,hash(text),source);report.stages.push({stage,passed:true});
  stage="TERMINAL";
  if(!process.stdin.isTTY || !process.stderr.isTTY)throw Object.assign(new Error(),{operatorCode:"LOCAL_TERMINAL_REQUIRED"});
  report.stages.push({stage,passed:true});
} catch(error) {
  const allowed=["CLEAN_STARTUP_REQUIRED","CORE_DUMPS_NOT_DISABLED","BUNDLE_FILE_INVALID","BUNDLE_FILE_REQUIRED","APPROVAL_INVALID","SOURCE_MISMATCH","LOCAL_TERMINAL_REQUIRED"];
  const c=error?.operatorCode ?? error?.packageCode;
  report.stages.push({stage,passed:false,code:allowed.includes(c)?c:"UNCLASSIFIED_LOCAL_FAILURE"});
}
process.stdout.write(JSON.stringify(report)+"\n");

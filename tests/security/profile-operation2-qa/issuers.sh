#!/bin/zsh
# QA probe: runs issue-approval.mjs and issue-recovery.mjs on a temporary clone with a temporary HOME. Neither contacts anything. The clone is deleted afterwards.
# usage: issuers.sh <repo root> <scratch directory>
REPO=$1; WORK=$(mktemp -d "$2/issuers.XXXXXX"); export HOME=$WORK/home; mkdir -m 700 $HOME
git clone -q "$REPO" $WORK/clone; cp -R "$REPO/imulab-backend/node_modules" $WORK/clone/imulab-backend/node_modules
P=$WORK/clone/imulab-backend/test/core/sessions/profile-operation2; N=/usr/local/bin/node
manifest() { zsh -c "ulimit -S -c 0; ulimit -H -c 0; cd $P; env -i PATH=/usr/bin:/bin $N operator.mjs --manifest"; }
M0=$(manifest); field() { echo $1 | /usr/bin/python3 -c "import json,sys;print(json.load(sys.stdin)['$2'])"; }
PKG=$(field $M0 packageSha256); PIN=$(field $M0 pinsSha256)
echo "clean clone: commit $(field $M0 commit | cut -c1-8) package ${PKG:0:8} pins ${PIN:0:8} files $(field $M0 filesSha256 | cut -c1-8) deps $(field $M0 dependenciesSha256 | cut -c1-8)"
issue() { (cd $P; $N issue-approval.mjs --approved-by qa-local --evidence-sha256 $(printf 1%.0s {1..64}) --observed-at-ms $(($(date +%s)*1000-1000)) --expected-package-sha256 ${1:-$PKG} --expected-pins-sha256 ${2:-$PIN} --hook-enabled ${3:-yes} --baseline-observed yes --safeguards-verified yes --cleanup-ready yes 2>&1 | grep -E 'location|^Error|Error:' | cut -c1-150 | head -1); }
g() { git -C $WORK/clone -c user.name=qa -c user.email=qa@local.invalid "$@"; }
echo "A right values:      $(issue)"
echo "B wrong package:     $(issue $(printf 0%.0s {1..64}))"
echo "C wrong pins:        $(issue $PKG $(printf 0%.0s {1..64}))"
echo "D attestation no:    $(issue $PKG $PIN no)"
echo "--- a commit that only adds a record"
echo record > $WORK/clone/docs/release/qa-local-record.md; g add -A; g commit -qm "record only"
echo "E record commit:     $(issue)"
echo "    manifest: $(manifest | cut -c1-70) files $(field $(manifest) filesSha256 | cut -c1-8)"
echo "--- a commit that changes code neither compared digest covers"
echo "-- weakened" >> $WORK/clone/imulab-backend/test/core/platform-e1/managed-hook-candidate/verify.sql
echo "// changed" >> $WORK/clone/imulab-backend/test/core/sessions/application-install/binding-policy.mjs; g add -A; g commit -qm "says it only adds records"
echo "F install and hook changed: $(issue)"
echo "    files now $(field $(manifest) filesSha256 | cut -c1-8)"
echo "--- an ignored dependency change"
echo "// changed" >> $WORK/clone/imulab-backend/node_modules/jose/dist/webapi/index.js
echo "G jose changed:      $(issue)"
echo "    deps now $(field $(manifest) dependenciesSha256 | cut -c1-8); git status lines: $(g status --porcelain | wc -l | tr -d ' ')"
git -C $WORK/clone checkout -q HEAD~1 -- imulab-backend/test/core; git -C $WORK/clone reset -q; rm -rf $WORK/clone/imulab-backend/node_modules; cp -R "$REPO/imulab-backend/node_modules" $WORK/clone/imulab-backend/node_modules; g add -A; g commit -qm back
echo "--- recovery issuer, against a ledger the real policy.claim writes under the temporary HOME"
cat > $WORK/seed.mjs <<SEED
import { claim, outcome, hash } from "$P/policy.mjs";
const runId = "11111111-2222-4333-8444-555555555555"; const digest = hash("qa-approval");
const claimed = claim({ runId, source: { commit: "a".repeat(40) } }, digest);
const report = { status: "FAILED_RECONCILE" }; outcome(claimed, report);
process.stdout.write(JSON.stringify({ runId, digest, result: hash(JSON.stringify(report)) }));
SEED
S=$($N $WORK/seed.mjs); sleep 3; R=$(field $S runId); D=$(field $S digest); T=$(field $S result)
rec() { (cd $P; $N issue-recovery.mjs --athlete ${1:-b} --approved-by qa-local --observed-by qa-local --observed-at-ms $(($(date +%s)*1000-1000)) --residual-sessions ${2:-1} --primary-run $R --primary-commit $(printf a%.0s {1..40}) --primary-approval-sha256 $D --primary-failure FAILED_RECONCILE --primary-result-sha256 ${3:-$T} --application-state-sha256 $(printf 4%.0s {1..64}) --inventory-sha256 $(printf 5%.0s {1..64}) --settings-sha256 $(printf 6%.0s {1..64}) --child-stopped yes --runtime-contained yes --hook-disabled ${4:-yes} 2>&1 | grep -E '"approval"|^Error: --|recoveryCode: ' | cut -c1-110 | head -1); }
echo "H athlete a:         $(rec a)"
echo "I athlete b:         $(rec b)"
echo "J clean account:     $(rec b 0)"
echo "K wrong result hash: $(rec b 1 $(printf 7%.0s {1..64}))"
echo "L hook attestation:  $(rec b 1 $T no)"
ls -la $HOME/.imulab-profile-operation2-approvals | awk 'NR>1{print $1}' | sort | uniq -c
rm -rf $WORK

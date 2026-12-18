#!/bin/sh
set -eu
umask 077
ulimit -S -c 0
ulimit -H -c 0
cd '/Users/christymarshall/.codex/worktrees/99f4/IMULAB_app'
set -C
set +e
/usr/bin/env -i PATH=/usr/bin:/bin /usr/local/bin/node imulab-backend/test/core/sessions/application-managed/operator.mjs --approval-bundle /Users/christymarshall/Desktop/IMULAB_app/docs/technical-lead/sprint/evidence/core05-application-staging/run-20261028-763f30af/application-approval.json --approval-sha256 edb6b4004f0ec3868dd1161d441ca6500bdc2827dbf5e38bb956b9c7c909f3db > /Users/christymarshall/Desktop/IMULAB_app/docs/technical-lead/sprint/evidence/core05-application-staging/run-20261028-763f30af/result.json
run_exit=$?
set -e
printf '%s\n' "$run_exit" > /Users/christymarshall/Desktop/IMULAB_app/docs/technical-lead/sprint/evidence/core05-application-staging/run-20261028-763f30af/exit-code.txt
printf '\nCheck finished. Do not enter anything else. Reply finished in Codex.\n' >&2
exit "$run_exit"

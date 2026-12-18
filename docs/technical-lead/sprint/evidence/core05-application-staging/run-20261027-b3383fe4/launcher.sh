#!/bin/sh
set -eu
umask 077
ulimit -S -c 0
ulimit -H -c 0
cd '/Users/christymarshall/.codex/worktrees/99f4/IMULAB_app'
set -C
set +e
/usr/local/bin/node imulab-backend/test/core/sessions/application-managed/operator.mjs --approval-bundle /Users/christymarshall/Desktop/IMULAB_app/docs/technical-lead/sprint/evidence/core05-application-staging/run-20261027-b3383fe4/application-approval.json --approval-sha256 fba80d8acb92763b01acda362651cadf3068f6d29f651f0412d239f6f98b93e3 > /Users/christymarshall/Desktop/IMULAB_app/docs/technical-lead/sprint/evidence/core05-application-staging/run-20261027-b3383fe4/result.json
run_exit=$?
set -e
printf '%s\n' "$run_exit" > /Users/christymarshall/Desktop/IMULAB_app/docs/technical-lead/sprint/evidence/core05-application-staging/run-20261027-b3383fe4/exit-code.txt
printf '\nCheck finished. Do not enter anything else. Reply finished in Codex.\n' >&2
exit "$run_exit"

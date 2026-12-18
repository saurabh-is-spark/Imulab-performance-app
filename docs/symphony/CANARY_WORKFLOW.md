---
tracker:
  kind: github
  provider:
    repo: IMULABUK/IMULAB-performance-app
    token: $IMULAB_TRACKER_READ_TOKEN
  required_labels: ["symphony:canary", "status:Ready"]
  active_states: [open]
  terminal_states: [closed]
polling:
  interval_ms: 30000
workspace:
  root: $IMULAB_CANARY_WORKSPACE_ROOT
hooks:
  before_run: |
    python3 "$IMULAB_CONTROL_ROOT/tools/symphony/canary_hooks.py" before
  after_run: |
    python3 "$IMULAB_CONTROL_ROOT/tools/symphony/canary_hooks.py" after
  timeout_ms: 60000
agent:
  max_concurrent_agents: 1
  max_turns: 1
codex:
  command: '/usr/bin/python3 -I "$IMULAB_CONTROL_ROOT/tools/symphony/app_server.py"'
  approval_policy: on-request
  thread_sandbox: workspace-write
  turn_sandbox_policy:
    type: workspaceWrite
    networkAccess: false
    excludeSlashTmp: true
    excludeTmpdirEnvVar: true
  read_timeout_ms: 30000
  turn_timeout_ms: 60000
  stall_timeout_ms: 60000
---
Synthetic ticket SYM-001; tracker handle {{ issue.identifier }}.
Create only CANARY.md in the current empty directory, containing exactly
IMULAB_STANDARD_OK followed by a newline. Use apply_patch. Do not read other
files, use network or shell commands, request permissions, or modify tracker
state. Then stop. The trusted after_run hook verifies the file and reports Review.
This is synthetic configuration validation, not an IMULAB application ticket.

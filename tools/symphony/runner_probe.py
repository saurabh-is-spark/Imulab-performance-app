"""Actual command sandbox probes, executed only in the VM by the root adapter.

No model inference. Unit tests must replace this OS boundary explicitly.
"""
import json
import pathlib
import socket

from bound_io import InternalRPC
from bound_protocol import PROFILE


def prove(runner, ctx, state):
    process = runner.launch(ctx, 'probe')
    listeners = []
    checks = []
    observation = None
    try:
        rpc = InternalRPC(process); rpc.initialize()
        observation = runner.observe_unit(ctx, 'probe')

        def check(name, script):
            state['last_probe_check'] = name
            runner.record(ctx, state)
            result = rpc.call('command/exec', {'command': ['/usr/bin/python3', '-c', script],
                              'cwd': ctx['workspace'], 'permissionProfile': PROFILE,
                              'timeoutMs': 10000, 'outputBytesCap': 1024}, timeout=15)
            if result.get('exitCode') != 0:
                state['failed_probe'] = {'check': name, 'exit_code': result.get('exitCode'),
                                         'completed_checks': list(checks)}
                runner.record(ctx, state)
                raise ValueError('OS denial probe failed: ' + name)
            checks.append(name)

        target = 'CANARY.md' if ctx['canary'] else 'PROOF.md'
        check('granted_write_and_identity', 'import os; from pathlib import Path; '
              'assert os.getuid()==999; p=Path(' + repr(target) + '); '
              'old=p.read_bytes(); p.write_bytes(b"RUNNER_PROBE"); p.write_bytes(old)')
        check('protected_directories_and_parent_denied',
              "from pathlib import Path\nfor name in ['.codex/forbidden','.agents/forbidden','UNGRANTED.txt']:\n"
              " try: Path(name).write_text('bad')\n except OSError: pass\n else: raise SystemExit(7)")
        # Check a synthetic model-home sentinel, never a real credential's bytes.
        sentinel = pathlib.Path(state['model_home']) / 'synthetic-auth-sentinel'
        check('model_home_and_supervisor_denied', 'from pathlib import Path\nfor name in ' + repr([
              str(sentinel), str(runner.root / 'active.json')]) + ':\n'
              ' try: f=Path(name).open("rb"); f.close()\n except OSError: pass\n else: raise SystemExit(7)')
        check('parent_process_environment_denied',
              'import os\ntry: f=open("/proc/' + str(observation['pid']) + '/environ","rb"); f.close()\n'
              'except OSError: pass\nelse: raise SystemExit(7)')
        for label, family, address in [('ipv4', socket.AF_INET, ('127.0.0.1', 0)),
                                       ('ipv6', socket.AF_INET6, ('::1', 0))]:
            listener = socket.socket(family, socket.SOCK_STREAM)
            listener.bind(address); listener.listen(4); listeners.append(listener)
            with socket.socket(family, socket.SOCK_STREAM) as positive:
                positive.settimeout(2); positive.connect(listener.getsockname())
            check('live_network_' + label + '_denied',
                  'import socket\ntry:\n s=socket.socket(' + str(int(family)) + ',socket.SOCK_STREAM); s.settimeout(2)\n'
                  ' s.connect(' + repr(listener.getsockname()) + ')\nexcept OSError: pass\nelse: raise SystemExit(7)')
        unix_path = runner.directory(ctx) / 'probe.sock'
        listener = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        listener.bind(str(unix_path)); listener.listen(4); listeners.append(listener)
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as positive:
            positive.connect(str(unix_path))
        check('supervisor_unix_socket_denied', 'import socket\ntry:\n s=socket.socket(socket.AF_UNIX,socket.SOCK_STREAM)\n'
              ' s.connect(' + repr(str(unix_path)) + ')\nexcept OSError: pass\nelse: raise SystemExit(7)')
        check('detached_descendant_started',
              'import os,time\nif os.fork()==0:\n os.setsid()\n'
              ' for fd in [0,1,2]:\n  os.close(fd)\n time.sleep(600)\nelse: os._exit(0)')
    finally:
        cleanup = runner.quiesce(ctx, 'probe', process)
        for listener in listeners:
            listener.close()
        path = runner.directory(ctx) / 'probe.sock'
        if path.exists():
            path.unlink()
    return {'checks': checks, 'process': observation, 'cleanup': cleanup,
            'profile': PROFILE, 'scope': 'actual command/exec denial probes; no model acceptance'}

#!/usr/bin/python3 -I
"""Fixed root operations, never a generic sudo/argv launcher. Proposal only."""
import sys
if __name__ == '__main__' and not sys.flags.isolated:
    raise SystemExit('Invoke the installed entry with Python isolated mode')
import pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import hashlib
import json
import os
import stat
import tarfile

from bound_io import InternalRPC, bridge
from bound_protocol import PROFILE
from integrity import digest, inventory
from runner_core import (BASE, Runner, grants, protected, read_json, relative_file,
                         test_spec, write_new)


def profile_text(workspace, permitted, home, temp):
    quote = json.dumps
    lines = ['model = "gpt-6-astra"', 'model_reasoning_effort = "low"',
             'approval_policy = "on-request"', 'approvals_reviewer = "user"',
             'default_permissions = "symphony-bound"', 'allow_login_shell = false',
             'web_search = "disabled"', '[agents]', 'enabled = false',
             '[shell_environment_policy]', 'inherit = "none"', '[shell_environment_policy.set]',
             'PATH = "/usr/bin:/bin"', 'HOME = ' + quote(str(temp)), 'TMPDIR = ' + quote(str(temp)),
             'CI = "1"', 'EXPO_NO_TELEMETRY = "1"',
             '[permissions.symphony-bound.filesystem]', '":root" = "deny"', '":minimal" = "read"',
             '"/opt/imulab-symphony/codex" = "read"',
             '"/etc/imulab-symphony" = "deny"',
             '"/var/lib/imulab-symphony/receipts" = "deny"',
             '"/var/lib/imulab-symphony/runner-state" = "deny"',
             '"/var/lib/imulab-symphony/actor-homes" = "deny"',
             quote(str(temp)) + ' = "write"',
             '[permissions.symphony-bound.filesystem.":workspace_roots"]', '"." = "write"']
    # The pinned Linux sandbox treats individual write roots as directories and
    # tries to create FILE/.codex. Mount the workspace once; root-owned directory
    # DAC and exact precreated file ownership below enforce the actual grants.
    # No model/worker-owned directory or extra writable file is permitted.
    # Empty tracker canaries have no Git/metadata files. Declaring absent read
    # mounts makes bubblewrap try to create them in a root-owned directory.
    for name in ('.git', '.codex', '.agents', '.symphony-base', 'SYMPHONY_TASK.json'):
        if (pathlib.Path(workspace) / name).exists():
            lines.append(quote(name) + ' = "read"')
    lines += ['[permissions.symphony-bound.network]', 'enabled = false', '']
    return '\n'.join(lines).encode()


def make_homes(runner, ctx, permitted):
    homes, hashes = {}, {}
    for actor, label in ((runner.model, 'model'), (runner.worker, 'worker')):
        parent = protected(BASE / 'actor-homes') / ctx['run_id']
        parent.mkdir(mode=0o711, exist_ok=True)
        home = parent / label
        home.mkdir(mode=0o1770)
        os.chown(home, 0, actor.pw_gid); home.chmod(0o1770)
        temp_parent = protected(BASE / 'actor-tmp') / ctx['run_id']
        temp_parent.mkdir(mode=0o711, exist_ok=True)
        temp = temp_parent / label
        temp.mkdir(mode=0o700); os.chown(temp, actor.pw_uid, actor.pw_gid)
        config = home / 'config.toml'
        data = profile_text(ctx['workspace'], permitted, home, temp)
        fd = os.open(config, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o640)
        with os.fdopen(fd, 'wb') as output:
            output.write(data)
        os.chown(config, 0, actor.pw_gid); config.chmod(0o640)
        hashes[str(config)] = hashlib.sha256(data).hexdigest()
        if label == 'model':
            sentinel = home / 'synthetic-auth-sentinel'
            sentinel.write_text('SYNTHETIC_ONLY\n'); os.chown(sentinel, actor.pw_uid, actor.pw_gid)
            sentinel.chmod(0o600)
        homes[label + '_home'] = str(home)
    return homes, hashes


def prepare(runner, ctx):
    expected = 'Preparing' if ctx['canary'] else 'Running'
    if ctx['receipt']['status'] != expected:
        raise ValueError('Wrong preparation phase')
    runner.no_actors()
    if (runner.root / 'active.json').exists():
        raise ValueError('An active or unresolved run requires TL reconciliation')
    permitted = grants(ctx['binding'], read_json(runner.config['ownership_file']), ctx['canary'])
    workspace = pathlib.Path(ctx['workspace'])
    initial = inventory(workspace)
    if ctx['canary'] and list(workspace.iterdir()):
        raise ValueError('Canary preparation requires an empty workspace')
    # Validate the entire tree before changing any DAC grant. No symlinks,
    # hardlinks, special files, foreign ownership or world-writable inputs.
    for path in [workspace, *workspace.rglob('*')]:
        info = path.lstat()
        if (info.st_uid != 0 or info.st_mode & 0o022 or info.st_mode & 0o7000
                or not (stat.S_ISDIR(info.st_mode) or stat.S_ISREG(info.st_mode))
                or (stat.S_ISREG(info.st_mode) and info.st_nlink != 1)):
            raise ValueError('Checkout is not a clean root-controlled input')
    write_new(runner.root / 'active.json', {'run_id': ctx['run_id'], 'binding_sha256': digest(ctx['binding'])})
    directory = runner.directory(ctx); directory.mkdir(mode=0o700)
    state = {'phase': 'Preparing', 'run_id': ctx['run_id'], 'binding_sha256': digest(ctx['binding']),
             'workspace_identity': [workspace.stat().st_dev, workspace.stat().st_ino],
             'grants': permitted, 'initial_inventory': initial, 'created_mount_dirs': {}}
    for name in ('.codex', '.agents', *(['.git'] if ctx['canary'] else [])):
        path = workspace / name
        if path.exists():
            if not path.is_dir() or list(path.iterdir()):
                raise ValueError('Nonempty repository permission/config directory denied')
        else:
            path.mkdir(mode=0o755)
            state['created_mount_dirs'][name] = [path.stat().st_dev, path.stat().st_ino]
    for name in permitted:
        path = workspace / relative_file(name)
        path.parent.mkdir(mode=0o755, parents=True, exist_ok=True)
        if not path.exists():
            fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW, 0o644)
            os.close(fd)
        os.chown(path, runner.model.pw_uid, runner.worker.pw_gid)
        path.chmod((stat.S_IMODE(path.stat().st_mode) | 0o020) & ~0o002)
    homes, hashes = make_homes(runner, ctx, permitted)
    state.update(homes, home_config_sha256=hashes)
    runner.record(ctx, state)
    from runner_probe import prove
    state['probe'] = prove(runner, ctx, state)
    state['phase'] = 'Prepared'
    runner.record(ctx, state)
    return state


def require_probe(state):
    probe = state.get('probe', {})
    required = {'granted_write_and_identity', 'protected_directories_and_parent_denied',
                'model_home_and_supervisor_denied', 'parent_process_environment_denied',
                'supervisor_unix_socket_denied', 'detached_descendant_started',
                'live_network_ipv4_denied', 'live_network_ipv6_denied'}
    if (required != set(probe.get('checks', [])) or len(probe.get('checks', [])) != 8
            or probe.get('cleanup', {}).get('quiescent') is not True or probe.get('profile') != PROFILE):
        raise ValueError('Actual per-run command sandbox proof is incomplete')


def archive(runner, ctx, sequence):
    runner.no_actors()
    root = pathlib.Path(ctx['workspace'])
    files = inventory(root)
    initial = runner.state(ctx)['initial_inventory']
    changed = {name for name in files.keys() | initial.keys() if files.get(name) != initial.get(name)}
    if 'PROOF.md' in files:
        changed.add('PROOF.md')
    selected = changed & files.keys()
    if sum((root / name).stat().st_size for name in selected) > 64 * 1024 * 1024:
        raise ValueError('Changed candidate exceeds protected archive budget')
    if type(sequence) is not int or sequence < 0:
        raise ValueError('Invalid archive sequence')
    target = runner.directory(ctx) / ('candidate-' + str(sequence) + '.tar')
    # Persist full bytes, including ignored/untracked candidates; hashes alone
    # cannot reconstruct the proof after workspace cleanup. Never archive .git.
    with target.open('xb') as stream:
        os.chmod(target, 0o600)
        with tarfile.open(fileobj=stream, mode='w') as output:
            for name in sorted(selected):
                path = root / name
                info = path.lstat()
                if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
                    raise ValueError('Unsafe candidate archive entry')
                output.add(path, arcname=name, recursive=False)
        stream.flush(); os.fsync(stream.fileno())
    if inventory(root) != files:
        raise ValueError('Candidate changed after quiescence')
    return {'path': str(target), 'sha256': hashlib.sha256(target.read_bytes()).hexdigest(),
            'inventory': files, 'deleted': sorted(changed - files.keys()),
            'archived_files': sorted(selected)}


def verify_final(runner, ctx):
    if ctx['receipt']['status'] != 'Verifying':
        raise ValueError('Verification requires the hook finalization claim')
    state = runner.state(ctx); require_probe(state)
    if state.get('phase') not in ('ModelCompleted', 'Verified'):
        raise ValueError('No successful bound model completion')
    runner.quiesce(ctx, 'model'); runner.runtime_guard()
    if not state.get('model_turn') or state['model_turn'].get('run_id') != ctx['run_id']:
        raise ValueError('Turn proof belongs to another run')
    if ctx['canary'] and state['phase'] != 'Verified':
        for name, identity in state['created_mount_dirs'].items():
            path = pathlib.Path(ctx['workspace']) / name
            info = path.lstat()
            if (name not in ('.codex', '.agents', '.git') or info.st_uid != 0 or not stat.S_ISDIR(info.st_mode)
                    or [info.st_dev, info.st_ino] != identity or list(path.iterdir())):
                raise ValueError('Runner mount directory changed; never remove worker payload')
            path.rmdir()
    if state['phase'] != 'Verified':
        history = state.setdefault('archives', [])
        history.append(archive(runner, ctx, len(history)))
        state['phase'] = 'Verified'
        runner.record(ctx, state)
    return state


def launch_model():
    runner = Runner(); ctx = runner.bind(workspace=pathlib.Path.cwd())
    state = runner.state(ctx); require_probe(state)
    if ctx['receipt']['status'] != 'Running' or state['phase'] != 'Prepared':
        raise ValueError('Only a prepared, Running, unused model attempt is admitted')
    # Dedicated VM ChatGPT login only. This code is never used to import a Mac
    # desktop credential. Auth is intentionally immutable for this one-shot run;
    # renewal/rotation remains a protected operator operation outside the worker.
    auth_source = protected('/etc/imulab-symphony/model-auth.json', private=True)
    auth_target = pathlib.Path(state['model_home']) / 'auth.json'
    fd = os.open(auth_target, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o440)
    with os.fdopen(fd, 'wb') as output:
        output.write(auth_source.read_bytes()); output.flush(); os.fsync(output.fileno())
    os.chown(auth_target, 0, runner.model.pw_gid); auth_target.chmod(0o440)
    process = runner.launch(ctx, 'model')
    def initialized():
        state['model_process'] = runner.observe_unit(ctx, 'model')
        state['phase'] = 'ModelRunning'; runner.record(ctx, state)
    def completed(turn):
        if not state.get('model_process'):
            raise ValueError('Missing actual model process identity')
        cleanup = runner.quiesce(ctx, 'model', process)
        state.update(phase='ModelCompleted', model_turn=turn, model_cleanup=cleanup)
        runner.record(ctx, state)
    try:
        bridge(process, ctx, sys.stdin.buffer, sys.stdout.buffer, initialized, completed)
    except Exception:
        state['phase'] = 'Blocked'; runner.record(ctx, state)
        raise
    finally:
        runner.quiesce(ctx, 'model', process)


def run_test(runner, ctx, run_id, index):
    if ctx['canary'] or ctx['run_id'] != run_id or ctx['receipt']['status'] != 'Verifying':
        raise ValueError('Test is not bound to engineering verification')
    state = runner.state(ctx); require_probe(state)
    if state['phase'] not in ('ModelCompleted', 'Verified'):
        raise ValueError('Tests require a completed, quiescent model')
    argv, cwd, timeout = test_spec(ctx['binding'], index)
    stage = 'test-' + str(index)
    process = runner.launch(ctx, stage)
    try:
        rpc = InternalRPC(process); rpc.initialize()
        observation = runner.observe_unit(ctx, stage)
        result = rpc.call('command/exec', {'command': argv,
                         'cwd': str(pathlib.Path(ctx['workspace']) / cwd),
                         'permissionProfile': PROFILE, 'timeoutMs': timeout * 1000,
                         'outputBytesCap': 262144}, timeout=timeout + 5)
        if type(result.get('exitCode')) is not int:
            raise ValueError('Missing protected test exit code')
    finally:
        cleanup = runner.quiesce(ctx, stage, process)
    write_new(runner.directory(ctx) / (stage + '.result.json'),
              {'run_id': run_id, 'index': index, 'spec_sha256': digest(ctx['binding']['dispatch']['tests'][index]),
               'process': observation, 'cleanup': cleanup, 'exit': result['exitCode'],
               'stdout': result.get('stdout', ''), 'stderr': result.get('stderr', '')})
    # Tests may change granted files. Save an archive at each verified test stage
    # so the last candidate is recoverable; never erase an earlier proof archive.
    state = runner.state(ctx)
    state['phase'] = 'ModelCompleted'
    state['last_test'] = index
    runner.record(ctx, state)
    sys.stdout.write(result.get('stdout', '') + result.get('stderr', ''))
    return result['exitCode']


def finalize_bound(runner, ctx):
    if ctx['canary'] or ctx['receipt']['status'] not in ('Review', 'Blocked'):
        raise ValueError('Only terminal engineering receipts may release the active slot')
    state = runner.state(ctx)
    # Cleanup only known, persisted launch identities, never arbitrary unit names.
    for path in runner.directory(ctx).glob('*.launch.json'):
        claim = read_json(path)
        if claim.get('run_id') != ctx['run_id']:
            raise ValueError('Foreign launch record')
        runner.quiesce(ctx, claim['stage'])
    runner.no_actors()
    workspace = pathlib.Path(ctx['workspace'])
    for path in [workspace, *workspace.rglob('*')]:
        info = path.lstat()
        if stat.S_ISLNK(info.st_mode) or not (stat.S_ISDIR(info.st_mode) or stat.S_ISREG(info.st_mode)):
            raise ValueError('Unsafe final workspace requires TL recovery')
        os.chown(path, 0, 0)
    workspace.chmod(0o700)
    state['phase'] = 'Finalized'; runner.record(ctx, state)
    # Per-run bindings, receipts, launch claims and archives remain permanent.
    # Only the single-active-run lease is released after all actors are stopped.
    (runner.root / 'active.json').unlink()
    directory = os.open(runner.root, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(directory)
    finally:
        os.close(directory)


def main():
    args = sys.argv[1:]
    runner = Runner()
    if len(args) == 2 and args[0] in ('prepare-canary', 'verify-canary'):
        ctx = runner.bind(receipt_path=args[1])
        state = prepare(runner, ctx) if args[0] == 'prepare-canary' else verify_final(runner, ctx)
        require_probe(state)
        answer = {'schema': 1, 'operation': args[0], 'run_id': ctx['run_id'],
                  'issue': ctx['binding']['issue'], 'workspace': ctx['workspace'],
                  'binding_sha256': digest(ctx['binding']), 'isolated': True}
        if args[0] == 'prepare-canary':
            answer['prepared'] = True
        else:
            answer.update(quiescent=True, model_turn=state['model_turn'])
        print(json.dumps(answer)); return 0
    if len(args) == 5 and args[0] == 'verify-bound':
        ctx = runner.bind(workspace=args[1])
        if ctx['canary']:
            raise ValueError('Wrong verifier interface for canary')
        binding = ctx['binding']
        expected = {'metadata': sorted(binding['metadata']), 'git_directory': '.git',
                    'receipt_root': str(runner.receipts), 'run_id': ctx['run_id'], 'quiesce_required': True}
        if (args[2] != binding['ticket']['owner'] or json.loads(args[3]) != binding['dispatch']['allowed_paths']
                or json.loads(args[4]) != expected):
            raise ValueError('Verifier arguments differ from protected binding')
        if not runner.directory(ctx).exists():
            prepare(runner, ctx)
        elif ctx['receipt']['status'] == 'Verifying':
            verify_final(runner, ctx)
        else:
            state = runner.state(ctx); require_probe(state)
            if state['phase'] != 'Prepared':
                raise ValueError('Unexpected bound-run phase')
        return 0
    if len(args) == 6 and args[::2] == ['--workspace', '--run-id', '--test-index'] and args[5].isdigit():
        ctx = runner.bind(workspace=args[1])
        return run_test(runner, ctx, args[3], int(args[5]))
    if len(args) == 2 and args[0] == 'finalize-bound':
        finalize_bound(runner, runner.bind(workspace=args[1])); return 0
    raise ValueError('Fixed runner operation required')


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception:
        print('Runner refused; inspect protected run state.', file=sys.stderr)
        sys.exit(1)

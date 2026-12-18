#!/usr/bin/env python3
"""Trusted post-run verifier. Tests and worker must be quiescent for final hashing."""
import hashlib
import json
import os
import pathlib
import subprocess
import control
from integrity import METADATA, digest, git, inventory


def fixture_path(path):
    parts = pathlib.PurePosixPath(path).parts
    return path.startswith('docs/') or any(p in {'test', 'tests', 'fixtures'} for p in parts[:-1])


def execute_test(workspace, binding, spec, test_cwd, env):
    """Delegate untrusted tests to the same enforced runner as the coding worker.

    The launcher independently resolves the protected binding and validates that
    this exact test belongs to it. Never fall back to the supervisor identity.
    """
    configured = os.environ.get('IMULAB_RUNNER_TEST')
    if not configured:
        raise ValueError('Isolated test runner is not configured')
    launcher = pathlib.Path(configured)
    if not launcher.is_absolute():
        raise ValueError('Isolated test runner must be an absolute path')
    launcher = launcher.resolve()
    if launcher.is_relative_to(workspace) or not launcher.is_file() or not os.access(launcher, os.X_OK):
        raise ValueError('Trusted isolated test runner is unavailable')
    approved = binding['dispatch']['tests']
    if spec not in approved:
        raise ValueError('Test is not in the protected run binding')
    index = approved.index(spec)
    return subprocess.run(
        [str(launcher), '--workspace', str(workspace), '--run-id', binding['run_id'],
         '--test-index', str(index)],
        cwd=test_cwd, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        timeout=spec.get('timeout', 300) + 10)


def verify(workspace, ticket, dispatch, binding, validate_run):
    cwd = pathlib.Path(workspace).resolve()
    base = dispatch['base']
    ownership = json.loads((control.CANON/'sprint/ownership.json').read_text())
    if hashlib.sha256((control.ROOT/ownership['source']).read_bytes()).hexdigest() != ownership['sourceSha256']:
        raise ValueError('Ownership source drift')
    initial = binding['initial_files']

    def owner(path):
        if path in ownership['existingFiles']:
            return ownership['existingFiles'][path]['owner']
        if path in ownership['newExactFiles']:
            return ownership['newExactFiles'][path]['owner']
        import re
        if re.search(r'(^|/)(migrations?|schema)(/|\.)', path, re.I):
            return None
        if path.endswith('/_layout.tsx'):
            return 'TL'
        matches = [rule for rule in ownership['newPrefixes'] if path.startswith(rule['prefix'])]
        return max(matches, key=lambda rule: len(rule['prefix']))['owner'] if matches else None

    def scan():
        validate_run()
        current = inventory(cwd)  # Includes ignored/untracked files and deletion tombstones.
        changed = {p for p in initial.keys() | current.keys() if initial.get(p) != current.get(p)}
        changed.update(filter(None, git(cwd, 'diff', '--no-renames', '--name-only', '-z', base).split('\0')))
        for path in changed - {'PROOF.md'}:
            if path in METADATA:
                raise ValueError('Protected metadata changed: ' + path)
            if owner(path) != ticket['owner']:
                raise ValueError('Ownership violation ' + path)
            if not any(path == p or (p.endswith('/') and path.startswith(p)) for p in dispatch['allowed_paths']):
                raise ValueError('Path outside ticket grant ' + path)
            if dispatch['phase'] == 'fixtures' and not fixture_path(path):
                raise ValueError('Fixture phase cannot modify runtime path ' + path)
        if any(p.startswith(('imulab-client/', 'imulab-backend/')) for p in changed):
            groups = {test.get('gate') for test in dispatch['tests']}
            if not {'typecheck', 'lint', 'backend-syntax', 'lab', 'domain'} <= groups:
                raise ValueError('Required baseline/domain test groups missing')
        proof = (cwd/'PROOF.md').read_bytes()
        if 'STATUS: Review' not in proof.decode():
            raise ValueError('Final proof did not request review')
        return current, changed - METADATA - {'PROOF.md'}, proof

    before, _, _ = scan()
    runs = []
    env = {k: v for k, v in os.environ.items() if k in ['PATH', 'HOME', 'LANG', 'TMPDIR']}
    env.update({'CI': '1', 'EXPO_NO_TELEMETRY': '1'})
    failure = None
    for spec in dispatch['tests']:
        test_cwd = (cwd/spec.get('cwd', '.')).resolve()
        if not test_cwd.is_relative_to(cwd):
            raise ValueError('Test cwd escape')
        argv = spec['argv']
        if not isinstance(argv, list) or not argv or not all(isinstance(x, str) for x in argv):
            raise ValueError('Tests must be argv arrays')
        try:
            result = execute_test(cwd, binding, spec, test_cwd, env)
            runs.append({'argv': argv, 'cwd': str(test_cwd.relative_to(cwd)),
                         'exit': result.returncode, 'output': result.stdout.decode(errors='replace')})
            if result.returncode:
                failure = 'Required test failed: ' + repr(argv)
                break
        except (OSError, subprocess.TimeoutExpired) as error:
            failure = 'Required test failed: ' + str(error)
            break
    # Always revalidate identity, every final path and final proof after executing tests.
    final, changed, proof = scan()
    if failure:
        raise ValueError(failure)
    patch = subprocess.check_output(['git', 'diff', '--binary', base], cwd=cwd)
    final_files = {}
    for path in sorted(changed):
        if path not in final:
            final_files[path] = {'state': 'deleted', 'before': initial.get(path)}
        else:
            final_files[path] = {'state': 'modified' if path in initial else 'added', **final[path]}
    validate_run()
    if inventory(cwd) != final:
        raise ValueError('Workspace changed during final verification; runner must quiesce processes')
    return {'status': 'Review', 'ticket': ticket['id'], 'base': base,
            'head': git(cwd, 'rev-parse', 'HEAD').strip(), 'phase': dispatch['phase'],
            'review_scope': dispatch['completion_target'], 'parent_complete': False,
            'bounded_scope': dispatch['bounded_scope'], 'changed_paths': sorted(changed),
            'final_files': final_files, 'final_inventory_sha256': digest(final),
            'test_changed_paths': sorted(p for p in before.keys() | final.keys() if before.get(p) != final.get(p)),
            'tracked_patch_sha256': hashlib.sha256(patch).hexdigest(),
            'proof_sha256': hashlib.sha256(proof).hexdigest(), 'tests': runs,
            'note': 'Review covers this bound phase/scope only. TL alone accepts parent completion/integration.'}

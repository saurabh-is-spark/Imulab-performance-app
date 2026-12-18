#!/usr/bin/env python3
"""One synthetic canary attempt, invoked only by the protected supervisor.

The external runner must enforce isolation and attest the actual model turn.
The Python checks and mocked unit tests cannot prove OS isolation themselves.
"""
import hashlib
import json
import os
import pathlib
import re
import stat
import subprocess
import sys
import uuid
from urllib.parse import quote

from control import GitHub, REPO, STATES
from integrity import digest, write_exclusive, write_receipt

MARKER = b'IMULAB_STANDARD_OK\n'


def canonical(value):
    path = pathlib.Path(value)
    if not path.is_absolute() or path != path.resolve():
        raise ValueError('Expected an absolute canonical path without symlinks')
    return path


def read_protected(path):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, 'rb') as stream:
        info = os.fstat(stream.fileno())
        if (not stat.S_ISREG(info.st_mode) or info.st_nlink != 1
                or info.st_uid != os.geteuid() or info.st_mode & 0o077):
            raise ValueError('Expected a private, supervisor-owned regular receipt')
        data = stream.read(65537)
    if len(data) > 65536:
        raise ValueError('Receipt exceeds size limit')
    value = json.loads(data)
    if not isinstance(value, dict):
        raise ValueError('Expected receipt object')
    return value


def context():
    number_text = os.environ['IMULAB_CANARY_ISSUE_NUMBER']
    if not re.fullmatch(r'[1-9][0-9]*', number_text):
        raise ValueError('Invalid canary issue number')
    workspace = pathlib.Path.cwd()
    root = canonical(os.environ['IMULAB_CANARY_WORKSPACE_ROOT'])
    if workspace.parent != root or workspace.name != 'GH-' + number_text:
        raise ValueError('Not the sole approved canary workspace')
    receipt = canonical(os.environ['IMULAB_CANARY_RECEIPT'])
    if receipt.is_relative_to(root):
        raise ValueError('Receipt must be outside every worker workspace')
    parent = receipt.parent.stat()
    if (not stat.S_ISDIR(parent.st_mode) or parent.st_uid != os.geteuid()
            or parent.st_mode & 0o077):
        raise ValueError('Receipt directory must be supervisor-owned and private (0700)')
    info = workspace.stat()
    return {'issue': int(number_text), 'workspace': str(workspace),
            'workspace_device': info.st_dev, 'workspace_inode': info.st_ino,
            'receipt': str(receipt)}, workspace, receipt


def runner_identity(binding):
    runner = canonical(binding.get('runner') or '')
    if runner.is_relative_to(pathlib.Path(binding['workspace']).parent):
        raise ValueError('Runner cannot be in a worker workspace')
    info = runner.stat()
    parent = runner.parent.stat()
    if (not stat.S_ISREG(info.st_mode) or info.st_nlink != 1
            or info.st_uid != os.geteuid() or info.st_mode & 0o022
            or parent.st_uid != os.geteuid() or parent.st_mode & 0o022
            or not os.access(runner, os.X_OK)):
        raise ValueError('Runner must be a protected supervisor executable')
    return hashlib.sha256(runner.read_bytes()).hexdigest()


def run_adapter(operation, binding, receipt, pinned_hash=None):
    """Fixed operation + protected receipt only; never arbitrary elevated argv."""
    if operation not in ('prepare-canary', 'verify-canary'):
        raise ValueError('Unknown runner operation')
    current_hash = runner_identity(binding)
    if pinned_hash is not None and current_hash != pinned_hash:
        raise ValueError('Runner changed during canary')
    # Drop tracker credentials and all ambient worker/Python environment.
    # The installed adapter obtains trusted settings from its own protected files.
    result = subprocess.run(
        [binding['runner'], operation, str(receipt)],
        cwd=receipt.parent, env={'PATH': '/usr/bin:/bin', 'LANG': 'C.UTF-8'},
        stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        timeout=40, check=True, start_new_session=True,
    )
    if len(result.stdout) > 65536:
        raise ValueError('Runner response exceeds size limit')
    response = json.loads(result.stdout)
    expected = {'schema': 1, 'operation': operation, 'run_id': binding['run_id'],
                'issue': binding['issue'], 'workspace': binding['workspace'],
                'binding_sha256': digest(binding)}
    if not isinstance(response, dict) or any(response.get(k) != v for k, v in expected.items()):
        raise ValueError('Runner evidence is not bound to this attempt')
    if response.get('isolated') is not True:
        raise ValueError('Runner did not verify isolation')
    evidence = dict(expected, isolated=True, runner_sha256=current_hash)
    if operation == 'prepare-canary':
        if response.get('prepared') is not True:
            raise ValueError('Runner did not prepare the canary')
        evidence['prepared'] = True
    else:
        turn = response.get('model_turn')
        if (response.get('quiescent') is not True or not isinstance(turn, dict)
                or turn.get('run_id') != binding['run_id'] or turn.get('status') != 'completed'
                or turn.get('source') != 'trusted-app-server'
                or not all(isinstance(turn.get(k), str) and 0 < len(turn[k]) <= 256
                           for k in ('thread_id', 'turn_id'))):
            raise ValueError('No bound successful model turn or quiescence proof')
        evidence.update(quiescent=True, model_turn={k: turn[k] for k in
                        ('run_id', 'status', 'source', 'thread_id', 'turn_id')})
    return evidence


def exact_canary(workspace):
    if sorted(p.name for p in workspace.iterdir()) != ['CANARY.md']:
        raise ValueError('Canary must contain exactly one file')
    # O_NONBLOCK prevents FIFO hangs; O_NOFOLLOW + fstat rejects symlinks,
    # hardlinks, directories and other nonregular entries before reading bytes.
    fd = os.open(workspace / 'CANARY.md', os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, 'rb') as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
            raise ValueError('Canary must be a regular file with no links')
        if stream.read(len(MARKER) + 1) != MARKER:
            raise ValueError('Canary content mismatch')
    return hashlib.sha256(MARKER).hexdigest()


def publish(result):
    """Change only owned status labels; never replace the issue's label set."""
    api = GitHub('IMULAB_TRACKER_WRITE_TOKEN')
    endpoint = f'/repos/{REPO}/issues/{result["issue"]}'
    issue = api.request('GET', endpoint)
    labels = {item['name'] for item in issue['labels']}
    target = 'status:' + result['status']
    api.request('POST', endpoint + '/labels', {'labels': [target]})
    owned_statuses = {'status:' + state for state in STATES}
    for label in sorted((labels & owned_statuses) - {target}):
        api.request('DELETE', endpoint + '/labels/' + quote(label, safe=''))
    body = {'status': result['status'], 'issue': result['issue'], 'run_id': result['run_id']}
    for key in ('reason', 'proof'):
        if key in result:
            body[key] = result[key]
    api.request('POST', endpoint + '/comments',
                {'body': 'Synthetic Symphony canary result: ' + json.dumps(body)})


def finish(receipt, result):
    result['publication'] = 'pending'
    write_receipt(receipt, result)
    # A failed tracker write never permits another model run. TL reconciles
    # publication from the terminal receipt, without replaying the hook.
    publish(result)
    result['publication'] = 'complete'
    write_receipt(receipt, result)


def before(identity, workspace, receipt):
    binding_path = receipt.with_name(receipt.name + '.binding.json')
    if receipt.exists() or binding_path.exists():
        raise ValueError('Canary already attempted; explicit TL reset required')
    issue = GitHub('IMULAB_TRACKER_READ_TOKEN').request(
        'GET', f'/repos/{REPO}/issues/{identity["issue"]}')
    labels = {item['name'] for item in issue['labels']}
    if (issue['state'] != 'open' or 'symphony:canary' not in labels
            or labels & {'status:' + state for state in STATES} != {'status:Ready'}):
        raise ValueError('Canary issue not admitted')
    if list(workspace.iterdir()):
        raise ValueError('Canary workspace must be empty')
    binding = dict(identity, schema=1, run_id=uuid.uuid4().hex,
                   runner=os.environ.get('IMULAB_CANARY_RUNNER'))
    # Reserve the binding exactly once, before any runner operation/model launch.
    write_exclusive(binding_path, binding)
    result = dict(identity, run_id=binding['run_id'], binding_sha256=digest(binding), status='Preparing')
    write_exclusive(receipt, result)
    try:
        result['prepare_evidence'] = run_adapter('prepare-canary', binding, receipt)
        result['status'] = 'Running'
        write_receipt(receipt, result)
    except (ValueError, OSError, subprocess.SubprocessError):
        result.update(status='Blocked', reason='Canary runner preparation failed')
        finish(receipt, result)
        raise ValueError(result['reason']) from None


def after(identity, workspace, receipt):
    binding = read_protected(receipt.with_name(receipt.name + '.binding.json'))
    result = read_protected(receipt)
    run_id = binding.get('run_id')
    if (binding.get('schema') != 1 or not isinstance(run_id, str)
            or not re.fullmatch(r'[a-f0-9]{32}', run_id)
            or any(binding.get(k) != v for k, v in identity.items())
            or any(result.get(k) != v for k, v in identity.items())
            or result.get('run_id') != run_id or result.get('binding_sha256') != digest(binding)):
        raise ValueError('Protected canary binding mismatch')
    if result.get('status') != 'Running':
        raise ValueError('Canary must have prior Running state; finalized runs cannot replay')
    # This persistent exclusive claim also prevents concurrent finalizers and
    # retries after a crash, including before the Verifying receipt is written.
    write_exclusive(receipt.with_name(receipt.name + '.finalizing.json'),
                    {'run_id': run_id, 'binding_sha256': digest(binding)})
    result['status'] = 'Verifying'
    write_receipt(receipt, result)
    try:
        prepared = result.get('prepare_evidence')
        if (not isinstance(prepared, dict) or prepared.get('run_id') != run_id
                or prepared.get('prepared') is not True
                or prepared.get('binding_sha256') != digest(binding)
                or not isinstance(prepared.get('runner_sha256'), str)
                or not re.fullmatch(r'[a-f0-9]{64}', prepared['runner_sha256'])):
            raise ValueError('Missing bound runner preparation')
        # Stop/reap every possible writer before reading canary bytes.
        result['verify_evidence'] = run_adapter(
            'verify-canary', binding, receipt, prepared['runner_sha256'])
        result['proof'] = {'file': 'CANARY.md', 'sha256': exact_canary(workspace),
                           'model_turn': result['verify_evidence']['model_turn']}
        result['status'] = 'Review'
    except (ValueError, OSError, subprocess.SubprocessError):
        result.update(status='Blocked', reason='Canary runner, completed turn, or content verification failed')
    finish(receipt, result)
    if result['status'] != 'Review':
        raise ValueError(result['reason'])


def main():
    if len(sys.argv) != 2 or sys.argv[1] not in ('before', 'after'):
        raise ValueError('Expected before or after')
    (before if sys.argv[1] == 'before' else after)(*context())


if __name__ == '__main__':
    main()

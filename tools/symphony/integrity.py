"""Trusted Git, filesystem and supervisor run identity checks. No tracker writes."""
import hashlib
import json
import os
import pathlib
import re
import stat
import subprocess
import uuid

SHA = re.compile(r'[0-9a-f]{40}')
METADATA = {'.symphony-base', 'SYMPHONY_TASK.json'}


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


def git(cwd, *args):
    env = {k: v for k, v in os.environ.items() if not k.startswith('GIT_')}
    env['GIT_NO_REPLACE_OBJECTS'] = '1'
    return subprocess.check_output(['git', '-c', 'core.hooksPath=/dev/null', *args], cwd=cwd, env=env).decode()


def inventory(root):
    """Hash every regular file, including ignored files; never follow symlinks."""
    root = pathlib.Path(root).resolve()
    files = {}
    for directory, dirs, names in os.walk(root, followlinks=False):
        if pathlib.Path(directory) == root and '.git' in dirs:
            dirs.remove('.git')
        for name in dirs + names:
            target = pathlib.Path(directory) / name
            info = target.lstat()
            path = target.relative_to(root).as_posix()
            if stat.S_ISLNK(info.st_mode):
                raise ValueError('Symlink forbidden: ' + path)
            if stat.S_ISDIR(info.st_mode):
                continue
            if not stat.S_ISREG(info.st_mode):
                raise ValueError('Nonregular file forbidden: ' + path)
            files[path] = {'sha256': hashlib.sha256(target.read_bytes()).hexdigest(),
                           'mode': stat.S_IMODE(info.st_mode)}
    return files


def resolve_commit(mirror, commit):
    if not isinstance(commit, str) or not SHA.fullmatch(commit):
        raise ValueError('Expected full commit SHA')
    actual = git(mirror, 'rev-parse', '--verify', '--end-of-options', commit + '^{commit}').strip()
    if actual != commit:
        raise ValueError('Commit identity mismatch')
    return actual


def validate_ancestry(ticket, settings, mirror):
    dispatch = settings['dispatch'][ticket['id']]
    base = resolve_commit(mirror, dispatch['base'])
    required = [('Wave-1', settings['wave1_integration']['commit'])]
    dependencies = ticket['dependencies'] if dispatch['phase'] == 'implementation' else dispatch['fixture_dependencies']
    required += [(dep, settings['accepted'][dep]['commit']) for dep in dependencies]
    if dispatch['phase'] == 'implementation':
        required.append(('TL-02 freeze', settings['tl02_freeze']['commit']))
    for label, commit in required:
        resolve_commit(mirror, commit)
        try:
            git(mirror, 'merge-base', '--is-ancestor', commit, base)
        except subprocess.CalledProcessError as error:
            raise ValueError(label + ' commit is not an ancestor of dispatch.base') from error


def branch_for(ticket):
    return 'codex/symphony/' + ticket['id'].lower()


def validate_checkout(workspace, ticket, dispatch, clean=False):
    cwd = pathlib.Path(workspace).resolve()
    if not (cwd / '.git').is_dir() or (cwd / '.git').is_symlink():
        raise ValueError('Expected isolated clone with local Git directory')
    if pathlib.Path(git(cwd, 'rev-parse', '--show-toplevel').strip()).resolve() != cwd:
        raise ValueError('Wrong Git workspace')
    if pathlib.Path(git(cwd, 'rev-parse', '--absolute-git-dir').strip()).resolve() != cwd / '.git':
        raise ValueError('Shared/external Git directory forbidden')
    if git(cwd, 'rev-parse', 'HEAD').strip() != dispatch['base']:
        raise ValueError('Actual HEAD must equal dispatch.base; do not commit or reset')
    if git(cwd, 'branch', '--show-current').strip() != branch_for(ticket):
        raise ValueError('Unexpected branch')
    if git(cwd, 'remote').strip():
        raise ValueError('Unexpected remote')
    if clean:
        if git(cwd, 'status', '--porcelain', '--untracked-files=all').strip():
            raise ValueError('First run requires a clean checkout')
        files = inventory(cwd)
        ignored = git(cwd, 'ls-files', '--others', '--ignored', '--exclude-standard', '-z').split('\0')
        extra = {p: files[p] for p in ignored if p}
        if extra and digest(extra) != dispatch.get('preinstalled_inputs_sha256'):
            raise ValueError('Unreviewed ignored/preinstalled files')


def workspace_identity(workspace, workspace_root):
    raw = pathlib.Path(workspace).absolute()
    cwd = raw.resolve()
    root = pathlib.Path(workspace_root).resolve()
    if raw != cwd or cwd.parent != root or not re.fullmatch(r'GH-[1-9][0-9]*', cwd.name):
        raise ValueError('Unexpected workspace identity')
    return cwd, int(cwd.name[3:])


def protected_root(receipts, workspace):
    raw = pathlib.Path(receipts).absolute()
    root = raw.resolve()
    if raw != root or root.is_relative_to(pathlib.Path(workspace).resolve()):
        raise ValueError('Receipt root must be protected outside the workspace')
    return root


def write_exclusive(path, value):
    data = json.dumps(value, indent=2) + '\n'
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, 'w') as stream:
        stream.write(data)


def write_receipt(path, value):
    if path.is_symlink():
        raise ValueError('Receipt symlink forbidden')
    temp = path.with_name(path.name + '.' + uuid.uuid4().hex + '.tmp')
    write_exclusive(temp, value)
    os.replace(temp, path)


def bind_run(workspace, workspace_root, receipts, ticket, dispatch, artifact_hashes):
    cwd, issue_number = workspace_identity(workspace, workspace_root)
    root = protected_root(receipts, cwd)
    bindings = root / 'bindings'
    bindings.mkdir(mode=0o700, parents=True, exist_ok=True)
    if bindings.is_symlink():
        raise ValueError('Binding directory symlink forbidden')
    run_id = uuid.uuid4().hex
    context = {'run_id': run_id, 'issue_number': issue_number, 'ticket': ticket, 'dispatch': dispatch}
    metadata = {'.symphony-base': dispatch['base'] + '\n',
                'SYMPHONY_TASK.json': json.dumps(context, indent=2) + '\n'}
    for name, content in metadata.items():
        target = cwd / name
        with target.open('x') as stream:
            stream.write(content)
        target.chmod(0o444)  # Advisory only; runner verifier must prove OS write denials.
    binding = {'run_id': run_id, 'issue_number': issue_number, 'ticket_id': ticket['id'],
               'workspace': str(cwd), 'base': dispatch['base'], 'branch': branch_for(ticket),
               'ticket': ticket, 'dispatch': dispatch, 'artifact_hashes': artifact_hashes,
               'metadata': metadata, 'initial_files': inventory(cwd)}
    path = bindings / (cwd.name + '.json')
    receipt_path = root / (ticket['id'] + '.json')
    if receipt_path.exists():
        raise ValueError('Previous attempt exists; explicit TL rework required')
    write_exclusive(path, binding)
    receipt = {'status': 'Running', 'ticket': ticket['id'], 'run_id': run_id,
               'issue_number': issue_number, 'workspace': str(cwd), 'base': dispatch['base'],
               'binding_sha256': digest(binding)}
    write_exclusive(receipt_path, receipt)
    return path, receipt_path, binding


def load_binding(workspace, workspace_root, receipts):
    """Select solely by supervisor root + verified GH directory, never worker metadata."""
    cwd, number = workspace_identity(workspace, workspace_root)
    root = protected_root(receipts, cwd)
    path = root / 'bindings' / (cwd.name + '.json')
    if path.is_symlink() or path.parent.is_symlink():
        raise ValueError('Binding symlink forbidden')
    binding = json.loads(path.read_text())
    ticket_id = binding.get('ticket_id', '')
    if not re.fullmatch(r'[A-Z]+-[0-9]+', ticket_id):
        raise ValueError('Invalid bound ticket')
    receipt_path = root / (ticket_id + '.json')
    if receipt_path.is_symlink():
        raise ValueError('Receipt symlink forbidden')
    receipt = json.loads(receipt_path.read_text())
    expected = {'ticket': ticket_id, 'run_id': binding['run_id'], 'issue_number': number,
                'workspace': str(cwd), 'base': binding['base'], 'binding_sha256': digest(binding)}
    if any(receipt.get(k) != v for k, v in expected.items()):
        raise ValueError('Receipt/run binding mismatch')
    if binding['workspace'] != str(cwd) or binding['issue_number'] != number:
        raise ValueError('Binding belongs to another workspace or issue')
    if binding['ticket']['id'] != ticket_id or binding['dispatch']['base'] != binding['base'] or binding['branch'] != branch_for(binding['ticket']):
        raise ValueError('Inconsistent supervisor binding')
    return path, receipt_path, binding, receipt


def validate_binding(workspace, binding):
    cwd = pathlib.Path(workspace).resolve()
    validate_checkout(cwd, binding['ticket'], binding['dispatch'])
    if str(cwd) != binding['workspace']:
        raise ValueError('Run workspace changed')
    for name, content in binding['metadata'].items():
        target = cwd / name
        if target.is_symlink() or not target.is_file() or target.read_text() != content:
            raise ValueError('Protected run metadata changed: ' + name)
        if target.stat().st_mode & 0o222:
            raise ValueError('Protected metadata became writable: ' + name)

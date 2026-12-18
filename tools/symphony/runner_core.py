"""Root-only Linux runner proposal. No installation or activation side effects on import."""
import hashlib
import json
import os
import pathlib
import pwd
import re
import stat
import subprocess
import time

from integrity import digest, inventory, validate_binding
from bound_protocol import PROFILE

CONFIG = pathlib.Path('/etc/imulab-symphony/runner.json')
BASE = pathlib.Path('/var/lib/imulab-symphony')
ENV = {'PATH': '/usr/sbin:/usr/bin:/sbin:/bin', 'LANG': 'C.UTF-8'}


def canonical(value):
    path = pathlib.Path(value)
    if not path.is_absolute() or path != path.resolve() or re.search(r'[\s%\x00]', str(path)):
        raise ValueError('Noncanonical or unsafe runner path')
    return path


def protected(path, private=False):
    path = canonical(path)
    for ancestor in [path, *path.parents]:
        info = ancestor.lstat()
        if info.st_uid != 0 or info.st_mode & 0o022 or stat.S_ISLNK(info.st_mode):
            raise ValueError('Unprotected supervisor path')
    info = path.lstat()
    if not (stat.S_ISREG(info.st_mode) or stat.S_ISDIR(info.st_mode)):
        raise ValueError('Nonregular supervisor path')
    if stat.S_ISREG(info.st_mode) and info.st_nlink != 1:
        raise ValueError('Supervisor hardlink denied')
    if private and info.st_mode & 0o077:
        raise ValueError('Supervisor data is not private')
    return path


def read_json(path):
    path = protected(path, private=True)
    if path.stat().st_size > 4 * 1024 * 1024:
        raise ValueError('Oversized supervisor record')
    value = json.loads(path.read_bytes())
    if not isinstance(value, dict):
        raise ValueError('Expected supervisor object')
    return value


def write_new(path, value):
    protected(path.parent, private=True)
    raw = json.dumps(value, sort_keys=True).encode() + b'\n'
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, 'wb') as output:
        output.write(raw); output.flush(); os.fsync(output.fileno())
    directory = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(directory)
    finally:
        os.close(directory)


def replace_record(path, value):
    import uuid
    if path.exists():
        protected(path, private=True)
    temporary = path.with_name(path.name + '.' + uuid.uuid4().hex)
    write_new(temporary, value)
    os.replace(temporary, path)
    directory = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(directory)
    finally:
        os.close(directory)


def normalized_nft(value):
    """Preserve policy/rule order, omit only changing counters and numeric handles."""
    if isinstance(value, dict):
        return {key: (None if key == 'counter' else normalized_nft(item))
                for key, item in value.items() if key not in {'handle', 'metainfo'}}
    if isinstance(value, list):
        return [normalized_nft(item) for item in value if not (isinstance(item, dict) and 'metainfo' in item)]
    return value


def relative_file(value):
    if not isinstance(value, str) or not re.fullmatch(r'[A-Za-z0-9_./-]+', value):
        raise ValueError('Unsafe grant path')
    path = pathlib.PurePosixPath(value)
    if path.is_absolute() or str(path) != value or '..' in path.parts or value.endswith('/'):
        raise ValueError('This proposal admits exact file grants only')
    if any(part in {'.git', '.codex', '.agents'} for part in path.parts) or value in {'.symphony-base', 'SYMPHONY_TASK.json'}:
        raise ValueError('Protected path grant denied')
    return path


def path_owner(path, ownership):
    for mapping in ('existingFiles', 'newExactFiles'):
        if path in ownership[mapping]:
            return ownership[mapping][path]['owner']
    if re.search(r'(^|/)(migrations?|schema)(/|\.)', path, re.I) or path.endswith('/_layout.tsx'):
        return None
    matches = [rule for rule in ownership['newPrefixes'] if path.startswith(rule['prefix'])]
    return max(matches, key=lambda item: len(item['prefix']))['owner'] if matches else None


def grants(binding, ownership, canary):
    if canary:
        return ['CANARY.md']
    owner = binding['ticket']['owner']
    if owner == 'TL':
        raise ValueError('TL-owned work requires integration authority')
    result = binding['dispatch']['allowed_paths']
    if not result or len(result) != len(set(result)):
        raise ValueError('Missing or duplicate grants')
    for item in result:
        relative_file(item)
        if path_owner(item, ownership) != owner:
            raise ValueError('Grant crosses ownership boundary')
    return sorted(set(result) | {'PROOF.md'})


def test_spec(binding, index):
    specs = binding['dispatch']['tests']
    if type(index) is not int or not 0 <= index < len(specs):
        raise ValueError('Unknown protected test index')
    spec = specs[index]
    argv = spec.get('argv')
    if not isinstance(argv, list) or not argv or not all(isinstance(x, str) and '\0' not in x for x in argv):
        raise ValueError('Invalid protected test argv')
    directory = pathlib.PurePosixPath(spec.get('cwd', '.'))
    if directory.is_absolute() or '..' in directory.parts:
        raise ValueError('Protected test cwd escapes workspace')
    timeout = spec.get('timeout', 300)
    if type(timeout) is not int or not 1 <= timeout <= 300:
        raise ValueError('Test timeout outside runner limit')
    return argv, str(directory), timeout


class Runner:
    def __init__(self):
        if os.geteuid() != 0 or os.uname().sysname != 'Linux':
            raise ValueError('Root Linux supervisor required')
        self.config = read_json(CONFIG)
        if self.config.get('enabled') is not True:
            raise ValueError('Runner proposal is disabled')
        self.root = protected(BASE / 'runner-state', private=True)
        self.workspaces = protected(BASE / 'workspaces')
        self.receipts = protected(BASE / 'receipts', private=True)
        self.model = pwd.getpwnam('symphony-model')
        self.worker = pwd.getpwnam('symphony-worker')
        if self.model.pw_uid != 999 or self.worker.pw_uid != 996:
            raise ValueError('Kernel egress UID binding changed')
        self.binary = pathlib.Path('/opt/imulab-symphony/codex/bin/codex')
        self.runtime_guard()

    def runtime_guard(self):
        cfg = self.config
        if (os.uname().release != cfg['kernel']
                or pathlib.Path('/proc/sys/kernel/random/boot_id').read_text().strip() != cfg['boot_id']
                or pathlib.Path('/proc/sys/kernel/apparmor_restrict_unprivileged_userns').read_text().strip() != '1'):
            raise ValueError('Kernel/boot/userns evidence changed')
        required = {str(self.binary), '/etc/apparmor.d/imulab-codex-userns',
                    '/etc/imulab-symphony/egress.nft', '/opt/imulab-symphony/model_proxy.py',
                    cfg['ownership_file']}
        required.update(str(pathlib.Path(__file__).with_name(name)) for name in
                        ('runner_core.py', 'runner_adapter.py', 'bound_protocol.py', 'bound_io.py',
                         'runner_probe.py', 'app_server.py', 'integrity.py', 'control.py',
                         'hooks.py', 'canary_hooks.py', 'verify.py'))
        if not required <= cfg['sha256'].keys():
            raise ValueError('Required installed code/policy pins missing')
        for name, expected in cfg['sha256'].items():
            if hashlib.sha256(protected(name).read_bytes()).hexdigest() != expected:
                raise ValueError('Installed source or policy changed')
        profiles = pathlib.Path('/sys/kernel/security/apparmor/profiles').read_bytes()
        if hashlib.sha256(profiles).hexdigest() != cfg['apparmor_loaded_sha256']:
            raise ValueError('Loaded AppArmor profiles changed')
        mounts = pathlib.Path('/proc/self/mountinfo').read_text()
        if any(' - ' + kind + ' ' in mounts for kind in ('virtiofs', '9p', 'fuse.sshfs')):
            raise ValueError('Host mounts are forbidden')
        rules = self.command(['/usr/sbin/nft', '-j', 'list', 'table', 'inet', 'imulab_symphony'])
        if digest(normalized_nft(json.loads(rules))) != cfg['live_nft_sha256']:
            raise ValueError('Effective kernel egress policy changed')

    @staticmethod
    def command(argv, timeout=10, check=True):
        return subprocess.run(argv, env=ENV, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                              stderr=subprocess.DEVNULL, timeout=timeout, check=check).stdout

    def bind(self, receipt_path=None, workspace=None):
        canary_receipt = canonical(self.config['canary_receipt'])
        if canary_receipt.parent != self.receipts:
            raise ValueError('Canary receipt outside protected store')
        if receipt_path is not None:
            if canonical(receipt_path) != canary_receipt:
                raise ValueError('Only the configured canary receipt is admitted')
            receipt = read_json(canary_receipt)
            binding = read_json(canary_receipt.with_name(canary_receipt.name + '.binding.json'))
            canary = True
        else:
            workspace = canonical(workspace)
            if workspace.parent != self.workspaces or not re.fullmatch('GH-[1-9][0-9]*', workspace.name):
                raise ValueError('Unexpected workspace')
            if canary_receipt.exists() and read_json(canary_receipt).get('workspace') == str(workspace):
                return self.bind(canary_receipt)
            binding = read_json(self.receipts / 'bindings' / (workspace.name + '.json'))
            ticket_id = binding.get('ticket_id', '')
            if not re.fullmatch('[A-Z]+-[0-9]+', ticket_id):
                raise ValueError('Invalid bound ticket')
            receipt_path = self.receipts / (ticket_id + '.json')
            receipt = read_json(receipt_path)
            canary = False
        run_id = binding.get('run_id')
        if not isinstance(run_id, str) or not re.fullmatch('[0-9a-f]{32}', run_id):
            raise ValueError('Invalid run ID')
        work = canonical(binding['workspace'])
        number = binding['issue'] if canary else binding['issue_number']
        if type(number) is not int or number <= 0 or work.parent != self.workspaces or work.name != 'GH-' + str(number):
            raise ValueError('Issue/workspace binding mismatch')
        if any(receipt.get(k) != v for k, v in {'run_id': run_id, 'workspace': str(work),
                                               'binding_sha256': digest(binding)}.items()):
            raise ValueError('Receipt/binding mismatch')
        if canary and (binding.get('workspace_device'), binding.get('workspace_inode')) != (work.stat().st_dev, work.stat().st_ino):
            raise ValueError('Canary workspace was replaced')
        if not canary:
            validate_binding(work, binding)
        return {'binding': binding, 'receipt': receipt, 'receipt_path': str(canary_receipt if canary else receipt_path),
                'workspace': str(work), 'run_id': run_id, 'canary': canary}

    def directory(self, ctx):
        return self.root / ctx['run_id']

    def state(self, ctx):
        state = read_json(self.directory(ctx) / 'state.json')
        info = pathlib.Path(ctx['workspace']).stat()
        if (state['binding_sha256'] != digest(ctx['binding'])
                or state['workspace_identity'] != [info.st_dev, info.st_ino]
                or state.get('run_id') != ctx['run_id']
                or read_json(self.root / 'active.json') != {
                    'run_id': ctx['run_id'], 'binding_sha256': digest(ctx['binding'])}):
            raise ValueError('Prepared run identity changed')
        expected_profiles = {}
        for label, actor in [('model', self.model), ('worker', self.worker)]:
            home = BASE / 'actor-homes' / ctx['run_id'] / label
            if state.get(label + '_home') != str(home):
                raise ValueError('Per-run home path changed')
            protected(home.parent)
            info = home.lstat()
            if (not stat.S_ISDIR(info.st_mode) or info.st_uid != 0
                    or info.st_gid != actor.pw_gid or stat.S_IMODE(info.st_mode) != 0o1770):
                raise ValueError('Per-run home protection changed')
            expected_profiles[str(home / 'config.toml')] = actor.pw_gid
        if state['home_config_sha256'].keys() != expected_profiles.keys():
            raise ValueError('Per-run profile set changed')
        for name, value in state['home_config_sha256'].items():
            path = pathlib.Path(name)
            info = path.lstat()
            if (not stat.S_ISREG(info.st_mode) or info.st_uid != 0 or info.st_nlink != 1
                    or info.st_gid != expected_profiles[name] or stat.S_IMODE(info.st_mode) != 0o640
                    or hashlib.sha256(path.read_bytes()).hexdigest() != value):
                raise ValueError('Per-run profile changed')
        return state

    def record(self, ctx, state):
        replace_record(self.directory(ctx) / 'state.json', state)

    def no_actors(self):
        for path in pathlib.Path('/proc').iterdir():
            if not path.name.isdigit():
                continue
            try:
                if path.stat().st_uid in {self.model.pw_uid, self.worker.pw_uid}:
                    raise ValueError('Model or worker process still exists')
            except FileNotFoundError:
                pass

    def unit(self, ctx, stage):
        if (not re.fullmatch(r'[0-9a-f]{32}', ctx['run_id'])
                or not re.fullmatch(r'(model|probe|test-[0-9]+)', stage)):
            raise ValueError('Invalid fixed runner operation')
        return 'imulab-' + ctx['run_id'] + '-' + stage + '.service'

    def unit_argv(self, ctx, stage):
        actor = self.worker if stage.startswith('test-') else self.model
        home = BASE / 'actor-homes' / ctx['run_id'] / ('worker' if stage.startswith('test-') else 'model')
        temp = BASE / 'actor-tmp' / ctx['run_id'] / ('worker' if stage.startswith('test-') else 'model')
        properties = {
            'User': actor.pw_name, 'Group': actor.pw_name, 'KillMode': 'control-group',
            'RuntimeMaxSec': '360', 'TimeoutStopSec': '5', 'SendSIGKILL': 'yes',
            'MemoryMax': '768M', 'TasksMax': '128', 'NoNewPrivileges': 'yes',
            'PrivateTmp': 'yes', 'ProtectSystem': 'strict', 'ProtectHome': 'yes',
            'ProtectProc': 'invisible', 'CapabilityBoundingSet': '', 'Delegate': 'no',
            'LimitCORE': '0', 'LimitFSIZE': '16777216', 'LimitNOFILE': '256',
            'UMask': '0077', 'RestrictSUIDSGID': 'yes',
            'WorkingDirectory': ctx['workspace'],
            'ReadWritePaths': ' '.join([str(home), ctx['workspace'], str(temp)]),
            'InaccessiblePaths': ' '.join(['/etc/imulab-symphony', str(self.receipts), str(self.root)]),
        }
        argv = ['/usr/bin/systemd-run', '--quiet', '--pipe', '--wait', '--service-type=exec',
                '--unit=' + self.unit(ctx, stage)]
        argv += ['--property=' + key + '=' + value for key, value in properties.items()]
        env = {'HOME': str(home), 'CODEX_HOME': str(home), 'TMPDIR': str(temp),
               'PATH': '/usr/bin:/bin', 'LANG': 'C.UTF-8', 'NO_PROXY': '',
               'HTTP_PROXY': 'http://127.0.0.1:8890', 'HTTPS_PROXY': 'http://127.0.0.1:8890'}
        if stage.startswith('test-'):
            env.update(HTTP_PROXY='', HTTPS_PROXY='')
        argv += ['--setenv=' + key + '=' + value for key, value in env.items()]
        return argv + [str(self.binary), 'app-server', '--listen', 'stdio://']

    def launch(self, ctx, stage):
        self.runtime_guard(); self.state(ctx); self.no_actors()
        write_new(self.directory(ctx) / (stage + '.launch.json'), {'run_id': ctx['run_id'], 'stage': stage})
        return subprocess.Popen(self.unit_argv(ctx, stage), env=ENV, stdin=subprocess.PIPE,
                                stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, bufsize=0)

    def observe_unit(self, ctx, stage):
        unit = self.unit(ctx, stage)
        raw = self.command(['/usr/bin/systemctl', 'show', unit, '--property=MainPID,User,Group,ControlGroup,NoNewPrivileges,KillMode,Delegate,ActiveState'])
        values = dict(line.split('=', 1) for line in raw.decode().splitlines() if '=' in line)
        actor = self.worker if stage.startswith('test-') else self.model
        expected = {'User': actor.pw_name, 'Group': actor.pw_name, 'NoNewPrivileges': 'yes',
                    'KillMode': 'control-group', 'Delegate': 'no', 'ActiveState': 'active',
                    'ControlGroup': '/system.slice/' + unit}
        if any(values.get(k) != v for k, v in expected.items()):
            raise ValueError('Effective systemd unit differs from runner contract')
        pid = int(values['MainPID'])
        proc = pathlib.Path('/proc') / str(pid)
        if pid <= 1 or proc.stat().st_uid != actor.pw_uid or (proc / 'cgroup').read_text().strip() != '0::' + expected['ControlGroup']:
            raise ValueError('App-server identity/cgroup mismatch')
        return {'unit': unit, 'pid': pid, 'uid': actor.pw_uid, 'cgroup': expected['ControlGroup']}

    def quiesce(self, ctx, stage, process=None):
        unit = self.unit(ctx, stage)
        self.command(['/usr/bin/systemctl', 'stop', unit], timeout=15, check=False)
        self.command(['/usr/bin/systemctl', 'kill', '--kill-whom=all', '--signal=KILL', unit], check=False)
        if process is not None:
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill(); process.wait(timeout=5)
        group = pathlib.Path('/sys/fs/cgroup/system.slice') / unit
        for path in ([group] + list(group.rglob('*')) if group.exists() else []):
            if path.is_dir() and (path / 'cgroup.procs').exists() and (path / 'cgroup.procs').read_text().strip():
                raise ValueError('Run descendants remain in cgroup')
        self.no_actors()
        return {'unit': unit, 'quiescent': True}

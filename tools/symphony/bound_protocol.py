"""One-run app-server policy. Pure protocol checks; no credentials or OS claims."""
import copy
import re

MODEL = 'gpt-6-astra'
PROFILE = 'symphony-bound'
FORBIDDEN = {'access_programs', 'accessPrograms', 'cyberAccessProgram', 'cyber_access_program'}


class ProtocolError(ValueError):
    pass


def strip_programs(value):
    if isinstance(value, dict):
        return {k: strip_programs(v) for k, v in value.items() if k not in FORBIDDEN}
    if isinstance(value, list):
        return [strip_programs(v) for v in value]
    return value


def identifier(value):
    if not isinstance(value, str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,128}', value):
        raise ProtocolError('Invalid server identifier')
    return value


class Protocol:
    def __init__(self, workspace, run_id):
        self.workspace, self.run_id = workspace, run_id
        self.pending, self.used = {}, set()
        self.initialized = False
        self.ready = False
        self.thread_id = self.turn_id = None
        self.thread_requested = self.turn_requested = False
        self.completed = None

    def client(self, message):
        if not isinstance(message, dict) or set(message) - {'jsonrpc', 'id', 'method', 'params'}:
            raise ProtocolError('Only client requests are allowed; approval replies are forbidden')
        message = strip_programs(copy.deepcopy(message))
        method, params = message.get('method'), message.get('params', {})
        if not isinstance(params, dict) or self.completed is not None:
            raise ProtocolError('Invalid request phase')
        if method == 'initialized':
            if not self.initialized or self.ready or params or 'id' in message:
                raise ProtocolError('Unexpected initialized notification')
            self.ready = True
            return {'method': method, 'params': {}}
        request_id = message.get('id')
        if (type(request_id) not in (int, str) or request_id in self.used
                or (isinstance(request_id, str) and len(request_id) > 128)):
            raise ProtocolError('Missing or reused request ID')
        if method == 'initialize':
            if self.used or set(params) - {'clientInfo', 'capabilities'}:
                raise ProtocolError('Unexpected initialize')
            params = {'clientInfo': {'name': 'imulab_bound_runner', 'version': '1'},
                      'capabilities': {'experimentalApi': True}}
        elif method == 'thread/start':
            if not self.ready or self.thread_requested:
                raise ProtocolError('Only one fresh thread is allowed')
            allowed = {'cwd', 'runtimeWorkspaceRoots', 'approvalPolicy', 'approvalsReviewer',
                       'sandbox', 'permissions', 'model', 'dynamicTools', 'experimentalRawEvents'}
            if set(params) - allowed:
                raise ProtocolError('Thread configuration override forbidden')
            self.check_overrides(params, thread=True)
            params = {'cwd': self.workspace, 'runtimeWorkspaceRoots': [self.workspace],
                      'permissions': PROFILE, 'approvalPolicy': 'on-request',
                      'approvalsReviewer': 'user', 'model': MODEL, 'dynamicTools': [],
                      'experimentalRawEvents': False}
            self.thread_requested = True
        elif method == 'turn/start':
            if not self.thread_id or self.turn_requested:
                raise ProtocolError('Only one bound turn is allowed')
            allowed = {'threadId', 'input', 'cwd', 'runtimeWorkspaceRoots', 'approvalPolicy',
                       'approvalsReviewer', 'permissions', 'sandboxPolicy', 'model', 'effort'}
            if set(params) - allowed or params.get('threadId') != self.thread_id:
                raise ProtocolError('Turn configuration or thread override forbidden')
            self.check_overrides(params, thread=False)
            items = params.get('input')
            if (not isinstance(items, list) or not items or any(
                    not isinstance(item, dict) or set(item) - {'type', 'text', 'text_elements'}
                    or item.get('type') != 'text' or not isinstance(item.get('text'), str)
                    or item.get('text_elements', []) != [] for item in items)):
                raise ProtocolError('Only text input is admitted')
            params = {'threadId': self.thread_id, 'input': items, 'cwd': self.workspace,
                      'runtimeWorkspaceRoots': [self.workspace], 'permissions': PROFILE,
                      'approvalPolicy': 'on-request', 'approvalsReviewer': 'user',
                      'model': MODEL, 'effort': 'low'}
            self.turn_requested = True
        else:
            raise ProtocolError('Client method is not admitted')
        self.used.add(request_id)
        self.pending[request_id] = method
        return {'id': request_id, 'method': method, 'params': params}

    def check_overrides(self, params, thread):
        expected = {'cwd': self.workspace, 'runtimeWorkspaceRoots': [self.workspace],
                    'approvalPolicy': 'on-request', 'approvalsReviewer': 'user',
                    'permissions': PROFILE, 'model': MODEL, 'effort': 'low',
                    'dynamicTools': [], 'experimentalRawEvents': False}
        for key, value in expected.items():
            if key in params and params[key] is not None and params[key] != value:
                raise ProtocolError('Bound policy override forbidden')
        # Symphony currently sends the legacy envelope. Validate it, then replace
        # it with the named profile; never combine permissions + sandbox fields.
        if thread and params.get('sandbox') not in (None, 'workspace-write'):
            raise ProtocolError('Legacy sandbox override forbidden')
        if not thread and params.get('sandboxPolicy') is not None:
            value = params['sandboxPolicy']
            safe = {'type': 'workspaceWrite', 'networkAccess': False,
                    'excludeSlashTmp': True, 'excludeTmpdirEnvVar': True}
            if value != safe:
                raise ProtocolError('Legacy turn sandbox differs from accepted envelope')

    def server(self, message):
        if not isinstance(message, dict):
            raise ProtocolError('Invalid server frame')
        # No server request is forwarded to Symphony. The transport sends an
        # explicit error and terminates the run, independently of client approval.
        if 'method' in message and 'id' in message:
            raise ProtocolError('Server permission/account/tool request denied')
        if 'id' in message:
            if type(message['id']) not in (int, str):
                raise ProtocolError('Invalid server response ID')
            method = self.pending.pop(message['id'], None)
            if method is None or 'error' in message or not isinstance(message.get('result'), dict):
                raise ProtocolError('Unexpected or failed server response')
            result = message['result']
            if method == 'initialize':
                self.initialized = True
            elif method == 'thread/start':
                if (result.get('cwd') != self.workspace or result.get('model') != MODEL
                        or result.get('approvalPolicy') != 'on-request'
                        or result.get('approvalsReviewer') != 'user'
                        or not isinstance(result.get('activePermissionProfile'), dict)
                        or set(result['activePermissionProfile']) - {'id', 'extends'}
                        or result['activePermissionProfile'].get('id') != PROFILE
                        or result['activePermissionProfile'].get('extends') is not None
                        or result.get('runtimeWorkspaceRoots') != [self.workspace]):
                    raise ProtocolError('Effective thread policy differs from bound policy')
                self.thread_id = identifier(result.get('thread', {}).get('id'))
            elif method == 'turn/start':
                turn = result.get('turn', {})
                if turn.get('status') not in ('inProgress', 'completed') or turn.get('error') is not None:
                    raise ProtocolError('Turn did not start successfully')
                self.turn_id = identifier(turn.get('id'))
            return message
        method, params = message.get('method'), message.get('params', {})
        if not isinstance(method, str) or not isinstance(params, dict):
            raise ProtocolError('Invalid notification')
        if method.startswith(('account/', 'auth/', 'config/', 'permission')) or method == 'error':
            raise ProtocolError('Account, configuration, permission or error notification denied')
        if params.get('threadId') is not None and self.thread_id and params['threadId'] != self.thread_id:
            raise ProtocolError('Notification belongs to another thread')
        if method == 'turn/completed':
            turn = params.get('turn', {})
            if (self.completed is not None or not self.turn_id or params.get('threadId') != self.thread_id
                    or turn.get('id') != self.turn_id or turn.get('status') != 'completed'
                    or turn.get('error') is not None):
                raise ProtocolError('Missing, unsuccessful or mismatched completed turn')
            self.completed = {'source': 'trusted-app-server', 'run_id': self.run_id,
                              'thread_id': self.thread_id, 'turn_id': self.turn_id, 'status': 'completed'}
        return message

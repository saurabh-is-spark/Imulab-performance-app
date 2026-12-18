"""Synthetic proposal tests. No systemd, VM, model, GitHub, auth or network calls."""
import copy
import io
import json
import pathlib
import tempfile
import types
import unittest
from unittest.mock import patch

from bound_protocol import MODEL, PROFILE, Protocol, ProtocolError
import bound_io
import runner_core as core
import runner_adapter as adapter

WORK = '/var/lib/imulab-symphony/workspaces/GH-42'
RUN = 'a' * 32


def request(number, method, params):
    return {'id': number, 'method': method, 'params': params}


def thread_result(**overrides):
    value = {'thread': {'id': 'thread-1'}, 'cwd': WORK, 'model': MODEL,
             'approvalPolicy': 'on-request', 'approvalsReviewer': 'user',
             'runtimeWorkspaceRoots': [WORK], 'activePermissionProfile': {'id': PROFILE, 'extends': None}}
    value.update(overrides)
    return {'id': 2, 'result': value}


def completion(**overrides):
    value = {'id': 'turn-1', 'status': 'completed', 'error': None}
    value.update(overrides)
    return {'method': 'turn/completed', 'params': {'threadId': 'thread-1', 'turn': value}}


def initialize(policy):
    policy.client(request(1, 'initialize', {}))
    policy.server({'id': 1, 'result': {}})
    policy.client({'method': 'initialized', 'params': {}})


def start_thread(policy):
    initialize(policy)
    policy.client(request(2, 'thread/start', {'cwd': WORK, 'sandbox': 'workspace-write'}))
    policy.server(thread_result())


def start_turn(policy):
    start_thread(policy)
    policy.client(request(3, 'turn/start', {'threadId': 'thread-1', 'input': [{'type': 'text', 'text': 'synthetic'}]}))
    policy.server({'id': 3, 'result': {'turn': {'id': 'turn-1', 'status': 'inProgress', 'error': None}}})


class ProtocolTests(unittest.TestCase):
    def setUp(self):
        self.policy = Protocol(WORK, RUN)

    def test_fresh_completed_turn_is_bound_to_root_run(self):
        start_turn(self.policy)
        self.policy.server(completion())
        self.assertEqual(self.policy.completed, {'source': 'trusted-app-server', 'run_id': RUN,
                         'thread_id': 'thread-1', 'turn_id': 'turn-1', 'status': 'completed'})

    def test_special_program_fields_are_removed_recursively(self):
        message = request(1, 'initialize', {'access_programs': [], 'capabilities': {'accessPrograms': []},
                                          'clientInfo': {'cyberAccessProgram': 'not-requested'}})
        encoded = json.dumps(self.policy.client(message))
        for field in ('access_programs', 'accessPrograms', 'cyberAccessProgram'):
            self.assertNotIn(field, encoded)

    def test_legacy_sandbox_is_replaced_by_named_bound_profile(self):
        initialize(self.policy)
        result = self.policy.client(request(2, 'thread/start', {'cwd': WORK, 'sandbox': 'workspace-write'}))
        self.assertEqual(result['params']['permissions'], PROFILE)
        self.assertNotIn('sandbox', result['params'])
        self.assertEqual(result['params']['runtimeWorkspaceRoots'], [WORK])

    def test_thread_overrides_are_rejected(self):
        for key, value in [('cwd', '/elsewhere'), ('runtimeWorkspaceRoots', ['/']),
                           ('permissions', 'unrestricted'), ('sandbox', 'danger-full-access'),
                           ('approvalPolicy', 'never'), ('approvalsReviewer', 'auto_review'),
                           ('model', 'other'), ('dynamicTools', [{'name': 'external'}]),
                           ('config', {}), ('environments', []), ('baseInstructions', 'override'),
                           ('experimentalRawEvents', True)]:
            with self.subTest(key=key):
                policy = Protocol(WORK, RUN); initialize(policy)
                with self.assertRaises(ProtocolError):
                    policy.client(request(2, 'thread/start', {key: value}))

    def test_effective_server_policy_must_match(self):
        for key, value in [('cwd', '/elsewhere'), ('model', 'other'), ('approvalPolicy', 'never'),
                           ('approvalsReviewer', 'auto_review'), ('runtimeWorkspaceRoots', ['/']),
                           ('activePermissionProfile', None), ('activePermissionProfile', {'id': PROFILE, 'extends': 'unsafe'})]:
            with self.subTest(key=key):
                policy = Protocol(WORK, RUN); initialize(policy)
                policy.client(request(2, 'thread/start', {}))
                with self.assertRaises(ProtocolError):
                    policy.server(thread_result(**{key: value}))

    def test_turn_override_and_wrong_thread_rejected(self):
        for key, value in [('threadId', 'another'), ('permissions', 'unsafe'), ('cwd', '/'),
                           ('approvalPolicy', 'never'), ('sandboxPolicy', {'type': 'dangerFullAccess'}),
                           ('collaborationMode', {}), ('toolOutput', {}), ('effort', 'ultra')]:
            with self.subTest(key=key):
                policy = Protocol(WORK, RUN); start_thread(policy)
                params = {'threadId': 'thread-1', 'input': [{'type': 'text', 'text': 'synthetic'}], key: value}
                with self.assertRaises(ProtocolError):
                    policy.client(request(3, 'turn/start', params))

    def test_external_input_types_are_denied(self):
        start_thread(self.policy)
        for kind in ('image', 'localImage', 'skill', 'mention', 'audio'):
            with self.subTest(kind=kind), self.assertRaises(ProtocolError):
                self.policy.client(request(3, 'turn/start', {'threadId': 'thread-1', 'input': [{'type': kind, 'path': '/private'}]}))

    def test_arbitrary_client_methods_and_replies_denied(self):
        for method in ('thread/resume', 'thread/fork', 'account/login/start', 'command/exec',
                       'config/value/write', 'permissions/request', 'turn/steer', 'fs/readFile'):
            with self.subTest(method=method), self.assertRaises(ProtocolError):
                self.policy.client(request(1, method, {}))
        with self.assertRaises(ProtocolError):
            self.policy.client({'id': 1, 'result': {'decision': 'accept'}})

    def test_all_server_requests_denied_independently_of_method(self):
        for method in ('item/commandExecution/requestApproval', 'item/fileChange/requestApproval',
                       'item/permissions/requestApproval', 'account/chatgptAuthTokens/refresh',
                       'item/tool/call', 'unknown/newApproval'):
            with self.subTest(method=method), self.assertRaises(ProtocolError):
                self.policy.server({'id': 8, 'method': method, 'params': {}})

    def test_no_completion_without_started_turn(self):
        start_thread(self.policy)
        with self.assertRaises(ProtocolError):
            self.policy.server(completion())

    def test_unsuccessful_or_wrong_turn_never_completes(self):
        start_turn(self.policy)
        for values in [{'status': 'failed'}, {'status': 'interrupted'}, {'id': 'other'}, {'error': {'message': 'failure'}}]:
            with self.subTest(values=values), self.assertRaises(ProtocolError):
                self.policy.server(completion(**values))
        self.assertIsNone(self.policy.completed)

    def test_wrong_thread_completion_denied(self):
        start_turn(self.policy)
        value = completion(); value['params']['threadId'] = 'another'
        with self.assertRaises(ProtocolError):
            self.policy.server(value)

    def test_duplicate_completion_and_second_turn_denied(self):
        start_turn(self.policy); self.policy.server(completion())
        with self.assertRaises(ProtocolError):
            self.policy.server(completion())
        with self.assertRaises(ProtocolError):
            self.policy.client(request(4, 'turn/start', {}))

    def test_reused_request_id_and_boolean_response_denied(self):
        self.policy.client(request(1, 'initialize', {}))
        with self.assertRaises(ProtocolError):
            self.policy.server({'id': True, 'result': {}})
        with self.assertRaises(ProtocolError):
            self.policy.client(request(1, 'initialize', {}))

    def test_account_notification_is_not_forwarded(self):
        with self.assertRaises(ProtocolError):
            self.policy.server({'method': 'account/updated', 'params': {'synthetic': True}})


class TransportTests(unittest.TestCase):
    def run_bridge(self, messages, completed=None):
        class Events:
            def __init__(self, **kw): pass
            def get(self, **kw):
                side, value = messages.pop(0)
                return side, json.dumps(value).encode() + b'\n'
        process = types.SimpleNamespace(stdin=io.BytesIO(), stdout=io.BytesIO(), poll=lambda: None)
        output = io.BytesIO()
        with patch.object(bound_io.queue, 'Queue', Events), patch.object(bound_io.threading, 'Thread'):
            return bound_io.bridge(process, {'workspace': WORK, 'run_id': RUN}, io.BytesIO(), output,
                                   lambda: None, completed or (lambda value: None)), process, output

    def test_permission_request_is_answered_with_error_and_not_forwarded(self):
        captured = []
        real_write = bound_io.write
        with patch.object(bound_io, 'write', side_effect=lambda stream, msg: (captured.append(msg), real_write(stream, msg))):
            with self.assertRaises(ProtocolError):
                self.run_bridge([('server', {'id': 9, 'method': 'account/chatgptAuthTokens/refresh', 'params': {}})])
        self.assertEqual(captured, [{'id': 9, 'error': {'code': -32000, 'message': 'Request denied by runner'}}])

    def frames(self):
        return [('client', request(1, 'initialize', {})), ('server', {'id': 1, 'result': {}}),
                ('client', {'method': 'initialized', 'params': {}}),
                ('client', request(2, 'thread/start', {})), ('server', thread_result()),
                ('client', request(3, 'turn/start', {'threadId': 'thread-1', 'input': [{'type': 'text', 'text': 'synthetic'}]})),
                ('server', {'id': 3, 'result': {'turn': {'id': 'turn-1', 'status': 'inProgress'}}}),
                ('server', completion())]

    def test_completion_requires_successful_root_quiescence_callback(self):
        writes = []
        with patch.object(bound_io, 'write', side_effect=lambda stream, value: writes.append(value)):
            with self.assertRaisesRegex(ValueError, 'mock cleanup failed'):
                self.run_bridge(self.frames(), completed=lambda turn: (_ for _ in ()).throw(ValueError('mock cleanup failed')))
        self.assertFalse(any(value.get('method') == 'turn/completed' for value in writes))

    def test_success_records_bound_completion_before_forwarding(self):
        order = []
        with patch.object(bound_io, 'write', side_effect=lambda stream, value: order.append(value.get('method', 'response'))):
            self.run_bridge(self.frames(), completed=lambda turn: order.append('protected-proof-and-quiescence'))
        self.assertEqual(order[-2:], ['protected-proof-and-quiescence', 'turn/completed'])

    def test_duplicate_json_keys_and_oversized_frames_denied(self):
        for value in (b'{"id":1,"id":2}\n', b'{}', b' ' * (bound_io.MAX_FRAME + 1) + b'\n'):
            with self.assertRaises((ValueError, ProtocolError)):
                bound_io.parse(value)


class RunnerPolicyTests(unittest.TestCase):
    def setUp(self):
        self.ownership = {'existingFiles': {'src/core.py': {'owner': 'CORE'}, 'src/shared.py': {'owner': 'TL'}},
                          'newExactFiles': {}, 'newPrefixes': [{'prefix': 'src/', 'owner': 'CORE'}]}
        self.binding = {'ticket': {'owner': 'CORE'}, 'dispatch': {'allowed_paths': ['src/core.py'],
                        'tests': [{'argv': ['node', '--test'], 'cwd': '.', 'timeout': 60}]}}

    def test_grants_are_exact_owned_files_plus_proof(self):
        self.assertEqual(core.grants(self.binding, self.ownership, False), ['PROOF.md', 'src/core.py'])
        self.assertEqual(core.grants({}, {}, True), ['CANARY.md'])

    def test_shared_tl_paths_and_prefixes_are_denied(self):
        for value in ['src/shared.py', 'src/', '../outside', '/absolute', '.git/config',
                      '.codex/config.toml', 'SYMPHONY_TASK.json', 'src/schema.py', 'src/_layout.tsx']:
            with self.subTest(value=value):
                binding = copy.deepcopy(self.binding); binding['dispatch']['allowed_paths'] = [value]
                with self.assertRaises(ValueError):
                    core.grants(binding, self.ownership, False)

    def test_tl_owned_ticket_requires_escalation(self):
        self.binding['ticket']['owner'] = 'TL'
        with self.assertRaises(ValueError):
            core.grants(self.binding, self.ownership, False)

    def test_tests_come_only_from_protected_index(self):
        self.assertEqual(core.test_spec(self.binding, 0), (['node', '--test'], '.', 60))
        for value in [-1, 1, True, '0']:
            with self.subTest(value=value), self.assertRaises(ValueError):
                core.test_spec(self.binding, value)

    def test_test_cwd_and_timeout_cannot_escape(self):
        for key, value in [('cwd', '../outside'), ('cwd', '/'), ('timeout', 301), ('timeout', True), ('argv', 'sh -c anything')]:
            with self.subTest(key=key):
                binding = copy.deepcopy(self.binding); binding['dispatch']['tests'][0][key] = value
                with self.assertRaises(ValueError):
                    core.test_spec(binding, 0)

    def test_profiles_mount_workspace_for_exact_file_dac_without_file_mount_roots(self):
        result = adapter.profile_text(WORK, ['src/core.py', 'PROOF.md'], '/unused', '/var/lib/imulab-symphony/actor-tmp/a/model').decode()
        self.assertIn('\":root\" = \"deny\"', result)
        self.assertIn('\".\" = \"write\"', result)
        self.assertNotIn('\"src/core.py\" = \"write\"', result)
        self.assertNotIn('\"PROOF.md\" = \"write\"', result)
        self.assertNotIn('access_program', result)
        self.assertIn('[permissions.symphony-bound.network]\nenabled = false', result)

    def test_empty_canary_does_not_request_absent_git_or_metadata_mounts(self):
        with tempfile.TemporaryDirectory() as directory:
            workspace = pathlib.Path(directory)
            (workspace / '.codex').mkdir(); (workspace / '.agents').mkdir()
            profile = adapter.profile_text(workspace, ['CANARY.md'], '/unused', '/tmp/probe').decode()
            self.assertNotIn('".git" = "read"', profile)
            self.assertNotIn('"SYMPHONY_TASK.json" = "read"', profile)
            self.assertIn('".codex" = "read"', profile)
            (workspace / '.git').mkdir()
            (workspace / 'SYMPHONY_TASK.json').write_text('{}')
            profile = adapter.profile_text(workspace, ['CANARY.md'], '/unused', '/tmp/probe').decode()
            self.assertIn('".git" = "read"', profile)
            self.assertIn('"SYMPHONY_TASK.json" = "read"', profile)

    def runner(self):
        result = object.__new__(core.Runner)
        result.model = types.SimpleNamespace(pw_name='symphony-model', pw_uid=999, pw_gid=999)
        result.worker = types.SimpleNamespace(pw_name='symphony-worker', pw_uid=996, pw_gid=996)
        result.binary = pathlib.Path('/opt/imulab-symphony/codex/bin/codex')
        result.root = pathlib.Path('/var/lib/imulab-symphony/runner-state')
        result.receipts = pathlib.Path('/var/lib/imulab-symphony/receipts')
        return result

    def test_model_unit_is_fixed_pinned_binary_and_has_no_root_argv(self):
        argv = self.runner().unit_argv({'run_id': RUN, 'workspace': WORK}, 'model')
        self.assertEqual(argv[-4:], ['/opt/imulab-symphony/codex/bin/codex', 'app-server', '--listen', 'stdio://'])
        for item in ['--property=User=symphony-model', '--property=KillMode=control-group',
                     '--property=NoNewPrivileges=yes', '--property=Delegate=no', '--property=LimitFSIZE=16777216',
                     '--setenv=HTTPS_PROXY=http://127.0.0.1:8890', '--setenv=NO_PROXY=']:
            self.assertIn(item, argv)
        self.assertFalse(any('TOKEN' in item or 'API_KEY' in item for item in argv))

    def test_test_unit_uses_worker_identity_no_proxy_and_fixed_appserver(self):
        argv = self.runner().unit_argv({'run_id': RUN, 'workspace': WORK}, 'test-0')
        self.assertIn('--property=User=symphony-worker', argv)
        self.assertIn('--setenv=HTTPS_PROXY=', argv)
        self.assertNotIn('node', argv)

    def test_unit_operation_cannot_inject_arguments(self):
        with self.assertRaises(ValueError):
            self.runner().unit({'run_id': RUN}, 'model --property=User=root')

    def test_probe_cannot_be_missing_or_claim_only_boolean_success(self):
        for state in ({}, {'probe': {'passed': True}}, {'probe': {'checks': [], 'cleanup': {'quiescent': True}}}):
            with self.assertRaises(ValueError):
                adapter.require_probe(state)

    def test_nft_fingerprint_keeps_rules_and_order_but_not_counters(self):
        one = {'nftables': [{'metainfo': {'version': 'one'}}, {'rule': {'handle': 1, 'expr': [{'counter': {'packets': 2}}, {'reject': None}]}}]}
        two = copy.deepcopy(one); two['nftables'][1]['rule']['handle'] = 9; two['nftables'][1]['rule']['expr'][0]['counter']['packets'] = 100
        self.assertEqual(core.digest(core.normalized_nft(one)), core.digest(core.normalized_nft(two)))
        two['nftables'][1]['rule']['expr'][-1] = {'accept': None}
        self.assertNotEqual(core.digest(core.normalized_nft(one)), core.digest(core.normalized_nft(two)))

    def test_kernel_change_fails_before_external_command(self):
        runner = self.runner(); runner.config = {'kernel': 'UNMATCHED', 'boot_id': 'unused'}
        with patch.object(runner, 'command') as command, self.assertRaises(ValueError):
            runner.runtime_guard()
        command.assert_not_called()


if __name__ == '__main__':
    unittest.main()

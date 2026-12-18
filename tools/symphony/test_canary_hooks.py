"""Hook regressions only: OS runner and GitHub are explicitly mocked.

These tests do NOT exercise or prove OS isolation, a real model turn, credentials,
or tracker access. An installed, independently validated runner is still required.
"""
import copy
import hashlib
import json
import os
import pathlib
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from urllib.parse import unquote

import canary_hooks as hooks


class FakeTracker:
    def __init__(self):
        self.state = 'open'
        self.labels = {'symphony:canary', 'status:Ready', 'owner:TL', 'priority:P2',
                       'scope:Pilot', 'start:Blocked', 'custom:keep', 'status:custom'}
        self.calls = []
        self.comments = []
        self.concurrent_label = None
        self.fail_publication = False

    def request(self, method, path, body=None):
        self.calls.append((method, path, copy.deepcopy(body)))
        if method == 'GET':
            result = {'state': self.state, 'labels': [{'name': label} for label in self.labels]}
            if self.concurrent_label:
                self.labels.add(self.concurrent_label)
            return result
        if self.fail_publication:
            raise OSError('mock tracker publication failure')
        if method == 'POST' and path.endswith('/labels'):
            self.labels.update(body['labels'])
            return []
        if method == 'DELETE' and '/labels/' in path:
            self.labels.discard(unquote(path.rsplit('/', 1)[1]))
            return None
        if method == 'POST' and path.endswith('/comments'):
            self.comments.append(body['body'])
            return {}
        raise AssertionError('Unexpected tracker operation: ' + method + ' ' + path)


class CanaryHookTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='canary-unit-')
        self.addCleanup(self.temp.cleanup)
        self.root = pathlib.Path(self.temp.name).resolve()
        self.workspaces = self.root / 'workspaces'
        self.workspace = self.workspaces / 'GH-42'
        self.workspace.mkdir(parents=True)
        self.protected = self.root / 'supervisor'
        self.protected.mkdir(mode=0o700)
        self.receipt = self.protected / 'canary.json'
        self.binding_path = self.protected / 'canary.json.binding.json'
        self.claim = self.protected / 'canary.json.finalizing.json'
        self.runner = self.protected / 'runner'
        self.runner.write_text('#!/bin/sh\nexit 99\n')
        self.runner.chmod(0o700)
        self.previous_cwd = pathlib.Path.cwd()
        os.chdir(self.workspace)
        self.addCleanup(os.chdir, self.previous_cwd)
        self.env = {
            'IMULAB_CANARY_ISSUE_NUMBER': '42',
            'IMULAB_CANARY_WORKSPACE_ROOT': str(self.workspaces),
            'IMULAB_CANARY_RECEIPT': str(self.receipt),
            'IMULAB_CANARY_RUNNER': str(self.runner),
            'IMULAB_TRACKER_WRITE_TOKEN': 'synthetic-token-must-not-reach-runner',
            'PYTHONPATH': '/synthetic/untrusted/python',
        }
        self.addCleanup(patch.stopall)
        patch.dict(os.environ, self.env, clear=True).start()
        self.tracker = FakeTracker()
        self.github = patch.object(hooks, 'GitHub', return_value=self.tracker).start()
        self.edits = {}
        self.failures = {}
        self.actions = {}
        # Explicit OS boundary mock. The nonworking executable is never invoked.
        self.boundary = patch.object(hooks.subprocess, 'run', side_effect=self.mock_boundary).start()

    def mock_boundary(self, argv, **kwargs):
        self.assertEqual(len(argv), 3)
        self.assertEqual(argv[0], str(self.runner))
        self.assertEqual(argv[2], str(self.receipt))
        operation = argv[1]
        self.assertIn(operation, ('prepare-canary', 'verify-canary'))
        self.assertEqual(kwargs['cwd'], self.protected)
        self.assertEqual(kwargs['env'], {'PATH': '/usr/bin:/bin', 'LANG': 'C.UTF-8'})
        self.assertEqual(kwargs['stdin'], subprocess.DEVNULL)
        self.assertEqual(kwargs['timeout'], 40)
        self.assertIs(kwargs['check'], True)
        self.assertNotIn('shell', kwargs)
        binding = self.load(self.binding_path)
        receipt = self.load(self.receipt)
        self.assertEqual(receipt['status'], 'Preparing' if operation == 'prepare-canary' else 'Verifying')
        self.assertEqual(receipt['binding_sha256'], hooks.digest(binding))
        if operation in self.failures:
            raise self.failures[operation]
        if operation in self.actions:
            self.actions[operation]()
        evidence = {'schema': 1, 'operation': operation, 'run_id': binding['run_id'],
                    'issue': binding['issue'], 'workspace': binding['workspace'],
                    'binding_sha256': hooks.digest(binding), 'isolated': True}
        if operation == 'prepare-canary':
            evidence['prepared'] = True
        else:
            evidence.update(quiescent=True, model_turn={
                'run_id': binding['run_id'], 'status': 'completed',
                'source': 'trusted-app-server', 'thread_id': 'mock-thread', 'turn_id': 'mock-turn'})
        if operation in self.edits:
            evidence = self.edits[operation](evidence)
        return subprocess.CompletedProcess(argv, 0, json.dumps(evidence).encode(), b'')

    @staticmethod
    def load(path):
        return json.loads(path.read_text())

    def invoke(self, mode):
        with patch.object(sys, 'argv', ['canary_hooks.py', mode]):
            hooks.main()

    def marker(self):
        (self.workspace / 'CANARY.md').write_bytes(hooks.MARKER)

    def start(self):
        self.invoke('before')
        self.assertEqual(self.load(self.receipt)['status'], 'Running')

    def assert_blocked(self, mode='after'):
        with self.assertRaises((ValueError, OSError)):
            self.invoke(mode)
        self.assertEqual(self.load(self.receipt)['status'], 'Blocked')
        self.assertIn('status:Blocked', self.tracker.labels)
        self.assertNotIn('status:Review', self.tracker.labels)
        self.assertFalse(any('"status": "Review"' in body for body in self.tracker.comments))

    def test_before_reserves_bound_exclusive_private_attempt(self):
        self.start()
        binding = self.load(self.binding_path)
        result = self.load(self.receipt)
        self.assertEqual(binding['issue'], 42)
        self.assertEqual(binding['workspace'], str(self.workspace))
        self.assertEqual(binding['workspace_inode'], self.workspace.stat().st_ino)
        self.assertRegex(binding['run_id'], r'^[a-f0-9]{32}$')
        self.assertEqual(result['run_id'], binding['run_id'])
        self.assertEqual(result['binding_sha256'], hooks.digest(binding))
        for path in (self.receipt, self.binding_path):
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)

    def test_valid_cycle_requires_adapter_turn_and_preserves_labels(self):
        self.start()
        self.marker()
        original_labels = self.tracker.labels - {'status:Ready'}
        self.tracker.concurrent_label = 'added:concurrently'
        self.invoke('after')
        result = self.load(self.receipt)
        self.assertEqual(result['status'], 'Review')
        self.assertEqual(result['publication'], 'complete')
        self.assertEqual(result['proof']['sha256'], hashlib.sha256(hooks.MARKER).hexdigest())
        self.assertEqual(result['proof']['model_turn']['turn_id'], 'mock-turn')
        self.assertEqual(self.tracker.labels, original_labels | {'status:Review', 'added:concurrently'})
        self.assertEqual([call.args[0][1] for call in self.boundary.call_args_list],
                         ['prepare-canary', 'verify-canary'])
        self.assertFalse(any(method == 'PUT' for method, _, _ in self.tracker.calls))

    def test_marker_without_before_is_denied(self):
        self.marker()
        with self.assertRaises(FileNotFoundError):
            self.invoke('after')
        self.assertFalse(self.receipt.exists())
        self.boundary.assert_not_called()
        self.github.assert_not_called()

    def test_original_symlink_without_before_exploit_is_denied(self):
        outside = self.root / 'outside'
        outside.write_bytes(hooks.MARKER)
        (self.workspace / 'CANARY.md').symlink_to(outside)
        with self.assertRaises(FileNotFoundError):
            self.invoke('after')
        self.assertFalse(self.receipt.exists())
        self.assertEqual(self.tracker.calls, [])

    def test_before_replay_cannot_replace_binding_or_receipt(self):
        self.start()
        prior = (self.receipt.read_bytes(), self.binding_path.read_bytes())
        calls = len(self.tracker.calls)
        with self.assertRaises(ValueError):
            self.invoke('before')
        self.assertEqual(prior, (self.receipt.read_bytes(), self.binding_path.read_bytes()))
        self.assertEqual(len(self.tracker.calls), calls)
        self.assertEqual(self.boundary.call_count, 1)

    def test_finalized_after_replay_has_no_effect(self):
        self.start()
        self.marker()
        self.invoke('after')
        prior = self.receipt.read_bytes()
        calls = len(self.tracker.calls)
        with self.assertRaises(ValueError):
            self.invoke('after')
        self.assertEqual(prior, self.receipt.read_bytes())
        self.assertEqual(len(self.tracker.calls), calls)
        self.assertEqual(self.boundary.call_count, 2)

    def test_only_prior_running_can_finalize(self):
        self.start()
        self.marker()
        for status in ('Preparing', 'Verifying', 'Blocked', 'Review', 'Done', None):
            with self.subTest(status=status):
                receipt = self.load(self.receipt)
                receipt['status'] = status
                hooks.write_receipt(self.receipt, receipt)
                with self.assertRaises(ValueError):
                    self.invoke('after')
                self.assertFalse(self.claim.exists())
        self.assertEqual(self.boundary.call_count, 1)
        self.assertNotIn('status:Review', self.tracker.labels)

    def test_existing_finalizer_claim_blocks_concurrent_or_crash_retry(self):
        self.start()
        self.marker()
        hooks.write_exclusive(self.claim, {'claimed': True})
        with self.assertRaises(FileExistsError):
            self.invoke('after')
        self.assertEqual(self.boundary.call_count, 1)
        self.assertNotIn('status:Review', self.tracker.labels)

    def test_binding_tampering_is_denied(self):
        self.start()
        self.marker()
        original = self.load(self.binding_path)
        for key, value in [('run_id', 'f' * 32), ('issue', 43), ('workspace', '/wrong'),
                           ('workspace_inode', -1), ('receipt', '/wrong'), ('runner', '/bin/true')]:
            with self.subTest(key=key):
                hooks.write_receipt(self.binding_path, dict(original, **{key: value}))
                with self.assertRaises(ValueError):
                    self.invoke('after')
        self.assertEqual(self.boundary.call_count, 1)
        self.assertNotIn('status:Review', self.tracker.labels)

    def test_receipt_identity_tampering_is_denied(self):
        self.start()
        self.marker()
        original = self.load(self.receipt)
        for key, value in [('run_id', 'f' * 32), ('issue', 43), ('workspace', '/wrong'),
                           ('binding_sha256', '0' * 64)]:
            with self.subTest(key=key):
                hooks.write_receipt(self.receipt, dict(original, **{key: value}))
                with self.assertRaises(ValueError):
                    self.invoke('after')
        self.assertEqual(self.boundary.call_count, 1)

    def test_replaced_workspace_inode_is_denied(self):
        self.start()
        os.chdir(self.workspaces)
        self.workspace.rename(self.workspaces / 'old-workspace')
        self.workspace.mkdir()
        os.chdir(self.workspace)
        self.marker()
        with self.assertRaises(ValueError):
            self.invoke('after')
        self.assertEqual(self.boundary.call_count, 1)

    def test_missing_runner_blocks_before(self):
        del os.environ['IMULAB_CANARY_RUNNER']
        self.assert_blocked('before')
        self.boundary.assert_not_called()

    def test_runner_prepare_failure_blocks(self):
        self.failures['prepare-canary'] = subprocess.CalledProcessError(1, ['mock'])
        self.assert_blocked('before')
        with self.assertRaises(ValueError):
            self.invoke('after')
        self.assertEqual(self.boundary.call_count, 1)

    def test_runner_verify_failure_blocks(self):
        self.start()
        self.marker()
        self.failures['verify-canary'] = subprocess.CalledProcessError(1, ['mock'])
        self.assert_blocked()

    def test_runner_timeout_blocks(self):
        self.start()
        self.marker()
        self.failures['verify-canary'] = subprocess.TimeoutExpired(['mock'], 40)
        self.assert_blocked()

    def test_zero_exit_without_attestation_blocks(self):
        self.start()
        self.marker()
        self.boundary.side_effect = lambda argv, **kw: subprocess.CompletedProcess(argv, 0, b'', b'')
        self.assert_blocked()

    def test_concurrent_after_during_verify_is_denied(self):
        self.start()
        self.marker()
        def concurrent_after():
            with self.assertRaises(ValueError):
                self.invoke('after')
        self.actions['verify-canary'] = concurrent_after
        self.invoke('after')
        self.assertEqual(self.boundary.call_count, 2)
        self.assertEqual(len(self.tracker.comments), 1)

    def test_runner_cannot_be_shell_command(self):
        os.environ['IMULAB_CANARY_RUNNER'] = str(self.runner) + ' --extra ; true'
        self.assert_blocked('before')
        self.boundary.assert_not_called()

    def test_runner_in_workspace_is_denied(self):
        other = self.workspaces / 'runner'
        other.write_bytes(self.runner.read_bytes())
        other.chmod(0o700)
        os.environ['IMULAB_CANARY_RUNNER'] = str(other)
        self.assert_blocked('before')
        self.boundary.assert_not_called()

    def test_writable_runner_is_denied(self):
        self.runner.chmod(0o722)
        self.assert_blocked('before')
        self.boundary.assert_not_called()

    def test_changed_runner_is_denied_before_verify(self):
        self.start()
        self.marker()
        self.runner.write_text('#!/bin/sh\nexit 0\n')
        self.assert_blocked()
        self.assertEqual(self.boundary.call_count, 1)

    def test_environment_cannot_swap_bound_runner(self):
        self.start()
        self.marker()
        os.environ['IMULAB_CANARY_RUNNER'] = '/untrusted/substitute'
        self.invoke('after')
        self.assertEqual(self.load(self.receipt)['status'], 'Review')
        self.assertEqual(self.boundary.call_args.args[0][0], str(self.runner))

    def test_no_completed_model_turn_blocks_even_with_valid_file(self):
        self.start()
        self.marker()
        self.edits['verify-canary'] = lambda e: {k: v for k, v in e.items() if k != 'model_turn'}
        self.assert_blocked()

    def test_quiescence_must_precede_file_read(self):
        self.start()
        (self.workspace / 'CANARY.md').write_bytes(b'writer still active\n')
        self.actions['verify-canary'] = self.marker
        self.invoke('after')
        self.assertEqual(self.load(self.receipt)['status'], 'Review')

    def test_missing_prepare_evidence_blocks(self):
        self.start()
        self.marker()
        receipt = self.load(self.receipt)
        del receipt['prepare_evidence']
        hooks.write_receipt(self.receipt, receipt)
        self.assert_blocked()
        self.assertEqual(self.boundary.call_count, 1)

    def test_symlink_canary_blocks(self):
        self.start()
        outside = self.root / 'outside'
        outside.write_bytes(hooks.MARKER)
        (self.workspace / 'CANARY.md').symlink_to(outside)
        self.assert_blocked()

    def test_hardlinked_canary_blocks(self):
        self.start()
        outside = self.root / 'outside'
        outside.write_bytes(hooks.MARKER)
        os.link(outside, self.workspace / 'CANARY.md')
        self.assert_blocked()

    def test_directory_canary_blocks(self):
        self.start()
        (self.workspace / 'CANARY.md').mkdir()
        self.assert_blocked()

    def test_fifo_canary_blocks_without_hanging(self):
        self.start()
        os.mkfifo(self.workspace / 'CANARY.md')
        self.assert_blocked()

    def test_extra_file_blocks(self):
        self.start()
        self.marker()
        (self.workspace / '.hidden').write_text('extra')
        self.assert_blocked()

    def test_extra_empty_directory_blocks(self):
        self.start()
        self.marker()
        (self.workspace / 'extra').mkdir()
        self.assert_blocked()

    def test_wrong_content_blocks(self):
        self.start()
        (self.workspace / 'CANARY.md').write_bytes(hooks.MARKER + b'extra')
        self.assert_blocked()

    def test_receipt_symlink_is_denied(self):
        self.start()
        saved = self.protected / 'saved.json'
        self.receipt.rename(saved)
        self.receipt.symlink_to(saved)
        with self.assertRaises(ValueError):
            self.invoke('after')
        self.assertEqual(self.boundary.call_count, 1)

    def test_binding_symlink_is_denied(self):
        self.start()
        saved = self.protected / 'binding-saved.json'
        self.binding_path.rename(saved)
        self.binding_path.symlink_to(saved)
        with self.assertRaises(OSError):
            self.invoke('after')
        self.assertEqual(self.boundary.call_count, 1)

    def test_binding_fifo_is_denied_without_hanging(self):
        self.start()
        self.binding_path.unlink()
        os.mkfifo(self.binding_path, 0o600)
        with self.assertRaises(ValueError):
            self.invoke('after')
        self.assertEqual(self.boundary.call_count, 1)

    def test_shared_receipt_directory_is_denied(self):
        self.protected.chmod(0o755)
        with self.assertRaises(ValueError):
            self.invoke('before')
        self.boundary.assert_not_called()

    def test_receipt_in_other_worker_workspace_is_denied(self):
        sibling = self.workspaces / 'GH-43'
        sibling.mkdir(mode=0o700)
        os.environ['IMULAB_CANARY_RECEIPT'] = str(sibling / 'receipt.json')
        with self.assertRaises(ValueError):
            self.invoke('before')
        self.boundary.assert_not_called()

    def test_nonempty_workspace_is_not_admitted(self):
        self.marker()
        with self.assertRaises(ValueError):
            self.invoke('before')
        self.assertFalse(self.receipt.exists())
        self.boundary.assert_not_called()

    def test_blocked_issue_cannot_start(self):
        self.tracker.labels.add('status:Blocked')
        with self.assertRaises(ValueError):
            self.invoke('before')
        self.boundary.assert_not_called()

    def test_closed_issue_cannot_start(self):
        self.tracker.state = 'closed'
        with self.assertRaises(ValueError):
            self.invoke('before')
        self.boundary.assert_not_called()

    def test_publication_failure_never_replays_model_or_hook(self):
        self.start()
        self.marker()
        self.tracker.fail_publication = True
        with self.assertRaises(OSError):
            self.invoke('after')
        result = self.load(self.receipt)
        self.assertEqual(result['status'], 'Review')
        self.assertEqual(result['publication'], 'pending')
        self.assertNotIn('status:Review', self.tracker.labels)
        self.tracker.fail_publication = False
        with self.assertRaises(ValueError):
            self.invoke('after')
        self.assertEqual(self.boundary.call_count, 2)


def evidence_rejection_test(operation, edit):
    def test(self):
        if operation == 'verify-canary':
            self.start()
            self.marker()
        self.edits[operation] = edit
        self.assert_blocked('before' if operation == 'prepare-canary' else 'after')
    return test


# Each rejection gets a fresh attempt and a distinct test result.
for name, operation, edit in [
    ('prepare_no_isolation', 'prepare-canary', lambda e: dict(e, isolated=False)),
    ('prepare_no_prepared', 'prepare-canary', lambda e: dict(e, prepared=False)),
    ('prepare_wrong_run', 'prepare-canary', lambda e: dict(e, run_id='wrong')),
    ('verify_no_isolation', 'verify-canary', lambda e: dict(e, isolated=False)),
    ('verify_no_quiescence', 'verify-canary', lambda e: dict(e, quiescent=False)),
    ('verify_wrong_run', 'verify-canary', lambda e: dict(e, run_id='wrong')),
    ('verify_wrong_issue', 'verify-canary', lambda e: dict(e, issue=43)),
    ('verify_wrong_workspace', 'verify-canary', lambda e: dict(e, workspace='/wrong')),
    ('verify_wrong_binding', 'verify-canary', lambda e: dict(e, binding_sha256='wrong')),
    ('verify_wrong_operation', 'verify-canary', lambda e: dict(e, operation='prepare-canary')),
    ('verify_turn_wrong_run', 'verify-canary', lambda e: dict(e, model_turn=dict(e['model_turn'], run_id='wrong'))),
    ('verify_failed_turn', 'verify-canary', lambda e: dict(e, model_turn=dict(e['model_turn'], status='failed'))),
    ('verify_cancelled_turn', 'verify-canary', lambda e: dict(e, model_turn=dict(e['model_turn'], status='cancelled'))),
    ('verify_untrusted_turn', 'verify-canary', lambda e: dict(e, model_turn=dict(e['model_turn'], source='worker'))),
    ('verify_missing_turn_id', 'verify-canary', lambda e: dict(e, model_turn=dict(e['model_turn'], turn_id=''))),
    ('verify_missing_thread_id', 'verify-canary', lambda e: dict(e, model_turn=dict(e['model_turn'], thread_id=None))),
    ('verify_empty_response', 'verify-canary', lambda e: {}),
    ('verify_nonobject_response', 'verify-canary', lambda e: []),
]:
    setattr(CanaryHookTests, 'test_' + name + '_blocks', evidence_rejection_test(operation, edit))


if __name__ == '__main__':
    unittest.main()

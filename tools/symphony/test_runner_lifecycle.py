"""Offline lifecycle regressions. OS identity/cgroups are explicitly mocked."""
import copy
import hashlib
import io
import json
import os
import pathlib
import stat
import tarfile
import tempfile
import types
import unittest
from unittest.mock import Mock, patch

import bound_io
import hooks
import runner_adapter as adapter
import runner_core as core
import verify

RUN = 'a' * 32
CHECKS = ['granted_write_and_identity', 'protected_directories_and_parent_denied',
          'model_home_and_supervisor_denied', 'parent_process_environment_denied',
          'supervisor_unix_socket_denied', 'detached_descendant_started',
          'live_network_ipv4_denied', 'live_network_ipv6_denied']


def proven_state():
    return {'phase': 'ModelCompleted', 'model_turn': {'run_id': RUN},
            'probe': {'checks': CHECKS[:], 'profile': 'symphony-bound', 'cleanup': {'quiescent': True}}}


class PipeTests(unittest.TestCase):
    def test_partial_pipe_writes_preserve_entire_frame(self):
        chunks = []
        def send(fd, data):
            chunks.append(data[:2]); return min(2, len(data))
        with patch.object(bound_io.os, 'set_blocking'), patch.object(bound_io.os, 'write', side_effect=send), \
             patch.object(bound_io.select, 'select', return_value=([], [7], [])):
            bound_io.write(types.SimpleNamespace(fileno=lambda: 7), {'id': 1})
        self.assertEqual(b''.join(chunks), b'{"id":1}\n')

    def test_stalled_peer_raises_instead_of_blocking_cleanup(self):
        with patch.object(bound_io.os, 'set_blocking'), \
             patch.object(bound_io.select, 'select', return_value=([], [], [])), \
             self.assertRaisesRegex(ValueError, 'deadline'):
            bound_io.write(types.SimpleNamespace(fileno=lambda: 7), {'id': 1})

    def test_internal_rpc_rejects_boolean_response_id(self):
        rpc = object.__new__(bound_io.InternalRPC)
        rpc.process = types.SimpleNamespace(stdin=io.BytesIO())
        rpc.counter = 0
        rpc.events = types.SimpleNamespace(get=lambda **kw: ('server', b'{"id":true,"result":{}}\n'))
        with self.assertRaisesRegex(ValueError, 'identity'):
            rpc.call('initialize', {})


class LifecycleTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='imulab-proposal-test-')
        self.addCleanup(self.temp.cleanup)
        self.base = pathlib.Path(self.temp.name).resolve()
        self.workspace = self.base / 'GH-42'; self.workspace.mkdir()
        self.state_dir = self.base / 'state'; self.state_dir.mkdir()
        self.state = proven_state()
        self.state.update(initial_inventory={}, created_mount_dirs={})
        self.ctx = {'workspace': str(self.workspace), 'run_id': RUN, 'canary': True,
                    'receipt': {'status': 'Verifying'}}
        self.runner = types.SimpleNamespace(
            state=Mock(side_effect=lambda ctx: self.state), no_actors=Mock(),
            directory=lambda ctx: self.state_dir, quiesce=Mock(return_value={'quiescent': True}),
            runtime_guard=Mock(), record=Mock())

    def mount_dirs(self):
        for name in ['.codex', '.agents', '.git']:
            path = self.workspace/name; path.mkdir()
            info = path.stat(); self.state['created_mount_dirs'][name] = [info.st_dev, info.st_ino]

    def root_lstat(self, path):
        info = self.original_lstat(path)
        if path.name in ['.codex', '.agents', '.git']:
            return types.SimpleNamespace(st_mode=info.st_mode, st_uid=0,
                                         st_dev=info.st_dev, st_ino=info.st_ino)
        return info

    def test_mount_directories_removed_only_after_quiescence(self):
        self.mount_dirs(); (self.workspace/'CANARY.md').write_text('IMULAB_STANDARD_OK\n')
        def quiesce(*args):
            self.assertTrue((self.workspace/'.codex').exists())
            self.assertTrue((self.workspace/'.agents').exists())
            self.assertTrue((self.workspace/'.git').exists())
            return {'quiescent': True}
        self.runner.quiesce.side_effect = quiesce
        self.original_lstat = pathlib.Path.lstat
        with patch.object(pathlib.Path, 'lstat', lambda path: self.root_lstat(path)):
            adapter.verify_final(self.runner, self.ctx)
        self.assertEqual([p.name for p in self.workspace.iterdir()], ['CANARY.md'])
        self.assertEqual(self.state['phase'], 'Verified')
        self.assertTrue((self.state_dir/'candidate-0.tar').exists())

    def test_failed_quiescence_never_removes_mount_directory(self):
        self.mount_dirs(); self.runner.quiesce.side_effect = ValueError('still running')
        with self.assertRaisesRegex(ValueError, 'still running'):
            adapter.verify_final(self.runner, self.ctx)
        self.assertTrue((self.workspace/'.codex').exists())
        self.assertTrue((self.workspace/'.agents').exists())
        self.runner.record.assert_not_called()

    def test_worker_payload_in_mount_directory_is_never_removed(self):
        self.mount_dirs(); payload=self.workspace/'.codex/payload.txt'; payload.write_text('retain')
        self.original_lstat = pathlib.Path.lstat
        with patch.object(pathlib.Path, 'lstat', lambda path: self.root_lstat(path)), \
             self.assertRaisesRegex(ValueError, 'never remove'):
            adapter.verify_final(self.runner, self.ctx)
        self.assertEqual(payload.read_text(), 'retain')
        self.runner.record.assert_not_called()

    def test_replaced_mount_directory_identity_is_rejected(self):
        self.mount_dirs(); self.state['created_mount_dirs']['.codex'][1] += 1
        self.original_lstat = pathlib.Path.lstat
        with patch.object(pathlib.Path, 'lstat', lambda path: self.root_lstat(path)), self.assertRaises(ValueError):
            adapter.verify_final(self.runner, self.ctx)
        self.assertTrue((self.workspace/'.codex').exists())

    def test_changed_candidate_bytes_and_deletions_are_recoverable(self):
        (self.workspace/'unchanged.txt').write_text('same')
        (self.workspace/'removed.txt').write_text('delete')
        self.state['initial_inventory']=core.inventory(self.workspace)
        (self.workspace/'removed.txt').unlink()
        (self.workspace/'new.ignored').write_text('synthetic ignored payload')
        (self.workspace/'PROOF.md').write_text('STATUS: Review\n')
        result=adapter.archive(self.runner,self.ctx,0)
        self.assertEqual(result['deleted'], ['removed.txt'])
        with tarfile.open(result['path']) as archive:
            self.assertEqual(set(archive.getnames()), {'new.ignored','PROOF.md'})
            self.assertEqual(archive.extractfile('new.ignored').read(), b'synthetic ignored payload')
        self.assertEqual(stat.S_IMODE(pathlib.Path(result['path']).stat().st_mode), 0o600)
        self.assertEqual(result['sha256'],hashlib.sha256(pathlib.Path(result['path']).read_bytes()).hexdigest())

    def test_archive_never_overwrites_prior_candidate(self):
        adapter.archive(self.runner,self.ctx,0)
        with self.assertRaises(FileExistsError): adapter.archive(self.runner,self.ctx,0)

    def test_archive_rejects_hardlink(self):
        path=self.workspace/'source'; path.write_text('synthetic')
        os.link(path,self.workspace/'alias')
        with self.assertRaisesRegex(ValueError,'Unsafe candidate'): adapter.archive(self.runner,self.ctx,0)

    def test_network_checks_cannot_be_replaced_by_other_probe_names(self):
        self.state['probe']['checks'][-1]='arbitrary-extra'
        with self.assertRaises(ValueError): adapter.require_probe(self.state)

    def test_model_proof_from_different_run_never_archives(self):
        self.state['model_turn']['run_id']='b'*32
        with patch.object(adapter,'archive') as archive, self.assertRaisesRegex(ValueError,'another run'):
            adapter.verify_final(self.runner,self.ctx)
        archive.assert_not_called()

    def test_hook_finalization_follows_terminal_receipt_and_verification(self):
        events=[]; binding={'workspace':str(self.workspace),'ticket':{},'dispatch':{}}
        receipt={'status':'Running'}
        def record(path,value): events.append(value['status'])
        def finalize(value): self.assertEqual(events[-1], 'Review'); events.append('finalize')
        with patch.dict(os.environ,{'IMULAB_WORKSPACE_ROOT':str(self.base),'IMULAB_RECEIPT_ROOT':str(self.state_dir)}), \
             patch.object(hooks,'load_binding',return_value=(None,None,binding,receipt)), \
             patch.object(hooks,'write_receipt',side_effect=record), patch.object(hooks,'check_bound_run'), \
             patch.object(verify,'verify',return_value={'status':'Review'}), \
             patch.object(hooks,'finalize_runner',side_effect=finalize):
            hooks.after_run()
        self.assertEqual(events,['Verifying','Review','finalize'])

    def test_hook_cleanup_failure_changes_review_to_blocked(self):
        events=[]; binding={'workspace':str(self.workspace),'ticket':{},'dispatch':{}}
        with patch.dict(os.environ,{'IMULAB_WORKSPACE_ROOT':str(self.base),'IMULAB_RECEIPT_ROOT':str(self.state_dir)}), \
             patch.object(hooks,'load_binding',return_value=(None,None,binding,{'status':'Running'})), \
             patch.object(hooks,'write_receipt',side_effect=lambda path,value: events.append(value['status'])), \
             patch.object(hooks,'check_bound_run'), patch.object(verify,'verify',return_value={'status':'Review'}), \
             patch.object(hooks,'finalize_runner',side_effect=ValueError('cleanup failed')), self.assertRaises(ValueError):
            hooks.after_run()
        self.assertEqual(events,['Verifying','Review','Blocked'])


if __name__ == '__main__':
    unittest.main()

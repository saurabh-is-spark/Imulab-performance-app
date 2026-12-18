"""Four TL regressions, using disposable synthetic repositories; no external calls."""
import contextlib
import hashlib
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import control
import hooks
import integrity
import test_control
import verify


@contextlib.contextmanager
def chdir(path):
    old = pathlib.Path.cwd()
    os.chdir(path)
    try:
        yield
    finally:
        os.chdir(old)


class RepoCase(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix='imulab-symphony-regression-')
        self.addCleanup(temp.cleanup)
        self.root = pathlib.Path(temp.name).resolve()
        self.workspace_root = self.root/'workspaces'
        self.cwd = self.workspace_root/'GH-42'
        self.cwd.mkdir(parents=True)
        self.receipts = self.root/'receipts'
        self.receipts.mkdir()
        self.g('init', '-q')
        self.g('config', 'user.name', 'Synthetic test')
        self.g('config', 'user.email', 'synthetic@example.invalid')
        self.g('checkout', '-q', '-b', 'codex/symphony/core-03')
        (self.cwd/'tests/owned').mkdir(parents=True)
        (self.cwd/'src').mkdir()
        (self.cwd/'tests/owned/original.txt').write_text('original\n')
        (self.cwd/'src/core.txt').write_text('runtime baseline\n')
        (self.cwd/'protected.txt').write_text('TL baseline\n')
        (self.cwd/'.gitignore').write_text('*.ignored\n')
        self.g('add', '.')
        self.g('commit', '-qm', 'Synthetic baseline')
        self.base = self.g('rev-parse', 'HEAD').strip()
        self.ticket = {'id': 'CORE-03', 'owner': 'CORE', 'dependencies': ['TL-02'],
                       'external_gates': [], 'scope': 'Pilot', 'start': 'Fixtures',
                       'existing_sprint_reserved': False, 'user_hold': False}
        self.dispatch = {'base': self.base, 'phase': 'implementation', 'completion_target': 'bounded_scope',
                         'bounded_scope': {'description': 'synthetic validation', 'acceptance_criteria': ['synthetic proof']},
                         'allowed_paths': ['tests/owned/', 'src/core.txt'],
                         'tests': [{'argv': [sys.executable, '-c', 'pass']}]}
        self.authority = self.root/'authority'
        (self.authority/'sprint').mkdir(parents=True)
        (self.authority/'OWNERSHIP.md').write_text('synthetic authority\n')
        ownership = {'source': 'OWNERSHIP.md', 'sourceSha256': hashlib.sha256((self.authority/'OWNERSHIP.md').read_bytes()).hexdigest(),
                     'existingFiles': {'protected.txt': {'owner': 'TL'}, '.gitignore': {'owner': 'TL'},
                                       'src/core.txt': {'owner': 'CORE'}, 'tests/owned/original.txt': {'owner': 'CORE'}},
                     'newExactFiles': {}, 'newPrefixes': [{'prefix': 'tests/owned/', 'owner': 'CORE'}]}
        (self.authority/'sprint/ownership.json').write_text(json.dumps(ownership))
        patch = mock.patch.multiple(control, ROOT=self.authority, CANON=self.authority)
        patch.start()
        self.addCleanup(patch.stop)
        # These tests exercise final inventories using synthetic malicious tests.
        # The OS launcher is tested separately; this mock is not isolation proof.
        self.test_runner = mock.patch.object(verify, 'execute_test', side_effect=lambda workspace, binding, spec, cwd, env:
            subprocess.run(spec['argv'], cwd=cwd, env=env, stdout=subprocess.PIPE,
                           stderr=subprocess.STDOUT, timeout=spec.get('timeout', 300)))
        self.test_runner.start()
        # Root finalization is an OS boundary, tested with explicit mocks separately.
        self.finalizer = mock.patch.object(hooks, "finalize_runner")
        self.finalizer.start()
        self.addCleanup(self.finalizer.stop)
        self.addCleanup(self.test_runner.stop)

    def g(self, *args):
        return subprocess.check_output(['git', *args], cwd=self.cwd, stderr=subprocess.DEVNULL).decode()

    def bind(self, script='pass'):
        self.dispatch['tests'] = [{'argv': [sys.executable, '-c', script]}]
        integrity.validate_checkout(self.cwd, self.ticket, self.dispatch, clean=True)
        _, self.receipt_path, self.binding = integrity.bind_run(
            self.cwd, self.workspace_root, self.receipts, self.ticket, self.dispatch, {})
        (self.cwd/'PROOF.md').write_text('STATUS: Review\nBefore tests\n')

    def verify(self):
        return verify.verify(self.cwd, self.ticket, self.dispatch, self.binding,
                             lambda: integrity.validate_binding(self.cwd, self.binding))

    def after(self):
        env = {'IMULAB_WORKSPACE_ROOT': str(self.workspace_root), 'IMULAB_RECEIPT_ROOT': str(self.receipts)}
        with mock.patch.dict(os.environ, env), chdir(self.cwd), mock.patch.object(
                hooks, 'check_bound_run', side_effect=lambda b: integrity.validate_binding(self.cwd, b)):
            hooks.after_run()
        return json.loads(self.receipt_path.read_text())


class FinalFiles(RepoCase):
    def test_test_created_ignored_unowned_file_denied(self):
        self.bind("from pathlib import Path; Path('escape.ignored').write_text('new')")
        with self.assertRaisesRegex(ValueError, 'Ownership violation'): self.verify()

    def test_test_modified_tl_file_denied(self):
        self.bind("from pathlib import Path; Path('protected.txt').write_text('changed')")
        with self.assertRaisesRegex(ValueError, 'Ownership violation protected'): self.verify()

    def test_test_deleted_tl_file_denied(self):
        self.bind("from pathlib import Path; Path('protected.txt').unlink()")
        with self.assertRaisesRegex(ValueError, 'Ownership violation protected'): self.verify()

    def test_final_allowed_add_modify_delete_and_proof_hashed(self):
        self.bind("from pathlib import Path; Path('tests/owned/original.txt').unlink(); "
                  "Path('tests/owned/new.ignored').write_text('new'); Path('src/core.txt').write_text('changed'); "
                  "Path('PROOF.md').write_text('STATUS: Review\\nFinal proof\\n')")
        result = self.verify()
        self.assertEqual(result['final_files']['tests/owned/original.txt']['state'], 'deleted')
        self.assertEqual(result['final_files']['tests/owned/new.ignored']['state'], 'added')
        self.assertEqual(result['final_files']['src/core.txt']['sha256'], hashlib.sha256(b'changed').hexdigest())
        self.assertEqual(result['proof_sha256'], hashlib.sha256((self.cwd/'PROOF.md').read_bytes()).hexdigest())
        self.assertIn('PROOF.md', result['test_changed_paths'])
        self.assertFalse(result['parent_complete'])

    def test_final_review_marker_removed_denied(self):
        self.bind("from pathlib import Path; Path('PROOF.md').write_text('STATUS: Blocked')")
        with self.assertRaisesRegex(ValueError, 'Final proof'): self.verify()

    def test_final_proof_deleted_denied(self):
        self.bind("from pathlib import Path; Path('PROOF.md').unlink()")
        with self.assertRaises(FileNotFoundError): self.verify()

    def test_test_created_symlink_denied(self):
        self.bind("from pathlib import Path; Path('tests/owned/link').symlink_to('../../protected.txt')")
        with self.assertRaisesRegex(ValueError, 'Symlink'): self.verify()

    def test_test_modified_metadata_denied(self):
        self.bind("from pathlib import Path; p=Path('SYMPHONY_TASK.json'); p.chmod(0o644); p.write_text('{}')")
        with self.assertRaisesRegex(ValueError, 'metadata changed'): self.verify()

    def test_missing_application_test_groups_detected_after_tests(self):
        self.bind("from pathlib import Path; p=Path('imulab-client/test/core/new.txt'); p.parent.mkdir(parents=True); p.write_text('new')")
        self.dispatch['allowed_paths'].append('imulab-client/test/core/')
        p = self.authority/'sprint/ownership.json'
        mapping = json.loads(p.read_text())
        mapping['newPrefixes'].append({'prefix': 'imulab-client/test/core/', 'owner': 'CORE'})
        p.write_text(json.dumps(mapping))
        with self.assertRaisesRegex(ValueError, 'Required baseline'): self.verify()

    def test_fixture_phase_rejects_runtime_change(self):
        self.dispatch['phase'] = 'fixtures'
        self.bind("from pathlib import Path; Path('src/core.txt').write_text('runtime change')")
        with self.assertRaisesRegex(ValueError, 'Fixture phase'): self.verify()

    def test_fixture_evidence_cannot_complete_parent(self):
        self.dispatch['phase'] = 'fixtures'
        self.bind("from pathlib import Path; Path('tests/owned/new.txt').write_text('synthetic')")
        result = self.verify()
        self.assertEqual(result['phase'], 'fixtures')
        self.assertEqual(result['review_scope'], 'bounded_scope')
        self.assertFalse(result['parent_complete'])

    def test_nonzero_test_still_revalidates_final_paths(self):
        self.bind("from pathlib import Path; Path('protected.txt').write_text('changed'); raise SystemExit(1)")
        with self.assertRaisesRegex(ValueError, 'Ownership violation'): self.verify()


class IsolatedTestExecution(RepoCase):
    def setUp(self):
        super().setUp()
        self.test_runner.stop()
        self.bind()
        self.launcher = self.root/'trusted-test-runner'
        self.launcher.write_text('#!/bin/sh\nexit 0\n')
        self.launcher.chmod(0o755)

    def run_test(self):
        return verify.execute_test(self.cwd, self.binding, self.dispatch['tests'][0], self.cwd, {'CI': '1'})

    def test_missing_runner_never_executes_as_supervisor(self):
        with mock.patch.dict(os.environ, {}, clear=True), mock.patch.object(verify.subprocess, 'run') as command:
            with self.assertRaisesRegex(ValueError, 'not configured'): self.run_test()
            command.assert_not_called()

    def test_workspace_runner_is_rejected(self):
        candidate = self.cwd/'runner'
        candidate.write_text('#!/bin/sh\nexit 0\n')
        candidate.chmod(0o755)
        with mock.patch.dict(os.environ, {'IMULAB_RUNNER_TEST': str(candidate)}):
            with self.assertRaisesRegex(ValueError, 'unavailable'): self.run_test()

    def test_symlink_into_workspace_is_rejected(self):
        candidate = self.cwd/'runner'
        candidate.write_text('#!/bin/sh\nexit 0\n')
        candidate.chmod(0o755)
        self.launcher.unlink()
        self.launcher.symlink_to(candidate)
        with mock.patch.dict(os.environ, {'IMULAB_RUNNER_TEST': str(self.launcher)}):
            with self.assertRaisesRegex(ValueError, 'unavailable'): self.run_test()

    def test_relative_or_nonexecutable_runner_is_rejected(self):
        with mock.patch.dict(os.environ, {'IMULAB_RUNNER_TEST': 'runner'}):
            with self.assertRaisesRegex(ValueError, 'absolute'): self.run_test()
        self.launcher.chmod(0o644)
        with mock.patch.dict(os.environ, {'IMULAB_RUNNER_TEST': str(self.launcher)}):
            with self.assertRaisesRegex(ValueError, 'unavailable'): self.run_test()

    def test_exact_run_and_test_are_passed_without_shell(self):
        spec = self.dispatch['tests'][0]
        with mock.patch.dict(os.environ, {'IMULAB_RUNNER_TEST': str(self.launcher)}), \
             mock.patch.object(verify.subprocess, 'run', return_value=subprocess.CompletedProcess([], 0, b'ok')) as command:
            self.assertEqual(self.run_test().returncode, 0)
            args, kwargs = command.call_args
            self.assertEqual(args[0][:5], [str(self.launcher), '--workspace', str(self.cwd), '--run-id', self.binding['run_id']])
            self.assertEqual(args[0][5:], ['--test-index', '0'])
            self.assertEqual(kwargs['env'], {'CI': '1'})
            self.assertNotIn('shell', kwargs)

    def test_runner_failure_never_falls_back(self):
        with mock.patch.dict(os.environ, {'IMULAB_RUNNER_TEST': str(self.launcher)}), \
             mock.patch.object(verify.subprocess, 'run', return_value=subprocess.CompletedProcess([], 7, b'denied')) as command:
            self.assertEqual(self.run_test().returncode, 7)
            self.assertEqual(command.call_count, 1)

    def test_unbound_test_cannot_reach_launcher(self):
        with mock.patch.dict(os.environ, {'IMULAB_RUNNER_TEST': str(self.launcher)}), \
             mock.patch.object(verify.subprocess, 'run') as command:
            with self.assertRaisesRegex(ValueError, 'protected run binding'):
                verify.execute_test(self.cwd, self.binding, {'argv': ['unapproved']}, self.cwd, {})
            command.assert_not_called()


class CheckoutAndHistory(RepoCase):
    def test_actual_head_required(self):
        self.dispatch['base'] = 'a'*40
        with self.assertRaisesRegex(ValueError, 'Actual HEAD'):
            integrity.validate_checkout(self.cwd, self.ticket, self.dispatch, clean=True)

    def test_expected_branch_required(self):
        self.g('checkout', '-qb', 'wrong-branch')
        with self.assertRaisesRegex(ValueError, 'Unexpected branch'):
            integrity.validate_checkout(self.cwd, self.ticket, self.dispatch, clean=True)

    def test_remote_denied(self):
        self.g('remote', 'add', 'unexpected', str(self.root/'no-network'))
        with self.assertRaisesRegex(ValueError, 'remote'):
            integrity.validate_checkout(self.cwd, self.ticket, self.dispatch, clean=True)

    def test_dirty_tracked_checkout_denied(self):
        (self.cwd/'src/core.txt').write_text('dirty')
        with self.assertRaisesRegex(ValueError, 'clean checkout'):
            integrity.validate_checkout(self.cwd, self.ticket, self.dispatch, clean=True)

    def test_untracked_checkout_denied(self):
        (self.cwd/'untracked').write_text('dirty')
        with self.assertRaisesRegex(ValueError, 'clean checkout'):
            integrity.validate_checkout(self.cwd, self.ticket, self.dispatch, clean=True)

    def test_unknown_ignored_input_denied(self):
        (self.cwd/'unknown.ignored').write_text('dirty')
        with self.assertRaisesRegex(ValueError, 'Unreviewed ignored'):
            integrity.validate_checkout(self.cwd, self.ticket, self.dispatch, clean=True)

    def history(self):
        old = self.base
        (self.cwd/'tests/owned/dep').write_text('dependency')
        self.g('add', '.'); self.g('commit', '-qm', 'Accepted predecessor')
        dep = self.g('rev-parse', 'HEAD').strip()
        (self.cwd/'tests/owned/freeze').write_text('freeze')
        self.g('add', '.'); self.g('commit', '-qm', 'Synthetic freeze')
        freeze = self.g('rev-parse', 'HEAD').strip()
        settings = {'dispatch': {self.ticket['id']: {**self.dispatch, 'base': freeze}},
                    'wave1_integration': {'commit': old}, 'accepted': {'TL-02': {'commit': dep}},
                    'tl02_freeze': {'commit': freeze}}
        return settings, old, dep, freeze

    def test_accepted_commits_and_freeze_must_be_ancestors(self):
        settings, old, _, _ = self.history()
        integrity.validate_ancestry(self.ticket, settings, self.cwd)
        settings['dispatch']['CORE-03']['base'] = old
        with self.assertRaises(ValueError): integrity.validate_ancestry(self.ticket, settings, self.cwd)

    def test_missing_predecessor_commit_denied(self):
        settings, _, _, _ = self.history(); settings['accepted']['TL-02']['commit'] = 'a'*40
        with self.assertRaises(subprocess.CalledProcessError):
            integrity.validate_ancestry(self.ticket, settings, self.cwd)

    def test_unmerged_freeze_denied_with_predecessor_present(self):
        settings, _, dep, _ = self.history(); settings['dispatch']['CORE-03']['base'] = dep
        with self.assertRaisesRegex(ValueError, 'TL-02 freeze'):
            integrity.validate_ancestry(self.ticket, settings, self.cwd)


class RunIdentity(RepoCase):
    def test_before_after_lifecycle_uses_one_supervisor_binding(self):
        ev={'approved_by':'synthetic TL','evidence':'synthetic proof'}
        self.dispatch.update(ev)
        settings={'enabled':True,'enabled_scopes':['Pilot'],'released_tickets':['CORE-03'],
                  'wave1_integration':{**ev,'commit':self.base},'canary':ev,
                  'isolated_runner':{**ev,'enforced':True},'artifact_hashes':{},
                  'tl02_freeze':{**ev,'status':'frozen','version':'synthetic','commit':self.base},
                  'accepted':{'TL-02':{**ev,'phase':'implementation','parent_complete':True,'commit':self.base}},
                  'dispatch':{'CORE-03':self.dispatch}}
        config=self.root/'control.json';config.write_text(json.dumps(settings))
        raw=[{'number':42,'body':'<!-- imulab-ticket:CORE-03 -->','state':'open',
              'labels':[{'name':v} for v in ['symphony:managed','symphony:wave2','symphony:eligible','status:Ready']]},
             {'number':43,'body':'<!-- imulab-ticket:TL-02 -->','state':'closed','labels':[{'name':'status:Done'}]}]
        env={'IMULAB_WORKSPACE_ROOT':str(self.workspace_root),'IMULAB_RECEIPT_ROOT':str(self.receipts),
             'IMULAB_CONTROL_FILE':str(config),'IMULAB_SOURCE_MIRROR':str(self.cwd)}
        with mock.patch.dict(os.environ,env), chdir(self.cwd), \
             mock.patch.object(control,'load_manifest',return_value={'tickets':[self.ticket]}) as sources, \
             mock.patch.object(control,'GitHub') as api, mock.patch.object(hooks,'enforce') as enforcer:
            api.return_value.issues.return_value=raw
            with mock.patch.object(sys,'argv',['hooks.py','before']):hooks.main()
            (self.cwd/'PROOF.md').write_text('STATUS: Review\nSynthetic scope only\n')
            hooks.after_run()
            self.assertGreaterEqual(sources.call_count,4)
            self.assertGreaterEqual(enforcer.call_count,4)
        result=json.loads((self.receipts/'CORE-03.json').read_text())
        self.assertEqual(result['status'],'Review')
        self.assertFalse(result['parent_complete'])
        self.assertEqual(result['issue_number'],42)

    def test_after_run_ignores_task_ticket_for_receipt_selection(self):
        self.bind()
        other = self.receipts/'LAB-05.json'; other.write_text('{"status":"Running","sentinel":true}')
        target = self.cwd/'SYMPHONY_TASK.json'; target.chmod(0o644)
        target.write_text('{"ticket":{"id":"LAB-05"}}')
        self.assertEqual(self.after()['status'], 'Blocked')
        self.assertEqual(json.loads(other.read_text()), {'status': 'Running', 'sentinel': True})

    def test_receipt_run_id_swap_denied(self):
        self.bind(); record = json.loads(self.receipt_path.read_text()); record['run_id'] = 'other'
        self.receipt_path.write_text(json.dumps(record))
        with self.assertRaisesRegex(ValueError, 'binding mismatch'):
            integrity.load_binding(self.cwd, self.workspace_root, self.receipts)

    def test_binding_workspace_swap_denied(self):
        self.bind(); path = self.receipts/'bindings/GH-42.json'; binding = json.loads(path.read_text())
        binding['workspace'] = str(self.root/'other'); path.write_text(json.dumps(binding))
        with self.assertRaises(ValueError): integrity.load_binding(self.cwd, self.workspace_root, self.receipts)

    def test_binding_revalidated_after_tests(self):
        self.bind("from pathlib import Path; p=Path('.symphony-base'); p.chmod(0o644); p.write_text('forged')")
        result = self.after()
        self.assertEqual(result['status'], 'Blocked'); self.assertIn('metadata changed', result['reason'])

    def test_successful_review_stays_bound_and_cannot_replay(self):
        self.bind(); result = self.after()
        self.assertEqual(result['status'], 'Review')
        self.assertEqual(result['run_id'], self.binding['run_id'])
        with self.assertRaisesRegex(ValueError, 'finalized'): self.after()


class SourcePins(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix='imulab-symphony-source-test-'); self.addCleanup(temp.cleanup)
        self.root = pathlib.Path(temp.name); self.settings = {'artifact_hashes': {}}
        for relative in control.ARTIFACTS:
            target = self.root/relative; target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(control.ROOT/relative, target)
            self.settings['artifact_hashes'][relative] = hashlib.sha256(target.read_bytes()).hexdigest()
        patch = mock.patch.multiple(control, ROOT=self.root, CANON=self.root/'docs/technical-lead', OUT=self.root/'docs/symphony')
        patch.start(); self.addCleanup(patch.stop)

    def test_unchanged_reviewed_sources_match(self):
        self.assertEqual(len(control.load_manifest(self.settings)['tickets']), 72)

    def test_manifest_tamper_denied_with_old_source_hash(self):
        p = control.OUT/'backlog.json'; v = json.loads(p.read_text())
        v['tickets'][0]['acceptance_criteria'] = 'tampered'; p.write_text(json.dumps(v))
        with self.assertRaisesRegex(ValueError, 'Source/manifest'): control.load_manifest(self.settings)

    def test_source_change_after_export_denied(self):
        p = control.CANON/'BACKLOG.md'; p.write_text(p.read_text()+'\nchanged\n')
        with self.assertRaisesRegex(ValueError, 'Source/manifest'): control.load_manifest(self.settings)

    def test_ownership_source_change_denied_by_fresh_pin(self):
        p = control.CANON/'OWNERSHIP.md'; p.write_text(p.read_text()+'\nchanged\n')
        with self.assertRaisesRegex(ValueError, 'artifact hash'): control.load_manifest(self.settings)

    def test_fresh_hook_rejects_changed_source_before_tracker_access(self):
        workspace=(self.root/'workspaces/GH-42').resolve();workspace.mkdir(parents=True)
        conf=self.root/'control.json';conf.write_text(json.dumps(self.settings))
        (control.CANON/'BACKLOG.md').write_text('changed after export')
        env={'IMULAB_WORKSPACE_ROOT':str(workspace.parent),'IMULAB_CONTROL_FILE':str(conf)}
        with mock.patch.dict(os.environ,env), chdir(workspace), mock.patch.object(control,'GitHub') as api:
            with self.assertRaises(ValueError):hooks.admission()
            api.assert_not_called()

    def test_missing_manifest_pin_denied(self):
        self.settings['artifact_hashes'].pop('docs/symphony/backlog.json')
        with self.assertRaisesRegex(ValueError, 'artifact hash'): control.load_manifest(self.settings)


class Phases(unittest.TestCase):
    setUp = test_control.Gates.setUp

    def test_implementation_requires_real_freeze_record(self):
        self.c['tl02_freeze'] = {'status': 'not_frozen', 'version': '1.0.0-rc.1'}
        self.assertIn('TL-02 freeze not accepted', control.ready(self.t, self.i, self.c))

    def test_historical_start_preserved_while_implementation_can_be_released(self):
        self.t['start'] = 'Fixtures'; self.assertEqual(control.ready(self.t, self.i, self.c), [])

    def test_fixture_subset_required_and_cannot_finish_parent(self):
        d = self.c['dispatch']['LAB-05']; d.update(phase='fixtures', fixture_dependencies=[], fixture_external_gates=[])
        self.c['tl02_freeze'] = None; self.c['accepted'] = {}
        self.assertEqual(control.ready(self.t, self.i, self.c), [])
        d['completion_target'] = 'parent'; self.assertIn('fixtures cannot finish parent', control.ready(self.t, self.i, self.c))

    def test_verifying_receipt_does_not_revoke_admission_during_tests(self):
        self.c['receipts']={'LAB-05':{'status':'Verifying'}}
        self.assertEqual(control.ready(self.t,self.i,self.c),[])

    def test_fixture_acceptance_cannot_satisfy_dependency(self):
        self.c['accepted']['CORE-04'].update(phase='fixtures', parent_complete=False)
        self.assertIn('unaccepted dependency CORE-04', control.ready(self.t, self.i, self.c))

    def test_unknown_execution_phase_denied(self):
        self.c['dispatch']['LAB-05']['phase'] = 'auto'; self.assertTrue(control.ready(self.t, self.i, self.c))


if __name__ == '__main__': unittest.main()

"""Offline reporting cannot become an activation or leak credential contents."""
import contextlib
import io
import json
import pathlib
import tempfile
import unittest
from unittest import mock

import control
import preflight


class PreparationReport(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix='imulab-preflight-test-')
        self.addCleanup(temp.cleanup)
        self.root = pathlib.Path(temp.name)
        self.binary = self.root/'binary'
        self.binary.write_bytes(b'synthetic binary, never execute')
        docs = self.root/'docs/symphony'
        docs.mkdir(parents=True)
        self.settings = json.loads((preflight.ROOT/'docs/symphony/control.example.json').read_text())
        self.payload = json.loads((preflight.ROOT/'docs/symphony/issues.import.json').read_text())
        self.manifest = control.load_manifest()
        (docs/'control.example.json').write_text(json.dumps(self.settings))
        (docs/'issues.import.json').write_text(json.dumps(self.payload))
        (docs/'versions.json').write_text(json.dumps({
            'codex_binary_path_at_verification': str(self.binary),
            'codex_binary_sha256': preflight.digest(self.binary),
            'symphony_binary_sha256': preflight.digest(self.binary)}))
        self.env = {'IMULAB_SYMPHONY_BIN': str(self.binary)}
        patch = mock.patch.object(preflight, 'ROOT', self.root)
        patch.start()
        self.addCleanup(patch.stop)
        patch = mock.patch.object(control, 'load_manifest', return_value=self.manifest)
        self.loader = patch.start()
        self.addCleanup(patch.stop)

    def save(self, name, content):
        (self.root/'docs/symphony'/name).write_text(json.dumps(content))

    def test_passing_local_checks_never_authorize_dispatch(self):
        result = preflight.report(self.env)
        self.assertTrue(result['offline_checks_pass'])
        self.assertEqual(result['ticket_count'], 72)
        self.assertFalse(result['activation_authorized'])
        self.assertFalse(result['coding_dispatch_performed'])
        self.assertFalse(result['network_requests_performed'])

    def test_accidental_release_or_enable_fails(self):
        for key, value in [('enabled', True), ('released_tickets', ['CORE-04']),
                           ('dispatch', {'CORE-04': {}}), ('external', {'V-02': {'status': 'verified'}})]:
            with self.subTest(key=key):
                changed = dict(self.settings, **{key: value})
                self.save('control.example.json', changed)
                self.assertFalse(preflight.report(self.env)['offline_checks_pass'])

    def test_source_drift_fails_without_printing_source(self):
        self.loader.side_effect = ValueError('potential-private-configuration')
        result = preflight.report(self.env)
        self.assertFalse(result['offline_checks_pass'])
        self.assertNotIn('potential-private-configuration', json.dumps(result))

    def test_imported_eligibility_duplicate_or_changed_acceptance_fails(self):
        for mutation in ('eligible', 'duplicate', 'acceptance'):
            with self.subTest(mutation=mutation):
                payload = json.loads(json.dumps(self.payload))
                if mutation == 'eligible': payload[0]['labels'].append('symphony:eligible')
                elif mutation == 'duplicate': payload[0] = payload[1]
                else: payload[0]['body'] = '<!-- imulab-ticket:{} -->'.format(payload[0]['ticket_id'])
                self.save('issues.import.json', payload)
                self.assertFalse(preflight.report(self.env)['offline_checks_pass'])

    def test_changed_or_missing_binary_fails(self):
        self.binary.write_bytes(b'changed')
        self.assertFalse(preflight.report(self.env)['offline_checks_pass'])
        self.binary.unlink()
        self.assertFalse(preflight.report(self.env)['offline_checks_pass'])

    def test_credential_values_never_emitted_and_verifier_never_executed(self):
        sentinel = self.root/'should-not-exist'
        runner = self.root/'untrusted-verifier'
        runner.write_text('#!/bin/sh\ntouch '+str(sentinel)+'\n')
        runner.chmod(0o700)
        self.env.update(IMULAB_TRACKER_READ_TOKEN='SENSITIVE_READ_TOKEN',
                        IMULAB_TRACKER_WRITE_TOKEN='SENSITIVE_WRITE_TOKEN',
                        IMULAB_RUNNER_VERIFY=str(runner))
        result = preflight.report(self.env)
        rendered = json.dumps(result)
        self.assertNotIn('SENSITIVE_', rendered)
        self.assertNotIn(str(runner), rendered)
        self.assertFalse(sentinel.exists())
        self.assertTrue(result['environment_presence_only']['IMULAB_RUNNER_VERIFY'])
        self.assertTrue(any('OS isolation' in s for s in result['unverified']))
        self.assertFalse(result['activation_authorized'])

    def test_cli_failure_exit_is_nonzero_and_json(self):
        self.loader.side_effect = ValueError('drift')
        out = io.StringIO()
        with mock.patch.dict('os.environ', self.env, clear=True), contextlib.redirect_stdout(out):
            code = preflight.main()
        self.assertEqual(code, 1)
        self.assertFalse(json.loads(out.getvalue())['offline_checks_pass'])


if __name__ == '__main__':
    unittest.main()

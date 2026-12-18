#!/usr/bin/env python3
"""Read-only, offline preparation report. Never an activation/isolation attestation."""
import hashlib
import json
import os
import pathlib
import sys

import control

ROOT = pathlib.Path(__file__).resolve().parents[2]


def digest(path):
    value = hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            value.update(block)
    return value.hexdigest()


def binary_check(path, expected):
    if not path:
        return 'NOT_CONFIGURED'
    try:
        return 'PASS' if digest(pathlib.Path(path)) == expected else 'FAIL'
    except OSError:
        return 'FAIL'


def report(environ=None):
    env = os.environ if environ is None else environ
    checks = {}
    checks['source_and_manifest'] = 'FAIL'
    checks['disabled_example'] = 'FAIL'
    checks['import_mapping'] = 'FAIL'
    count = None
    try:
        settings = json.loads((ROOT/'docs/symphony/control.example.json').read_text())
        checks['disabled_example'] = 'PASS' if (
            settings.get('enabled') is False and not settings.get('released_tickets')
            and not settings.get('dispatch') and not settings.get('accepted')
            and not settings.get('external')
            and (settings.get('tl02_freeze') or {}).get('status') == 'not_frozen'
        ) else 'FAIL'
        manifest = control.load_manifest(settings)
        tickets = {item['id']: item for item in manifest['tickets']}
        count = len(tickets)
        checks['source_and_manifest'] = 'PASS'
        payload = json.loads((ROOT/'docs/symphony/issues.import.json').read_text())
        valid = len(payload) == count and len({p['ticket_id'] for p in payload}) == count
        for item in payload:
            ticket = tickets.get(item['ticket_id'], {})
            valid = valid and (
                control.ticket_id(item) == ticket.get('id')
                and item['title'] == '[{}] {}'.format(ticket.get('id'), ticket.get('title'))
                and 'symphony:eligible' not in item['labels']
                and all(str(ticket.get(key, 'MISSING')) in item['body'] for key in (
                    'owner', 'priority', 'scope', 'start', 'description',
                    'dependencies_raw', 'acceptance_criteria'))
            )
        checks['import_mapping'] = 'PASS' if valid else 'FAIL'
    except (OSError, ValueError, KeyError, TypeError):
        # Do not print arbitrary configuration content or exception messages.
        pass
    try:
        versions = json.loads((ROOT/'docs/symphony/versions.json').read_text())
        checks['codex_binary_pin'] = binary_check(
            env.get('IMULAB_CODEX_BIN') or versions['codex_binary_path_at_verification'],
            versions['codex_binary_sha256'])
        checks['symphony_binary_pin'] = binary_check(
            env.get('IMULAB_SYMPHONY_BIN'), versions['symphony_binary_sha256'])
    except (OSError, ValueError, KeyError, TypeError):
        checks['codex_binary_pin'] = checks['symphony_binary_pin'] = 'FAIL'

    # Presence is explicitly not proof of scope, validity, enforcement or account access.
    presence = {name: bool(env.get(name)) for name in (
        'IMULAB_TRACKER_READ_TOKEN', 'IMULAB_TRACKER_WRITE_TOKEN',
        'IMULAB_RUNNER_VERIFY', 'IMULAB_RUNNER_TEST', 'IMULAB_CANARY_RUNNER',
        'IMULAB_AGENT_HOME', 'IMULAB_SOURCE_MIRROR',
        'IMULAB_WORKSPACE_ROOT', 'IMULAB_RECEIPT_ROOT', 'IMULAB_CONTROL_FILE')}
    checks['isolated_codex_profile'] = 'NOT_CONFIGURED'
    if env.get('IMULAB_AGENT_HOME'):
        try:
            home = pathlib.Path(env['IMULAB_AGENT_HOME']).resolve()
            personal = pathlib.Path.home()/'.codex'
            checks['isolated_codex_profile'] = 'PASS' if (
                home != personal.resolve()
                and (home/'config.toml').read_bytes() == (ROOT/'tools/symphony/codex-config.toml').read_bytes()
            ) else 'FAIL'
        except OSError:
            checks['isolated_codex_profile'] = 'FAIL'

    return {
        'kind': 'offline_preparation_only',
        'activation_authorized': False,
        'coding_dispatch_performed': False,
        'network_requests_performed': False,
        'ticket_count': count,
        'offline_checks_pass': count == 72 and 'FAIL' not in checks.values(),
        'checks': checks,
        'environment_presence_only': presence,
        'unverified': [
            'GitHub token validity, scopes, installation and repository protections',
            'Worker OS isolation, protected control/receipts, credential separation and egress',
            'Actual runner verifier implementation and quiescence enforcement',
            'Sanitized source mirror contents and accepted-commit ancestry',
            'Dedicated runner ChatGPT authentication and model access',
            'Real GitHub-backed Symphony canary and TL acceptance',
            'Per-ticket TL release, dependency evidence and applicable TL-02 freeze',
        ],
        'note': 'PASS covers only the named local check. Presence and offline_checks_pass never permit activation. No credentials are read from files or emitted; no supplied executable is run.',
    }


def main():
    result = report()
    print(json.dumps(result, indent=2))
    return 0 if result['offline_checks_pass'] else 1


if __name__ == '__main__':
    sys.exit(main())

#!/usr/bin/env python3
"""Trusted host hooks. Supervisor files must be inaccessible to worker/test identities."""
import json
import os
import pathlib
import subprocess
import sys
import control
from integrity import (bind_run, branch_for, digest, git, load_binding, validate_binding,
                       validate_checkout, workspace_identity, write_receipt)


def admission(ignore_receipt=False):
    cwd, number = workspace_identity(pathlib.Path.cwd(), os.environ['IMULAB_WORKSPACE_ROOT'])
    settings = json.loads(pathlib.Path(os.environ['IMULAB_CONTROL_FILE']).read_text())
    manifest = control.load_manifest(settings)  # Re-read and verify on EVERY admission.
    receipt_root = pathlib.Path(os.environ['IMULAB_RECEIPT_ROOT'])
    settings['receipts'] = {} if ignore_receipt else {
        p.stem: json.loads(p.read_text()) for p in receipt_root.glob('*.json')}
    raw = control.GitHub('IMULAB_TRACKER_READ_TOKEN').issues()
    issues = control.index_issues(raw)
    issue = next((i for i in raw if i['number'] == number), None)
    if not issue:
        raise ValueError('Issue missing')
    ticket_id = control.ticket_id(issue)
    ticket = next((t for t in manifest['tickets'] if t['id'] == ticket_id), None)
    if not ticket:
        raise ValueError('Unknown canonical ticket')
    reasons = control.admission_reasons(ticket, issues, settings, os.environ.get('IMULAB_SOURCE_MIRROR'))
    if reasons:
        raise ValueError('; '.join(reasons))
    if not {'symphony:managed', 'symphony:wave2', 'symphony:eligible'} <= {x['name'] for x in issue['labels']}:
        raise ValueError('Admission labels absent')
    if not settings['isolated_runner'].get('enforced'):
        raise ValueError('OS isolation not enforced')
    return cwd, ticket, settings['dispatch'][ticket_id], settings


def enforce(binding):
    cwd = pathlib.Path(binding['workspace'])
    enforcer = pathlib.Path(os.environ['IMULAB_RUNNER_VERIFY']).resolve()
    if not enforcer.is_file() or enforcer.is_relative_to(cwd):
        raise ValueError('Trusted runner verifier missing')
    # New fourth argument: metadata and supervisor paths that must be OS-protected.
    protected = {'metadata': sorted(binding['metadata']), 'git_directory': '.git',
                 'receipt_root': str(pathlib.Path(os.environ['IMULAB_RECEIPT_ROOT']).resolve()),
                 'run_id': binding['run_id'], 'quiesce_required': True}
    subprocess.run([str(enforcer), 'verify-bound', str(cwd), binding['ticket']['owner'],
                    json.dumps(binding['dispatch']['allowed_paths']), json.dumps(protected)], check=True)


def check_bound_run(expected):
    _, _, current, _ = load_binding(pathlib.Path.cwd(), os.environ['IMULAB_WORKSPACE_ROOT'],
                                    os.environ['IMULAB_RECEIPT_ROOT'])
    if digest(current) != digest(expected):
        raise ValueError('Supervisor binding changed during verification')
    cwd, ticket, dispatch, settings = admission(ignore_receipt=True)
    if ticket != expected['ticket'] or dispatch != expected['dispatch'] or settings['artifact_hashes'] != expected['artifact_hashes']:
        raise ValueError('Ticket/dispatch/source grant changed during run')
    validate_binding(cwd, expected)
    enforce(expected)


def finalize_runner(binding):
    subprocess.run([os.environ['IMULAB_RUNNER_VERIFY'], 'finalize-bound', binding['workspace']], check=True)


def after_run():
    # Workspace name selects the protected binding; SYMPHONY_TASK.json is never parsed here.
    _, receipt_path, binding, receipt = load_binding(
        pathlib.Path.cwd(), os.environ['IMULAB_WORKSPACE_ROOT'], os.environ['IMULAB_RECEIPT_ROOT'])
    if receipt['status'] != 'Running':
        raise ValueError('Run already finalized or blocked; refusing replay')
    result = {**receipt, 'status': 'Verifying'}
    write_receipt(receipt_path, result)

    try:
        check_bound_run(binding)
        from verify import verify
        proof = verify(binding['workspace'], binding['ticket'], binding['dispatch'], binding,
                       lambda: check_bound_run(binding))
        check_bound_run(binding)
        result = {**receipt, **proof}
    except Exception as error:
        result.update(status='Blocked', reason=str(error))
    write_receipt(receipt_path, result)

    # The runner releases its global slot only after the authoritative terminal
    # receipt is written and every model/test descendant is demonstrably stopped.
    try:
        finalize_runner(binding)
    except Exception:
        write_receipt(receipt_path, {**result, 'status': 'Blocked',
                                    'reason': 'Runner finalization requires TL reconciliation'})
        raise


def main():
    mode = sys.argv[1]
    if mode == 'after':
        after_run()
        return
    cwd, ticket, dispatch, settings = admission()
    if mode == 'create':
        source = pathlib.Path(os.environ['IMULAB_SOURCE_MIRROR']).resolve()
        if not source.is_dir() or source == cwd or source.is_relative_to(cwd):
            raise ValueError('Invalid sanitized source mirror')
        if list(cwd.iterdir()):
            raise ValueError('New workspace is not empty')
        git(cwd, 'clone', '--no-hardlinks', '--no-checkout', str(source), '.')
        git(cwd, 'checkout', '-b', branch_for(ticket), dispatch['base'])
        git(cwd, 'remote', 'remove', 'origin')
    elif mode == 'before':
        validate_checkout(cwd, ticket, dispatch, clean=True)
        _, receipt_path, binding = bind_run(cwd, os.environ['IMULAB_WORKSPACE_ROOT'],
            os.environ['IMULAB_RECEIPT_ROOT'], ticket, dispatch, settings['artifact_hashes'])
        try:
            check_bound_run(binding)
        except Exception as error:
            record = json.loads(receipt_path.read_text())
            write_receipt(receipt_path, {**record, 'status': 'Blocked', 'reason': str(error)})
            raise
    else:
        raise ValueError('Expected create, before or after')


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print('Admission refused: ' + str(error), file=sys.stderr)
        sys.exit(1)

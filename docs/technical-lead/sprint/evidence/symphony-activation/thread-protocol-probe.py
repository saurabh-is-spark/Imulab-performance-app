import hashlib, json, pathlib, queue, sys, threading, time
sys.path.insert(0, '/opt/imulab-symphony/control/tools/symphony')
from runner_core import Runner, BASE, CONFIG, read_json, replace_record, write_new
from bound_io import parse, pump, write
from bound_protocol import Protocol

config = read_json(CONFIG)
assert config['enabled'] is False
receipt = pathlib.Path(config['canary_receipt'])
binding = read_json(receipt.with_name(receipt.name + '.binding.json'))
assert binding['run_id'] == '4d8cbd711159430a8e9d17a83bba29ca'
assert binding['scope'].startswith('SYNTHETIC LOCAL LAUNCHER PROBE')
directory = BASE / 'runner-state' / binding['run_id']
evidence_path = directory / 'local-thread-protocol-proof.json'
assert not evidence_path.exists()
saved_paths = [BASE / 'runner-state/active.json', directory / 'state.json', receipt,
               receipt.with_name(receipt.name + '.binding.json')]
saved = {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in saved_paths}
report = {'scope': 'LOCAL initialize and fresh thread/start ONLY; no turn, inference, GitHub admission or credential access',
          'run_id': binding['run_id'], 'passed': False, 'inference': False,
          'credentials_used': False, 'live_dispatch': False, 'requests': [], 'notifications': []}
runner = process = ctx = None
started = time.monotonic()
try:
    replace_record(CONFIG, {**config, 'enabled': True})
    runner = Runner(); ctx = runner.bind(receipt_path=str(receipt))
    state = runner.state(ctx)
    assert state['phase'] == 'Prepared'
    assert not (pathlib.Path(state['model_home']) / 'auth.json').exists()
    process = runner.launch(ctx, 'model')
    policy = Protocol(ctx['workspace'], ctx['run_id'])
    events = queue.Queue(maxsize=64)
    threading.Thread(target=pump, args=(process.stdout, 'server', events), daemon=True).start()
    def exchange(method, params, request_id):
        request = policy.client({'id': request_id, 'method': method, 'params': params})
        assert method in ('initialize', 'thread/start')
        report['requests'].append({'method': method, 'params': request['params']})
        write(process.stdin, request)
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            _, raw = events.get(timeout=max(.01, deadline-time.monotonic()))
            if not raw: raise ValueError('App-server stopped')
            answer = parse(raw)
            if 'method' in answer and 'id' in answer:
                write(process.stdin, {'id': answer['id'], 'error': {'code': -32000, 'message': 'Request denied'}})
            if 'id' not in answer:
                report['notifications'].append(answer.get('method'))
            elif method == 'thread/start':
                result = answer.get('result', {})
                report['effective_thread'] = {k: result.get(k) for k in
                    ('cwd','runtimeWorkspaceRoots','model','approvalPolicy','approvalsReviewer','activePermissionProfile','sandbox')}
                report['response_result_keys'] = sorted(result)
                if answer.get('error'):
                    report['error_code'] = answer['error'].get('code')
            policy.server(answer)
            if answer.get('id') == request_id: return answer
        raise ValueError('Protocol deadline exceeded')
    exchange('initialize', {'clientInfo': {'name': 'imulab_bound_runner', 'version': '1'},
                            'capabilities': {'experimentalApi': True}}, 1)
    report['process'] = runner.observe_unit(ctx, 'model')
    write(process.stdin, policy.client({'method': 'initialized', 'params': {}}))
    exchange('thread/start', {'cwd': ctx['workspace'], 'sandbox': 'workspace-write'}, 2)
    assert policy.thread_id and not policy.turn_requested
    report['thread_created'] = True
    report['passed'] = True
except Exception as exc:
    report['failure_type'] = type(exc).__name__
    # Only locally defined policy exceptions contain safe, fixed messages.
    if type(exc).__name__ == 'ProtocolError': report['failure'] = str(exc)
finally:
    try:
        if runner and ctx: report['cleanup'] = runner.quiesce(ctx, 'model', process)
    finally:
        replace_record(CONFIG, config)
    report['runner_disabled'] = read_json(CONFIG)['enabled'] is False
    report['protected_records_unchanged'] = all(hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest() == h for p,h in saved.items())
    report['seconds'] = round(time.monotonic()-started, 3)
    report['passed'] = report['passed'] and report['runner_disabled'] and report['protected_records_unchanged'] and report.get('cleanup',{}).get('quiescent') is True
    write_new(evidence_path, report)
    print(json.dumps(report, sort_keys=True))

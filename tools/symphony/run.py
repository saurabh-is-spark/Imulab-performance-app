#!/usr/bin/env python3
"""Opt-in supervisor. No launchd install; refuses the checked-in disabled config."""
import hashlib, json, os, pathlib, signal, subprocess, sys, time
from control import ROOT, evidence

def main():
    config=pathlib.Path(os.environ['IMULAB_CONTROL_FILE']).resolve()
    settings=json.loads(config.read_text())
    if not settings.get('enabled'):raise ValueError('Symphony is disabled; complete rollout gates first')
    for key in ['wave1_integration','canary','isolated_runner']:
        if not evidence(settings.get(key)):raise ValueError('Missing '+key+' evidence')
    if not settings['isolated_runner'].get('enforced'):raise ValueError('Runner OS isolation not enforced')
    binary=pathlib.Path(os.environ['IMULAB_SYMPHONY_BIN']).resolve()
    pin=json.loads((ROOT/'docs/symphony/versions.json').read_text())
    if hashlib.sha256(binary.read_bytes()).hexdigest()!=pin['symphony_binary_sha256']:raise ValueError('Symphony binary changed; revalidate before rollout')
    receipts=pathlib.Path(os.environ['IMULAB_RECEIPT_ROOT']).resolve();receipts.mkdir(parents=True,exist_ok=True)
    # A prior crash never silently restarts an unfinished attempt.
    for path in receipts.glob('*.json'):
        record=json.loads(path.read_text())
        if record.get('status') in ['Running','Verifying']:
            record.update(status='Blocked',reason='Supervisor restarted during attempt; TL must inspect preserved workspace')
            path.write_text(json.dumps(record,indent=2)+'\n')
    cmd=[sys.executable,str(ROOT/'tools/symphony/control.py'),'reconcile','--control',str(config),'--apply']
    subprocess.run(cmd,check=True,stdout=subprocess.DEVNULL)
    # Hooks are trusted host code. App-server bridge strips this supervisor's secrets.
    process=subprocess.Popen([str(binary),'--i-understand-that-this-will-be-running-without-the-usual-guardrails',str(ROOT/'WORKFLOW.md'),'--logs-root',str(receipts/'logs')],start_new_session=True)
    try:
        while process.poll() is None:
            time.sleep(30)
            subprocess.run(cmd,check=True,stdout=subprocess.DEVNULL)
        raise RuntimeError('Symphony exited '+str(process.returncode))
    finally:
        if process.poll() is None:
            os.killpg(process.pid,signal.SIGTERM)
            try:process.wait(timeout=10)
            except subprocess.TimeoutExpired:os.killpg(process.pid,signal.SIGKILL)

if __name__=='__main__':
    try:main()
    except Exception as error:print('STOP: '+str(error),file=sys.stderr);sys.exit(1)

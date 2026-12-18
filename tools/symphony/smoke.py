#!/usr/bin/env python3
"""One bounded synthetic app-server canary through the standard-access bridge."""
import argparse, json, os, pathlib, queue, subprocess, sys, threading, time

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--workspace',required=True);parser.add_argument('--output',required=True)
    args=parser.parse_args();workspace=pathlib.Path(args.workspace).resolve();workspace.mkdir(parents=True,exist_ok=True)
    if list(workspace.iterdir()):raise ValueError('Canary workspace must be empty')
    bridge=pathlib.Path(__file__).with_name('app_server.py')
    process=subprocess.Popen([sys.executable,str(bridge)],cwd=workspace,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    messages=queue.Queue();events=[];requests=[]
    threading.Thread(target=lambda:[messages.put(json.loads(line)) for line in process.stdout if line.startswith('{')],daemon=True).start()
    threading.Thread(target=lambda:[None for line in process.stderr],daemon=True).start()
    def send(message):
        requests.append(message);process.stdin.write(json.dumps(message)+'\n');process.stdin.flush()
    def receive(predicate,timeout=55):
        end=time.monotonic()+timeout
        while time.monotonic()<end:
            try:message=messages.get(timeout=min(1,end-time.monotonic()))
            except queue.Empty:continue
            events.append(message)
            if 'id' in message and 'method' in message:
                # No tool, permission, tracker or account action may be approved by this probe.
                send({'id':message['id'],'error':{'code':-32601,'message':'Canary does not approve requests'}})
            if predicate(message):return message
        raise TimeoutError('No app-server completion within canary bound')
    try:
        send({'id':1,'method':'initialize','params':{'clientInfo':{'name':'imulab_symphony_smoke','version':'1.0'},'capabilities':{'experimentalApi':True}}})
        if 'result' not in receive(lambda m:m.get('id')==1):raise ValueError('Initialize failed')
        send({'method':'initialized','params':{}})
        send({'id':2,'method':'thread/start','params':{'cwd':str(workspace),'ephemeral':True,'persistExtendedHistory':False}})
        result=receive(lambda m:m.get('id')==2);thread=result['result']['thread']['id']
        send({'id':3,'method':'turn/start','params':{'threadId':thread,'input':[{'type':'text','text':'Synthetic Symphony ticket SYM-001. Create only CANARY.md in the current empty directory, with exactly IMULAB_STANDARD_OK followed by a newline. Use apply_patch. Do not read any other files, access network, run shell commands, or request permissions. Then stop.'}]}})
        receive(lambda m:m.get('id')==3)
        final=receive(lambda m:m.get('method')=='turn/completed')
        ok=final['params']['turn']['status']=='completed' and (workspace/'CANARY.md').read_text()=='IMULAB_STANDARD_OK\n'
        report={'passed':ok,'kind':'direct app-server synthetic coding canary, not tracker rollout approval','model':result['result'].get('model'),
            'workspace':str(workspace),'requests':requests,'completion':final,
            'files':sorted(p.name for p in workspace.iterdir())}
        pathlib.Path(args.output).write_text(json.dumps(report,indent=2)+'\n');print(json.dumps({k:v for k,v in report.items() if k not in ['requests','completion']}))
        if not ok:raise ValueError('Canary failed')
    finally:
        process.stdin.close()
        try:process.wait(timeout=8)
        except subprocess.TimeoutExpired:process.terminate()

if __name__=='__main__':main()

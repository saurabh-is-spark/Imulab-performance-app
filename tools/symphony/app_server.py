#!/usr/bin/python3 -I
"""Standard-access stdio bridge. Never edits desktop Codex settings or sessions."""
import sys
if __name__ == '__main__' and not sys.flags.isolated:
    raise SystemExit('The bound runner requires Python isolated mode')
import pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
FORBIDDEN = {'access_programs', 'accessPrograms', 'cyberAccessProgram', 'cyber_access_program'}

def strip_programs(value):
    if isinstance(value,dict):return {k:strip_programs(v) for k,v in value.items() if k not in FORBIDDEN}
    if isinstance(value,list):return [strip_programs(x) for x in value]
    return value

def sanitize(message):
    message=strip_programs(message)
    method=message.get('method'); params=message.setdefault('params',{})
    if method in ['thread/resume','thread/fork']:
        raise ValueError('Only fresh sessions are permitted; resume can inherit programme state')
    if method=='thread/start':
        params.update({'model':'gpt-6-astra','approvalPolicy':'on-request','sandbox':'workspace-write','dynamicTools':[]})
        params.pop('config',None)
    if method=='turn/start':
        params.update({'approvalPolicy':'on-request','sandboxPolicy':{'type':'workspaceWrite',
            'networkAccess':False,'excludeSlashTmp':True,'excludeTmpdirEnvVar':True}})
    return message

def main():
    # sanitize() above remains a pure compatibility helper for old offline
    # stripping tests. It is NOT the runtime approval/security boundary.
    from runner_adapter import launch_model
    launch_model()

if __name__=='__main__':
    try:
        main()
    except Exception:
        print('Bound app-server refused; inspect protected run state.', file=sys.stderr)
        sys.exit(1)

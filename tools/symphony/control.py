#!/usr/bin/env python3
"""IMULAB's fail-closed GitHub admission controller. Stdlib only; no model calls."""
import argparse, hashlib, json, os, pathlib, re, subprocess, sys, urllib.parse, urllib.request
REPO = 'IMULABUK/IMULAB-performance-app'
ROOT = pathlib.Path(__file__).resolve().parents[2]
CANON = ROOT/'docs/technical-lead'
OUT = ROOT/'docs/symphony'
STATES = ['Backlog', 'Ready', 'In Progress', 'Blocked', 'Review', 'Done']
WAVE1 = set('TL-01 TL-02 TL-03 CORE-01 CORE-02 FE-01 LAB-01 LAB-03 WEAR-01 COACH-01 COACH-02 COM-01 EXP-01 QA-01 QA-02'.split())
# Conservative supplemental gates. Raw dependency text is always preserved too.
EXTERNAL = {
 'TL-01':['V-09'], 'TL-03':['V-01','V-02','V-03','V-04','V-05','V-06','V-07','V-08','V-09'],
 'CORE-09':['V-08'], 'LAB-02':['V-01','V-05'], 'LAB-03':['V-01'],
 'LAB-04':['V-01'], 'LAB-06':['V-01'], 'LAB-11':['V-01'],
 'WEAR-02':['V-02'], 'WEAR-03':['V-02'], 'WEAR-05':['V-02'], 'WEAR-07':['V-09'],
 'COM-01':['V-05'], 'COM-02':['V-04'], 'COM-03':['V-03','V-04'],
 'COM-04':['V-03'], 'COM-05':['V-03'], 'COM-08':['V-04'],
 'EXP-01':['V-06','V-07'], 'EXP-02':['V-06'], 'EXP-04':['V-07'],
 'QA-04':['V-09'], 'QA-05':['V-09']}

def parsed_manifest():
    source=(CANON/'BACKLOG.md').read_text(); rows=[]
    for line in source.splitlines():
        if not re.match(r'^\| [A-Z]+-\d+ \|',line): continue
        cells=[c.strip() for c in line.strip('|').split('|')]
        if len(cells)!=9: raise ValueError('Unexpected backlog table format')
        id,title,owner,description,raw,acceptance,priority,scope,start=cells
        deps=list(dict.fromkeys(re.findall(r'\b[A-Z]+-\d+\b',raw)))
        rows.append(dict(id=id,title=title,owner=owner,domain=owner,description=description,
            dependencies=deps,dependencies_raw=raw,acceptance_criteria=acceptance,
            priority=priority,scope=scope,start=start,external_gates=EXTERNAL.get(id,[]),
            existing_sprint_reserved=id in WAVE1,user_hold=id=='FE-02',
            initial_status='Blocked' if deps or EXTERNAL.get(id) or id=='FE-02' else 'Backlog'))
    ids={r['id'] for r in rows}
    if len(rows)!=72 or len(ids)!=72: raise ValueError('Expected exactly 72 unique tickets')
    for r in rows:
        if any(d not in ids for d in r['dependencies']):raise ValueError('Unknown dependency')
    by_id={r['id']:r for r in rows}
    def visit(id,trail):
        if id in trail:raise ValueError('Dependency cycle: '+' -> '.join(trail+[id]))
        for dep in by_id[id]['dependencies']:visit(dep,trail+[id])
    for id in ids:visit(id,[])
    manifest=dict(repository=REPO,source='docs/technical-lead/BACKLOG.md',
        source_sha256=hashlib.sha256(source.encode()).hexdigest(),tickets=rows)
    return manifest

def build():
    manifest=parsed_manifest(); rows=manifest['tickets']
    OUT.mkdir(parents=True,exist_ok=True)
    (OUT/'backlog.json').write_text(json.dumps(manifest,indent=2)+'\n')
    issues=[]
    for r in rows:
        body=(f"<!-- imulab-ticket:{r['id']} -->\n# {r['id']} — {r['title']}\n\n"
          f"Owner/domain: {r['owner']}\nPriority: {r['priority']}\nScope: {r['scope']}\nStart: {r['start']}\n\n"
          f"## Description\n{r['description']}\n\n## Dependencies (verbatim)\n{r['dependencies_raw']}\n\n"
          f"## Acceptance criteria (verbatim)\n{r['acceptance_criteria']}\n\n"
          f"## Admission\nExternal gates: {', '.join(r['external_gates']) or 'none additional'}. "
          f"Existing sprint reservation: {r['existing_sprint_reserved']}. User hold: {r['user_hold']}.\n"
          "Start is historical buildability, not permission to dispatch. Fixtures never satisfy integration. "
          "All parsed dependencies are required until TL records a scoped amendment. OWNERSHIP.md applies. "
          "Only TL accepts integration and Done. No merges, deployments, real athlete data or commercial actions.\n")
        issues.append(dict(ticket_id=r['id'],title=f"[{r['id']}] {r['title']}",body=body,
            labels=['symphony:managed','symphony:wave2',f"status:{r['initial_status']}",
                f"owner:{r['owner']}",f"priority:{r['priority']}",f"scope:{r['scope']}",f"start:{r['start']}"]))
    (OUT/'issues.import.json').write_text(json.dumps(issues,indent=2)+'\n')
    return manifest

ARTIFACTS = ['docs/technical-lead/BACKLOG.md', 'docs/technical-lead/SPRINT_PLAN.md',
             'docs/technical-lead/OWNERSHIP.md', 'docs/technical-lead/sprint/ownership.json',
             'docs/symphony/backlog.json']

def load_manifest(settings=None):
    manifest=json.loads((OUT/'backlog.json').read_text())
    if manifest != parsed_manifest():
        raise ValueError('Source/manifest mismatch; regenerate and obtain TL review')
    if settings is not None:
        pins=settings.get('artifact_hashes',{})
        for relative in ARTIFACTS:
            if hashlib.sha256((ROOT/relative).read_bytes()).hexdigest()!=pins.get(relative):
                raise ValueError('Trusted artifact hash mismatch: '+relative)
    return manifest

def admission_reasons(ticket, issues, settings, mirror):
    reasons=ready(ticket,issues,settings)
    if not reasons:
        try:
            if not mirror:raise ValueError('Sanitized source mirror is required')
            from integrity import validate_ancestry
            validate_ancestry(ticket,settings,mirror)
        except (ValueError, OSError, KeyError, subprocess.CalledProcessError) as error:
            reasons.append('Git prerequisite validation failed: '+str(error))
    return reasons

def ticket_id(issue):
    markers=re.findall(r'<!-- imulab-ticket:([A-Z]+-\d+) -->',issue.get('body') or '')
    return markers[0] if len(markers)==1 else None

def status(issue):
    labels={x['name'] if isinstance(x,dict) else x for x in issue.get('labels',[])}
    states=[s for s in STATES if 'status:'+s in labels]
    return states[0] if len(states)==1 else None

def evidence(value):
    return isinstance(value,dict) and bool(value.get('approved_by')) and bool(value.get('evidence'))

def ready(ticket, issues, control):
    reasons=[]; id=ticket['id']; issue=issues.get(id)
    if not control.get('enabled'): reasons.append('control disabled')
    if not evidence(control.get('wave1_integration')):reasons.append('Wave-1 not accepted')
    if not evidence(control.get('canary')):reasons.append('tracked canary not accepted')
    if not evidence(control.get('isolated_runner')):reasons.append('runner isolation unverified')
    if id not in control.get('released_tickets',[]):reasons.append('ticket not released by TL')
    if ticket['owner']=='TL':reasons.append('TL work is manual')
    if ticket['existing_sprint_reserved'] and not evidence(control.get('sprint_handoffs',{}).get(id)):reasons.append('reserved to existing sprint')
    if ticket['user_hold'] and not evidence(control.get('user_hold_releases',{}).get(id)):reasons.append('explicit user hold')
    if ticket['scope'] not in control.get('enabled_scopes',[]):reasons.append('scope not admitted')
    if not issue or issue.get('state')!='open' or status(issue) not in ['Backlog','Ready','In Progress','Blocked']:reasons.append('tracker state not dispatchable')
    if id in control.get('manual_blocks',{}):reasons.append('manual blocker')
    receipt=control.get('receipts',{}).get(id,{})
    if receipt.get('status') in ['Review','Blocked']:reasons.append('persistent '+receipt['status']+' receipt')
    dispatch=control.get('dispatch',{}).get(id,{})
    phase=dispatch.get('phase')
    if phase not in ['fixtures','implementation']:reasons.append('explicit execution phase required')
    scope=dispatch.get('bounded_scope',{})
    if not scope.get('description') or not scope.get('acceptance_criteria'):reasons.append('reviewed bounded scope required')
    if dispatch.get('completion_target') not in ['bounded_scope','parent']:reasons.append('completion target required')
    dependencies=ticket['dependencies']; external_gates=ticket['external_gates']
    if phase=='fixtures':
        if dispatch.get('completion_target')!='bounded_scope':reasons.append('fixtures cannot finish parent')
        for field,full in [('fixture_dependencies',dependencies),('fixture_external_gates',external_gates)]:
            values=dispatch.get(field)
            if not isinstance(values,list) or any(x not in full for x in values):reasons.append('explicit reviewed '+field+' subset required')
        dependencies=dispatch.get('fixture_dependencies',dependencies)
        external_gates=dispatch.get('fixture_external_gates',external_gates)
    if phase=='implementation':
        freeze=control.get('tl02_freeze',{}) or {}
        if not evidence(freeze) or freeze.get('status')!='frozen' or not freeze.get('version') or not re.fullmatch('[0-9a-f]{40}',freeze.get('commit','')):
            reasons.append('TL-02 freeze not accepted')
        if 'TL-02' in dependencies and control.get('accepted',{}).get('TL-02',{}).get('commit')!=freeze.get('commit'):
            reasons.append('TL-02 acceptance/freeze commit mismatch')
    if not re.fullmatch('[0-9a-f]{40}',(control.get('wave1_integration') or {}).get('commit','')):reasons.append('Wave-1 commit required')
    for dep in dependencies or []:
        found=issues.get(dep); accepted=control.get('accepted',{}).get(dep)
        if not found or found.get('state')!='closed' or status(found)!='Done' or not evidence(accepted) or not re.fullmatch('[0-9a-f]{40}',(accepted or {}).get('commit','')) or accepted.get('phase')!='implementation' or accepted.get('parent_complete') is not True:
            reasons.append('unaccepted dependency '+dep)
    for gate in external_gates or []:
        approval=control.get('external',{}).get(gate)
        if not evidence(approval) or approval.get('status')!='verified':reasons.append('unverified external '+gate)
    # Domain paths/tests must be selected and reviewed per immutable base, not guessed by the model.
    dispatch=control.get('dispatch',{}).get(id,{})
    if not re.fullmatch('[0-9a-f]{40}',dispatch.get('base','')):reasons.append('missing immutable base')
    if not dispatch.get('tests') or not dispatch.get('allowed_paths'):reasons.append('missing tests/path grant')
    if not evidence(dispatch):reasons.append('dispatch not approved')
    return reasons

class GitHub:
    def __init__(self, token_name):
        self.token=os.environ.get(token_name)
        if not self.token:raise ValueError('Missing '+token_name+' (do not put tokens in files)')
    def request(self,method,path,body=None):
        if not path.startswith('/repos/'+REPO+'/'):raise ValueError('Out-of-repository request denied')
        req=urllib.request.Request('https://api.github.com'+path,data=None if body is None else json.dumps(body).encode(),method=method,
          headers={'Authorization':'Bearer '+self.token,'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'imulab-symphony-controller'})
        with urllib.request.urlopen(req,timeout=20) as response:return json.load(response)
    def issues(self):
        result=[]
        for page in range(1,1001):
            batch=self.request('GET',f'/repos/{REPO}/issues?state=all&per_page=100&page={page}')
            result.extend(i for i in batch if 'pull_request' not in i)
            if len(batch)<100:return result
        raise ValueError('Pagination bound exceeded; refusing partial snapshot')

def index_issues(raw):
    index={}
    for issue in raw:
        id=ticket_id(issue)
        if not id:continue
        if id in index:raise ValueError('Duplicate canonical ticket '+id)
        index[id]=issue
    return index

def main():
    p=argparse.ArgumentParser();p.add_argument('action',choices=['export','import','reconcile','admit']);p.add_argument('--control');p.add_argument('--snapshot');p.add_argument('--apply',action='store_true');p.add_argument('--ticket')
    a=p.parse_args()
    if a.action=='export':print(json.dumps({'tickets':len(build()['tickets'])}));return
    manifest=load_manifest()
    api=None if a.snapshot else GitHub('IMULAB_TRACKER_WRITE_TOKEN' if a.apply else 'IMULAB_TRACKER_READ_TOKEN')
    issues=index_issues(json.loads(pathlib.Path(a.snapshot).read_text()) if a.snapshot else api.issues())
    if a.apply and a.snapshot:raise ValueError('Cannot apply an offline snapshot')
    if a.action=='import':
        payload=json.loads((OUT/'issues.import.json').read_text())
        if a.apply:
            labels=sorted({l for x in payload for l in x['labels']}|{'symphony:eligible','symphony:canary'}|{'status:'+s for s in STATES})
            # Read label inventory with pagination; create only missing names.
            known=set()
            for page in range(1,100):
                batch=api.request('GET',f'/repos/{REPO}/labels?per_page=100&page={page}');known.update(x['name'] for x in batch)
                if len(batch)<100:break
            for name in labels:
                if name not in known:api.request('POST',f'/repos/{REPO}/labels',{'name':name,'color':'64748b'})
        mapping={}
        for x in payload:
            id=x['ticket_id']
            if id in issues:mapping[id]=issues[id]['number'];continue
            if a.apply:
                result=api.request('POST',f'/repos/{REPO}/issues',{k:x[k] for k in ['title','body','labels']});mapping[id]=result['number']
            else:mapping[id]='would create'
        print(json.dumps(mapping,indent=2));return
    if not a.control:raise ValueError('--control is required')
    control=json.loads(pathlib.Path(a.control).read_text())
    manifest=load_manifest(control)
    if os.environ.get('IMULAB_RECEIPT_ROOT'):
        control['receipts']={p.stem:json.loads(p.read_text()) for p in pathlib.Path(os.environ['IMULAB_RECEIPT_ROOT']).glob('*.json')}
    rows={t['id']:t for t in manifest['tickets']}
    if a.action=='admit':
        if a.ticket not in rows:raise ValueError('Unknown ticket')
        reasons=admission_reasons(rows[a.ticket],issues,control,os.environ.get('IMULAB_SOURCE_MIRROR'))
        if reasons:raise ValueError('; '.join(reasons))
        print(json.dumps({'ticket':rows[a.ticket],'dispatch':control['dispatch'][a.ticket]},indent=2));return
    decisions={id:admission_reasons(t,issues,control,os.environ.get('IMULAB_SOURCE_MIRROR')) for id,t in rows.items()}
    # One eligible issue globally: avoids owner concurrency and enforces priority despite
    # upstream GitHub's normalized priority=nil. Preserve an admitted running issue first.
    candidates=sorted((t for t in rows.values() if not decisions[t['id']]),key=lambda t:(not (status(issues[t['id']])=='In Progress' or control.get('receipts',{}).get(t['id'],{}).get('status') in ['Running','Verifying']),t['priority'],t['id']))
    selected=candidates[0]['id'] if candidates else None
    if a.apply:
        # Revoke all other admission labels before granting a single new one.
        for id,i in issues.items():
            labels={l['name'] if isinstance(l,dict) else l for l in i.get('labels',[])}
            if id!=selected and 'symphony:eligible' in labels:
                api.request('DELETE',f"/repos/{REPO}/issues/{i['number']}/labels/symphony%3Aeligible")
        for id,i in issues.items():
            if id not in rows or i.get('state')!='open' or status(i) not in ['Backlog','Ready','Blocked','In Progress']:continue
            labels=[l['name'] if isinstance(l,dict) else l for l in i.get('labels',[])]
            labels=[l for l in labels if not l.startswith('status:') and l!='symphony:eligible']
            receipt=control.get('receipts',{}).get(id,{})
            state=receipt.get('status') if receipt.get('status') in ['Review','Blocked'] else (('In Progress' if status(i)=='In Progress' or receipt.get('status') in ['Running','Verifying'] else 'Ready') if not decisions[id] else 'Blocked')
            labels.append('status:'+state)
            if id==selected:labels.append('symphony:eligible')
            api.request('PUT',f"/repos/{REPO}/issues/{i['number']}/labels",{'labels':labels})
            if receipt.get('status') in ['Review','Blocked'] and not receipt.get('reported'):
                marker='<!-- imulab-symphony-receipt:'+id+':'+hashlib.sha256(json.dumps(receipt,sort_keys=True).encode()).hexdigest()+' -->'
                comments=[]
                for page in range(1,100):
                    batch=api.request('GET',f"/repos/{REPO}/issues/{i['number']}/comments?per_page=100&page={page}");comments.extend(batch)
                    if len(batch)<100:break
                if not any(marker in c.get('body','') for c in comments):
                    summary={k:receipt[k] for k in ['status','reason','base','head','changed_paths','tracked_patch_sha256','proof_sha256','phase','review_scope','parent_complete','final_files'] if k in receipt}
                    api.request('POST',f"/repos/{REPO}/issues/{i['number']}/comments",{'body':marker+'\nSymphony handoff (TL retains acceptance):\n```json\n'+json.dumps(summary,indent=2)+'\n```'})
                receipt['reported']=True
                (pathlib.Path(os.environ['IMULAB_RECEIPT_ROOT'])/(id+'.json')).write_text(json.dumps(receipt,indent=2)+'\n')
    print(json.dumps({'selected':selected,'blocked_reasons':decisions},indent=2))

if __name__=='__main__':
    try:main()
    except Exception as error:print('STOP: '+str(error),file=sys.stderr);sys.exit(1)

import copy, importlib.util, json, pathlib, sys, unittest
sys.path.insert(0,str(pathlib.Path(__file__).parent))
import control
from app_server import sanitize

class Gates(unittest.TestCase):
    def setUp(self):
        self.t={'id':'LAB-05','owner':'LAB','scope':'Pilot','dependencies':['CORE-04','LAB-02','LAB-03'],
          'external_gates':[],'existing_sprint_reserved':False,'user_hold':False}
        self.i={x:{'state':'closed','labels':['status:Done']} for x in self.t['dependencies']}
        self.i['LAB-05']={'state':'open','labels':['status:Blocked']}
        ev={'approved_by':'TL','evidence':'test evidence'}
        self.c={'enabled':True,'wave1_integration':{**ev,'commit':'c'*40},'tl02_freeze':{**ev,'status':'frozen','version':'test','commit':'a'*40},'canary':ev,'isolated_runner':ev,'enabled_scopes':['Pilot'],
          'released_tickets':['LAB-05'],'accepted':{x:{**ev,'commit':'a'*40,'phase':'implementation','parent_complete':True} for x in self.t['dependencies']},
          'dispatch':{'LAB-05':{**ev,'base':'b'*40,'phase':'implementation','completion_target':'bounded_scope','bounded_scope':{'description':'test scope','acceptance_criteria':['synthetic proof']},'allowed_paths':['imulab-backend/src/lab/upsert.mjs'],
            'tests':[{'argv':['node','--test']}]} }}
    def test_ready_when_all_gates_met(self):self.assertEqual(control.ready(self.t,self.i,self.c),[])
    def test_missing_reopened_review_cancelled_never_complete_dependency(self):
        for issue in [None,{'state':'open','labels':['status:Done']},{'state':'closed','labels':['status:Review']},{'state':'closed','labels':['status:Cancelled']}]:
            with self.subTest(issue=issue):
                data=copy.deepcopy(self.i);data['CORE-04']=issue
                self.assertTrue(control.ready(self.t,data,self.c))
    def test_closed_without_tl_proof_is_blocked(self):
        self.c['accepted']={};self.assertTrue(control.ready(self.t,self.i,self.c))
    def test_external_never_inferred_from_done_tl_ticket(self):
        self.t['external_gates']=['V-02'];self.assertTrue(control.ready(self.t,self.i,self.c))
        self.c['external']={'V-02':{'status':'disabled','approved_by':'owner','evidence':'record'}}
        self.assertTrue(control.ready(self.t,self.i,self.c))
        self.c['external']['V-02']['status']='verified';self.assertEqual(control.ready(self.t,self.i,self.c),[])
    def test_user_hold_and_existing_agents_reserved(self):
        for key in ['user_hold','existing_sprint_reserved']:
            with self.subTest(key=key):
                t={**self.t,key:True};self.assertTrue(control.ready(t,self.i,self.c))
    def test_disabled_scope_control_and_missing_canary(self):
        for key,value in [('enabled',False),('enabled_scopes',[]),('canary',None),('isolated_runner',None),('wave1_integration',None)]:
            with self.subTest(key=key):self.assertTrue(control.ready(self.t,self.i,{**self.c,key:value}))
    def test_persistent_receipt_prevents_redispatch(self):
        for state in ['Review','Blocked']:
            self.c['receipts']={'LAB-05':{'status':state}};self.assertTrue(control.ready(self.t,self.i,self.c))
    def test_ambiguous_status_and_duplicate_id_fail(self):
        self.i['LAB-05']['labels']=['status:Ready','status:Blocked'];self.assertTrue(control.ready(self.t,self.i,self.c))
        with self.assertRaises(ValueError):control.index_issues([{'body':'<!-- imulab-ticket:LAB-05 -->'}]*2)
    def test_no_program_fields_nested_or_top_level(self):
        msg={'method':'turn/start','params':{'threadId':'test','cyberAccessProgram':'standard','access_programs':{},'config':{'accessPrograms':[]}}}
        result=sanitize(msg);self.assertNotIn('access_programs',json.dumps(result));self.assertNotIn('cyberAccessProgram',json.dumps(result));self.assertNotIn('accessPrograms',json.dumps(result))
    def test_no_tracker_tool_or_unsafe_approval_or_resume(self):
        r=sanitize({'method':'thread/start','params':{'dynamicTools':[{'name':'github_api'}],'approvalPolicy':'never','config':{'model':'unsupported'}}})
        self.assertEqual(r['params']['dynamicTools'],[]);self.assertEqual(r['params']['approvalPolicy'],'on-request');self.assertNotIn('config',r['params'])
        with self.assertRaises(ValueError):sanitize({'method':'thread/resume','params':{}})
    def test_manifest_preserves_all_rows(self):
        data=json.loads((control.OUT/'backlog.json').read_text());rows=data['tickets']
        self.assertEqual(len(rows),72);self.assertEqual(len({t['id'] for t in rows}),72)
        self.assertEqual({s:sum(t['scope']==s for t in rows) for s in ['Pilot','Conditional','Full']},{'Pilot':37,'Conditional':17,'Full':18})
        self.assertEqual(next(t for t in rows if t['id']=='CORE-07')['owner'],'TL')
        self.assertEqual(next(t for t in rows if t['id']=='LAB-05')['dependencies'],['CORE-04','LAB-02','LAB-03'])
        for t in rows:self.assertTrue(t['acceptance_criteria']);self.assertIn(t['start'],['Yes','Wait','Fixtures'])

if __name__=='__main__':unittest.main()

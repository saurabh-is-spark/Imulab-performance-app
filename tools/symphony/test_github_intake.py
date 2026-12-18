import subprocess,importlib.util,json,pathlib,tempfile,threading,time,unittest,urllib.request,urllib.error
from unittest.mock import patch
s=importlib.util.spec_from_file_location('intake',pathlib.Path(__file__).with_name('github_intake.py'));m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
class Tests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.pem=subprocess.check_output(["/usr/bin/openssl","genrsa","2048"],stderr=subprocess.DEVNULL).decode()
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.store=pathlib.Path(self.tmp.name)
  self.p=patch.object(m,'STORE',self.store);self.p.start()
  m.Handler.operator='synthetic-operator';m.Handler.deadline=time.time()+3600;m.Handler.flows={}
  self.server=m.http.server.HTTPServer(('127.0.0.1',0),m.IntakeHandler)
  self.t=threading.Thread(target=self.server.serve_forever,daemon=True);self.t.start()
 def tearDown(self):
  self.server.shutdown();self.server.server_close();self.t.join();self.p.stop();self.tmp.cleanup()
 def get(self,path,host='127.0.0.1:8788'):
  req=urllib.request.Request('http://127.0.0.1:'+str(self.server.server_port)+path,headers={'Host':host})
  class NoRedirect(urllib.request.HTTPRedirectHandler):
   def redirect_request(self,*args):return None
  try:r=urllib.request.build_opener(NoRedirect).open(req)
  except urllib.error.HTTPError as e:r=e
  return r.code,r.read(),dict(r.headers)
 def app(self,role='reader'):
  return {'id':123,'owner':{'login':'IMULABUK'},'slug':'imulab-symphony-'+role,'permissions':{'metadata':'read','issues':m.ROLES[role]},'events':[],'pem':self.pem}
 def test_exact_manifest(self):
  for role in m.ROLES:
   x=m.app_manifest(role);self.assertFalse(x['public']);self.assertFalse(x['hook_attributes']['active']);self.assertFalse(x['request_oauth_on_install']);self.assertEqual(x['default_events'],[]);self.assertEqual(set(x['default_permissions']),{'metadata','issues'})
 def test_invalid_roles_owner_permissions(self):
  with self.assertRaises(ValueError):m.app_manifest('../escape')
  for key,value in [('owner',{'login':'elsewhere'}),('permissions',{'metadata':'read','issues':'read','contents':'write'}),('events',['push']),('slug','other')]:
   x=self.app();x[key]=value
   with self.assertRaises(ValueError):m.check_app('reader',x)
 def test_no_response_secret_and_one_use(self):
  code,body,_=self.get('/setup/synthetic-operator');self.assertEqual(code,200)
  state=m.Handler.flows['reader']['state']
  with patch.object(m,'convert',return_value=self.app()) as api:
   status,body,headers=self.get('/callback/reader?code='+'a'*40+'&state='+state)
   self.assertEqual(status,303);self.assertNotIn(self.pem.encode(),body);self.assertNotIn(b'PRIVATE KEY',body);self.assertEqual(headers['Location'],'/complete/reader')
   self.assertEqual(self.get('/callback/reader?code='+'a'*40+'&state='+state)[0],403);api.assert_called_once()
  self.assertEqual((self.store/'reader.json').stat().st_mode & 0o777,0o600)
  status,body,_=self.get('/complete/reader');self.assertEqual(status,200);self.assertNotIn(self.pem.encode(),body);self.assertNotIn(b'PRIVATE KEY',body)
 def test_host_csrf_missing_and_wrong_state_never_calls_api(self):
  with patch.object(m,'convert') as api:
   self.assertEqual(self.get('/setup/synthetic-operator',host='evil.example')[0],403)
   self.assertEqual(self.get('/setup/wrong')[0],404)
   self.get('/setup/synthetic-operator')
   for q in ['code='+'a'*40,'code='+'a'*40+'&state=wrong','state=x&state=y&code='+'a'*40]:
    self.assertEqual(self.get('/callback/reader?'+q)[0],403)
   api.assert_not_called()
 def test_expired_role_mixup_and_failure_no_retry(self):
  self.get('/setup/synthetic-operator');state=m.Handler.flows['reader']['state']
  with patch.object(m,'convert') as api:
   self.assertEqual(self.get('/callback/controller?code='+'a'*40+'&state='+state)[0],403);api.assert_not_called()
  m.Handler.flows['reader']['expires']=0
  self.assertEqual(self.get('/callback/reader?code='+'a'*40+'&state='+state)[0],403)
  m.Handler.flows={}
  self.get('/setup/synthetic-operator');state=m.Handler.flows['reader']['state']
  with patch.object(m,'convert',side_effect=RuntimeError('SYNTHETIC_SECRET')) as api:
   status,body,_=self.get('/callback/reader?code='+'a'*40+'&state='+state);self.assertEqual(status,502);self.assertNotIn(b'SYNTHETIC',body)
   self.assertEqual(self.get('/callback/reader?code='+'a'*40+'&state='+state)[0],403);api.assert_called_once()
 def test_exclusive_store_rejects_symlink_and_overwrite(self):
  p=self.store/'existing';p.write_text('sentinel')
  with self.assertRaises(FileExistsError):m.exclusive(p,b'bad')
  link=self.store/'link';link.symlink_to(p)
  with self.assertRaises(FileExistsError):m.exclusive(link,b'bad')
  self.assertEqual(p.read_text(),'sentinel')
 def test_refresh_preserves_pending_state(self):
  self.get('/setup/synthetic-operator');state=m.Handler.flows['reader']['state']
  self.get('/setup/synthetic-operator');self.assertEqual(state,m.Handler.flows['reader']['state'])
 def test_refresh_failure_and_restart_cannot_reconvert(self):
  self.get('/setup/synthetic-operator');state=m.Handler.flows['reader']['state']
  with patch.object(m,'convert',side_effect=TimeoutError('synthetic')) as api:
   self.assertEqual(self.get('/callback/reader?code='+'a'*40+'&state='+state)[0],502)
   self.get('/setup/synthetic-operator')
   self.assertTrue(m.Handler.flows['reader']['consumed'])
   m.Handler.flows={}
   status,body,_=self.get('/setup/synthetic-operator')
   self.assertNotIn(b'Review reader registration',body)
   self.assertEqual(self.get('/callback/reader?code='+'a'*40+'&state='+state)[0],403)
   api.assert_called_once()
 def test_boolean_id_and_invalid_key_rejected(self):
  for field,value in [('id',True),('id',0),('pem','-----BEGIN RSA PRIVATE KEY-----\ninvalid')]:
   x=self.app();x[field]=value
   with self.assertRaises(ValueError):m.check_app('reader',x)
 def test_partial_storage_and_validation_failure_hold_role(self):
  self.get('/setup/synthetic-operator');state=m.Handler.flows['reader']['state']
  x=self.app();x['owner']={'login':'wrong'}
  with patch.object(m,'convert',return_value=x) as api:
   self.assertEqual(self.get('/callback/reader?code='+'a'*40+'&state='+state)[0],502)
   self.assertTrue((self.store/'reader.response.json').exists())
   status,body,_=self.get('/setup/synthetic-operator');self.assertNotIn(b'Review reader registration',body)
   self.assertEqual(self.get('/callback/reader?code='+'a'*40+'&state='+state)[0],403);api.assert_called_once()
 def test_conversion_opener_denies_redirects_and_ambient_proxy(self):
  with patch.object(m.urllib.request,'build_opener') as opener:
   opener.return_value.open.side_effect=RuntimeError('synthetic')
   with self.assertRaises(RuntimeError):m.convert('a'*40)
   args=opener.call_args.args
   self.assertEqual(args[0].proxies,{})
   self.assertIsNone(args[1].redirect_request(None,None,302,'Found',{},'https://elsewhere.invalid/'))
if __name__=='__main__':unittest.main()

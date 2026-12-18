import pathlib,sys,socket,unittest
from unittest.mock import patch
sys.path.insert(0,str(pathlib.Path(__file__).parent))
import model_proxy as m
class Policy(unittest.TestCase):
 def test_only_exact_destinations_on_tls_port(self):
  for host in m.ALLOWED:self.assertEqual(m.destination(host+':443'),host)
  for value in ['example.invalid:443','api.github.com:443','api.openai.com:80','user@api.openai.com:443','api.openai.com:443/','api.openai.com:443?x=y','api.openai.com:443#x','API.OPENAI.COM:443','api.openai.com.:443','127.0.0.1:443','[::1]:443','chatgpt.com.evil.example:443']:
   with self.subTest(value=value),self.assertRaises(ValueError):m.destination(value)
 def test_every_resolved_address_must_be_global(self):
  for address in ['127.0.0.1','169.254.169.254','192.168.0.1','::1','fe80::1','::ffff:127.0.0.1']:
   with patch.object(m,'resolve',return_value=[(socket.AF_INET,socket.SOCK_STREAM,6,'',(address,443))]),self.assertRaises(ValueError):m.addresses('chatgpt.com')
  with patch.object(m,'resolve',return_value=[]),self.assertRaises(ValueError):m.addresses('chatgpt.com')
 def test_byte_budget_across_both_ready_sockets(self):
  class FakeSocket:
   def __init__(self):self.sent=b'';self.closed=False
   def settimeout(self,x):pass
   def connect(self,x):pass
   def recv(self,n):return b'x'*n
   def sendall(self,x):self.sent+=x
   def close(self):self.closed=True
  client=FakeSocket();remote=FakeSocket()
  handler=object.__new__(m.Handler);handler.path='chatgpt.com:443';handler.client_address=('127.0.0.1',1234);handler.connection=client
  handler.send_response=lambda *x:None;handler.end_headers=lambda:None;handler.send_error=lambda *x:self.fail('unexpected rejection')
  with patch.object(m,'MAX_BYTES',4),patch.object(m,'addresses',return_value=[(socket.AF_INET,socket.SOCK_STREAM,6,'',('1.1.1.1',443))]),patch.object(socket,'socket',return_value=remote),patch.object(m.select,'select',return_value=([client,remote],[],[])):
   handler.do_CONNECT()
  self.assertEqual(len(remote.sent)+len(client.sent),4);self.assertTrue(remote.closed)
 def test_expired_resolution_does_not_start_tunnel(self):
  handler=object.__new__(m.Handler);handler.path='chatgpt.com:443';handler.client_address=('127.0.0.1',1234)
  events=[];handler.send_response=lambda *x:events.append(x);handler.send_error=lambda *x:events.append(x)
  with patch.object(m,'addresses',return_value=[(socket.AF_INET,socket.SOCK_STREAM,6,'',('1.1.1.1',443))]),patch.object(m.time,'monotonic',side_effect=[0,0,400]),patch.object(socket,'socket') as connection:
   handler.do_CONNECT();connection.assert_not_called()
  self.assertEqual(events[0][0],403)
 def test_resolver_is_bounded_credential_free_child(self):
  with patch.object(m.subprocess,'run') as run:
   run.return_value.stdout=b'[]';self.assertEqual(m.resolve('chatgpt.com',2),[])
   self.assertEqual(run.call_args.kwargs['timeout'],2);self.assertEqual(run.call_args.kwargs['env'],{'PATH':'/usr/bin:/bin'})
if __name__=='__main__':unittest.main()

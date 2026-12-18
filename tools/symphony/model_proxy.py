#!/usr/bin/python3
"""Dedicated model transport proxy: fixed HTTPS destinations, no worker network."""
import http.server
import ipaddress
import select
import json
import subprocess
import socket
import time
import urllib.parse

ALLOWED = frozenset({'auth.openai.com', 'chatgpt.com', 'api.openai.com'})
MAX_BYTES = 64 * 1024 * 1024

def destination(authority):
    parsed = urllib.parse.urlsplit('//' + authority)
    if parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment:
        raise ValueError('Invalid CONNECT authority')
    if parsed.hostname not in ALLOWED or parsed.port != 443 or authority != parsed.hostname + ':443':
        raise ValueError('Destination is not allowed')
    return parsed.hostname

def resolve(host, timeout):
    # libc DNS may block beyond socket timeouts; isolate and reap it separately.
    code = "import socket,json,sys; print(json.dumps(socket.getaddrinfo(sys.argv[1],443,type=socket.SOCK_STREAM)[:16]))"
    result = subprocess.run(['/usr/bin/python3', '-I', '-c', code, host],
        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
        env={'PATH': '/usr/bin:/bin'}, timeout=timeout, check=True)
    return json.loads(result.stdout)

def addresses(host, timeout=10):
    found = resolve(host, timeout)
    if not found or any(not ipaddress.ip_address(item[4][0]).is_global for item in found):
        raise ValueError('Nonpublic resolution denied')
    return found

class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *_):
        pass  # No URLs, headers, tokens or payloads in proxy logs.
    def do_CONNECT(self):
        upstream = None
        end = time.monotonic() + 300
        try:
            host = destination(self.path)
            if self.client_address[0] != '127.0.0.1':
                raise ValueError('Local model client required')
            targets = addresses(host, min(10, max(.01, end-time.monotonic())))
            for family, kind, protocol, _, address in targets:
                if time.monotonic() >= end:
                    break
                try:
                    upstream = socket.socket(family, kind, protocol)
                    upstream.settimeout(min(10, max(.01, end-time.monotonic())))
                    upstream.connect(tuple(address))
                    break
                except OSError:
                    if upstream:
                        upstream.close()
                    upstream = None
            if upstream is None or time.monotonic() >= end:
                raise ValueError('Upstream unavailable')
        except (ValueError, OSError, subprocess.SubprocessError):
            if upstream:
                upstream.close()
            self.send_error(403, 'Destination unavailable')
            return
        self.send_response(200, 'Connection established')
        self.end_headers()
        sockets = [self.connection, upstream]
        count = 0
        try:
            while time.monotonic() < end and count < MAX_BYTES:
                ready, _, _ = select.select(sockets, [], [], max(0, min(5, end-time.monotonic())))
                for source in ready:
                    if count >= MAX_BYTES or time.monotonic() >= end:
                        return
                    source.settimeout(max(.01, end-time.monotonic()))
                    data = source.recv(min(65536, MAX_BYTES-count))
                    if not data:
                        return
                    count += len(data)
                    target = upstream if source is self.connection else self.connection
                    target.settimeout(max(.01, end-time.monotonic()))
                    target.sendall(data)
        except OSError:
            pass
        finally:
            upstream.close()
            self.close_connection = True
    def do_GET(self):
        self.send_error(403, 'CONNECT only')
    do_POST = do_GET
    do_PUT = do_GET
    do_DELETE = do_GET

class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 4

def main():
    socket.setdefaulttimeout(10)
    Server(('127.0.0.1', 8890), Handler).serve_forever()

if __name__ == '__main__':
    main()

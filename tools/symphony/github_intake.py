#!/usr/bin/python3
"""One-use GitHub manifest intake. Secrets never leave the VM's root-only store."""
import hashlib
import html
import http.server
import json
import os
import pathlib
import re
import secrets
import stat
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request

STORE = pathlib.Path('/etc/imulab-symphony/github')
ORIGIN = 'http://127.0.0.1:8788'
REPO = 'IMULABUK/IMULAB-performance-app'
ROLES = {'reader': 'read', 'controller': 'write'}

def exclusive(path, data):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, 'wb') as output:
        output.write(data)
        output.flush()
        os.fsync(output.fileno())
    parent_fd = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        os.fsync(parent_fd)
    finally:
        os.close(parent_fd)

def app_manifest(role):
    if role not in ROLES:
        raise ValueError('Unknown role')
    return {'name': 'imulab-symphony-' + role, 'url': 'https://github.com/' + REPO,
            'description': 'Private IMULAB Symphony issue tracker ' + role + '. No code, deployment, payment or vendor permissions.',
            'redirect_url': ORIGIN + '/callback/' + role,
            'public': False, 'hook_attributes': {'url': ORIGIN + '/unused-webhook', 'active': False},
            'default_permissions': {'metadata': 'read', 'issues': ROLES[role]},
            'default_events': [], 'request_oauth_on_install': False}

def check_app(role, data):
    expected = app_manifest(role)
    if data.get('owner', {}).get('login') != 'IMULABUK':
        raise ValueError('Wrong App owner')
    if data.get('slug') != expected['name']:
        raise ValueError('Wrong App slug')
    if data.get('permissions') != expected['default_permissions'] or data.get('events', []) != []:
        raise ValueError('Unexpected App permissions or events')
    pem = data.get('pem')
    if type(data.get('id')) is not int or data['id'] <= 0 or not isinstance(pem, str) or len(pem) > 32768 or not pem.startswith(('-----BEGIN RSA PRIVATE KEY-----', '-----BEGIN PRIVATE KEY-----')):
        raise ValueError('App key response incomplete')
    result = subprocess.run(['/usr/bin/openssl', 'rsa', '-check', '-noout'], input=pem.encode(),
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=5, env={'PATH': '/usr/bin:/bin'})
    if result.returncode:
        raise ValueError('Invalid private RSA key')
    return {'id': data['id'], 'slug': data['slug'], 'owner': 'IMULABUK',
            'permissions': data['permissions'], 'key_sha256': hashlib.sha256(data['pem'].encode()).hexdigest(),
            'configured_at': int(time.time()), 'installed': False}

def convert(code):
    if not re.fullmatch('[a-zA-Z0-9_-]{20,256}', code):
        raise ValueError('Invalid callback code')
    request = urllib.request.Request('https://api.github.com/app-manifests/' + code + '/conversions',
        data=b'', method='POST', headers={'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'imulab-symphony-protected-intake'})
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *args):
            return None
    with urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect).open(request, timeout=20) as response:
        if response.status != 201 or response.url != request.full_url:
            raise ValueError('Unexpected conversion response')
        body = response.read(1024 * 1024 + 1)
        if len(body) > 1024 * 1024:
            raise ValueError('Oversized App response')
        return json.loads(body)

class Handler(http.server.BaseHTTPRequestHandler):
    flows = {}
    operator = None
    deadline = 0
    def log_message(self, *_):
        pass  # Callback query strings and exceptions must never enter logs.
    def page(self, status, message):
        body = ('<!doctype html><meta charset="utf-8"><title>Symphony protected intake</title>' + message).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy', "default-src 'none'; form-action https://github.com; frame-ancestors 'none'; base-uri 'none'")
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        if self.client_address[0] != '127.0.0.1' or self.headers.get('Host') != '127.0.0.1:8788' or time.time() > self.deadline:
            return self.page(403, 'Intake unavailable.')
        parsed = urllib.parse.urlparse(self.path)
        params = urllib.parse.parse_qs(parsed.query)
        if parsed.path == '/setup/' + self.operator:
            forms = []
            for role in ROLES:
                if (STORE/(role + '.json')).exists():
                    forms.append('<p>' + role + ': stored privately in runner. Installation still requires verification.</p>')
                    continue
                if any((STORE/(role + suffix)).exists() for suffix in ['.attempt.json', '.response.json', '.status.json']) or self.flows.get(role, {}).get('consumed', False):
                    forms.append('<p>' + role + ': prior conversion attempted; TL reconciliation required.</p>')
                    continue
                if role not in self.flows:
                    self.flows[role] = {'state': secrets.token_urlsafe(32), 'expires': time.time() + 3600, 'consumed': False}
                if self.flows[role]['expires'] < time.time():
                    forms.append('<p>' + role + ': flow expired; TL reconciliation required.</p>')
                    continue
                state = self.flows[role]['state']
                manifest = html.escape(json.dumps(app_manifest(role)), quote=True)
                forms.append('<h2>' + role + '</h2><p>Metadata: read. Issues: ' + ROLES[role] + '.</p>'
                    '<form action="https://github.com/settings/apps/new?state=' + state + '" method="post">'
                    '<input type="hidden" name="manifest" value="' + manifest + '">'
                    '<button type="submit">Review ' + role + ' registration on GitHub</button></form>')
            return self.page(200, '<h1>IMULAB Symphony</h1><p>Repository: ' + REPO + '</p>'
                '<p>Keys go directly to the isolated runner. Do not download or paste keys.</p>' + ''.join(forms))
        role = parsed.path.removeprefix('/callback/')
        if not parsed.path.startswith('/callback/') or role not in ROLES:
            return self.page(404, 'Not found.')
        flow = self.flows.get(role, {})
        supplied = params.get('state', [''])[0]
        if len(params.get('state', [])) != 1 or len(params.get('code', [])) != 1 or flow.get('consumed', True) or flow.get('expires', 0) < time.time() or not secrets.compare_digest(supplied, flow.get('state', '')):
            return self.page(403, 'Callback rejected; no credential operation performed.')
        flow['consumed'] = True  # Never replay uncertain conversions.
        try:
            exclusive(STORE/(role + '.attempt.json'), json.dumps({'role': role, 'attempted_at': int(time.time())}).encode())
            data = convert(params['code'][0])
            # Preserve a successful conversion privately even when validation fails.
            exclusive(STORE/(role + '.response.json'), json.dumps(data).encode())
            summary = check_app(role, data)
            exclusive(STORE/(role + '.json'), json.dumps({'app': summary, 'pem': data['pem']}).encode())
            exclusive(STORE/(role + '.status.json'), json.dumps(summary).encode())
        except Exception:
            return self.page(502, 'Registration could not be verified. TL must inspect protected runner status; do not retry or download a key.')
        # Remove the one-use code from the browser location and history display.
        self.send_response(303)
        self.send_header('Location', '/complete/' + role)
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.end_headers()

    def do_POST(self):
        self.page(405, 'Not permitted.')

class IntakeHandler(Handler):
    def do_GET(self):
        if self.path in ['/complete/reader', '/complete/controller'] and self.client_address[0] == '127.0.0.1' and self.headers.get('Host') == '127.0.0.1:8788':
            role = self.path.rsplit('/', 1)[1]
            if (STORE/(role + '.status.json')).exists():
                return self.page(200, '<h1>App key stored securely</h1><p>' + role + ' registration verified. No key was sent to the browser.</p><p>Repository-only installation and independent token verification remain. Dispatch is disabled.</p>')
        super().do_GET()

def main():
    if os.geteuid() != 0:
        raise SystemExit('Root supervisor required')
    os.umask(0o077)
    STORE.mkdir(mode=0o700, exist_ok=True)
    for path in [STORE, STORE.parent]:
        st = path.lstat()
        if not stat.S_ISDIR(st.st_mode) or st.st_uid != 0 or stat.S_IMODE(st.st_mode) != 0o700:
            raise SystemExit('Secret store protection invalid')
    Handler.operator = secrets.token_urlsafe(32)
    Handler.deadline = time.time() + 7200
    exclusive(STORE/'intake-session.json', json.dumps({'setup_url': ORIGIN+'/setup/'+Handler.operator, 'expires': Handler.deadline}).encode())
    http.server.HTTPServer(('127.0.0.1', 8788), IntakeHandler).serve_forever()

if __name__ == '__main__':
    main()

"""Bounded stdio transport. Never print an exception containing protocol content."""
import json
import io
import os
import queue
import select
import threading
import time

from bound_protocol import Protocol, ProtocolError

MAX_FRAME = 1024 * 1024


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ProtocolError('Duplicate JSON field')
        result[key] = value
    return result


def parse(raw):
    if len(raw) > MAX_FRAME or not raw.endswith(b'\n'):
        raise ProtocolError('Invalid frame size or terminator')
    return json.loads(raw, object_pairs_hook=unique_object)


def write(stream, message):
    data = json.dumps(message, separators=(',', ':')).encode() + b'\n'
    if len(data) > MAX_FRAME:
        raise ProtocolError('Output frame exceeds limit')
    # Raw pipe writes can be partial. A stalled client/app-server must not hold
    # the privileged supervisor past its cleanup path. BytesIO is test-only.
    if isinstance(stream, io.BytesIO):
        stream.write(data)
        return
    fd = stream.fileno()
    os.set_blocking(fd, False)
    end = time.monotonic() + 10
    while data:
        remaining = end - time.monotonic()
        if remaining <= 0 or not select.select([], [fd], [], remaining)[1]:
            raise ProtocolError('Bound pipe write deadline exceeded')
        try:
            sent = os.write(fd, data)
        except BlockingIOError:
            continue
        if sent <= 0:
            raise ProtocolError('Bound pipe stopped accepting data')
        data = data[sent:]


def pump(stream, source, events):
    try:
        while True:
            raw = stream.readline(MAX_FRAME + 1)
            events.put((source, raw))
            if not raw or not raw.endswith(b'\n'):
                return
    except Exception:
        events.put(('failure', b''))


class InternalRPC:
    """Root's fixed no-inference command/exec channel for probes/protected tests."""
    def __init__(self, process):
        self.process = process
        self.events = queue.Queue(maxsize=8)
        self.counter = 0
        threading.Thread(target=pump, args=(process.stdout, 'server', self.events), daemon=True).start()

    def call(self, method, params, timeout=20):
        if method not in {'initialize', 'command/exec'}:
            raise ProtocolError('Internal RPC method denied')
        self.counter += 1
        request_id = self.counter
        write(self.process.stdin, {'id': request_id, 'method': method, 'params': params})
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            try:
                _, raw = self.events.get(timeout=max(.01, end - time.monotonic()))
            except queue.Empty:
                break
            if not raw:
                raise ProtocolError('Internal app-server stopped')
            response = parse(raw)
            if not isinstance(response, dict):
                raise ProtocolError('Internal response must be an object')
            if 'id' in response and 'method' in response:
                write(self.process.stdin, {'id': response['id'], 'error': {'code': -32000, 'message': 'Request denied'}})
                raise ProtocolError('Internal server request denied')
            if 'id' in response and (type(response['id']) is not int or response['id'] != request_id):
                raise ProtocolError('Unexpected internal response identity')
            if response.get('id') == request_id:
                if 'error' in response or not isinstance(response.get('result'), dict):
                    raise ProtocolError('Internal RPC failed')
                return response['result']
        raise ProtocolError('Internal RPC deadline exceeded')

    def initialize(self):
        self.call('initialize', {'clientInfo': {'name': 'imulab_trusted_probe', 'version': '1'},
                                 'capabilities': {'experimentalApi': True}})
        write(self.process.stdin, {'method': 'initialized', 'params': {}})


def bridge(process, ctx, client_input, client_output, on_initialized, on_completed):
    policy = Protocol(ctx['workspace'], ctx['run_id'])
    events = queue.Queue(maxsize=8)
    for stream, source in ((client_input, 'client'), (process.stdout, 'server')):
        threading.Thread(target=pump, args=(stream, source, events), daemon=True).start()
    end = time.monotonic() + 300
    while time.monotonic() < end:
        try:
            source, raw = events.get(timeout=1)
        except queue.Empty:
            if process.poll() is not None:
                raise ProtocolError('App-server exited before completion')
            continue
        if source == 'failure' or not raw:
            raise ProtocolError('Bound transport ended before completion')
        message = parse(raw)
        if source == 'client':
            write(process.stdin, policy.client(message))
        else:
            if isinstance(message, dict) and 'method' in message and 'id' in message:
                # Never send this request to an auto-approving Symphony client.
                write(process.stdin, {'id': message['id'], 'error': {'code': -32000, 'message': 'Request denied by runner'}})
            was_initialized = policy.initialized
            checked = policy.server(message)
            if policy.initialized and not was_initialized:
                on_initialized()
            if policy.completed is not None:
                # Persist trusted completion and quiesce BEFORE telling Symphony
                # it may run after_run. A failing callback never forwards success.
                on_completed(policy.completed)
                write(client_output, checked)
                return policy.completed
            write(client_output, checked)
    raise ProtocolError('Bound model turn deadline exceeded')

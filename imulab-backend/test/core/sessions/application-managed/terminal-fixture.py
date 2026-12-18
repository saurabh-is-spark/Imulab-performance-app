import errno
import json
import os
import pty
import select
import signal
import sys
import termios
import time

settings = json.load(sys.stdin)
script = "import {" + settings["method"] + "} from " + json.dumps(settings["module"]) + ";import {createHash} from 'node:crypto';"
script += "try{const value=await " + settings["method"] + "();process.stdout.write('RESULT:'+createHash('sha256').update(JSON.stringify(value)).digest('hex'));}catch{process.stdout.write('STOP');}"
child, master = pty.fork()
if child == 0:
    os.execl(settings["node"], settings["node"], "--input-type=module", "-e", script)
before = termios.tcgetattr(master)[3]
output = b""
sent = 0
hidden = True
deadline = time.monotonic() + 8
try:
    while time.monotonic() < deadline:
        ready, _, _ = select.select([master], [], [], 0.1)
        if not ready:
            continue
        try:
            chunk = os.read(master, 65536)
        except OSError as error:
            if error.errno == errno.EIO:
                break
            raise
        if not chunk:
            break
        output += chunk
        if output.count(b"(hidden): ") > sent:
            hidden = hidden and not bool(termios.tcgetattr(master)[3] & termios.ECHO)
            os.write(master, settings["attempts"][sent].encode() + b"\n")
            sent += 1
    else:
        raise RuntimeError("PTY deadline")
    os.waitpid(child, 0)
    child = None
    mask = termios.ECHO | termios.ICANON
    print(json.dumps({"output": output.decode(errors="replace"), "hidden": hidden,
                      "restored": termios.tcgetattr(master)[3] & mask == before & mask}))
finally:
    if child is not None:
        os.kill(child, signal.SIGKILL)
        os.waitpid(child, 0)
    os.close(master)

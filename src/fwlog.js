'use strict';

// Live firewall log: one root process (one password prompt) that streams UFW's kernel messages.
// The app cannot kill a root process, so the script stops by itself when its stdin closes,
// which also happens if the app quits or crashes.

const { spawn } = require('child_process');

const READY = '---READY---';
const SCRIPT = `export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
if command -v journalctl >/dev/null 2>&1; then
    echo '${READY}'
    journalctl -k -b -q -o short-iso --no-pager 2>/dev/null | grep -F '[UFW ' | tail -n 200
    journalctl -k -f -q -n 0 -o short-iso &
else
    log=
    for f in /var/log/ufw.log /var/log/kern.log /var/log/messages; do [ -f "$f" ] && { log=$f; break; }; done
    [ -n "$log" ] || { echo 'No firewall log found (journalctl or /var/log/ufw.log).' >&2; exit 3; }
    echo '${READY}'
    grep -F '[UFW ' "$log" | tail -n 200
    tail -n 0 -F "$log" 2>/dev/null &
fi
follower=$!
cat >/dev/null
kill "$follower" 2>/dev/null
exit 0
`;

let current = null;

function stop() {
    if (!current) return;
    const child = current;
    current = null;
    child.stdin.end();
}

/** Resolves { code, stderr } on failure or { ready: true } once authenticated.
 *  onLines gets batches of raw UFW log lines, onEnd is called if the stream stops by itself. */
function start(onLines, onEnd) {
    stop();
    return new Promise((resolve) => {
        const child = spawn('pkexec', ['/bin/bash', '-c', SCRIPT, 'du-limiter-log'], { stdio: ['pipe', 'pipe', 'pipe'] });
        current = child;
        let ready = false;
        let rest = '';
        let batch = [];
        let timer = null;
        let stderr = '';
        const flush = () => { timer = null; if (current === child && batch.length) onLines(batch); batch = []; };
        child.stdin.on('error', () => { /* already gone */ });
        child.stdout.setEncoding('utf8');
        child.stdout.on('data', (chunk) => {
            const lines = (rest + chunk).split('\n');
            rest = lines.pop();
            for (const line of lines) {
                if (line === READY) { ready = true; resolve({ ready: true }); } else if (line.includes('[UFW ')) batch.push(line);
            }
            // A flood of blocked packets must not flood the UI: send at most every 250 ms, newest 500.
            if (batch.length > 500) batch = batch.slice(-500);
            if (batch.length && !timer) timer = setTimeout(flush, 250);
        });
        child.stderr.setEncoding('utf8');
        child.stderr.on('data', (chunk) => { stderr = (stderr + chunk).slice(-2000); });
        child.on('error', (err) => {
            if (current === child) current = null;
            resolve({ code: 1, stderr: err.code === 'ENOENT' ? 'pkexec is not installed (install the polkit package).' : err.message });
        });
        child.on('close', (code) => {
            const unexpected = current === child;
            if (unexpected) { flush(); current = null; }
            if (!ready) resolve({ code: code || 1, stderr });
            else if (unexpected) onEnd();
        });
    });
}

module.exports = { start, stop };

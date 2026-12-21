'use strict';

const { app, BrowserWindow, ipcMain, Menu, dialog, shell } = require('electron');
const path = require('path');
const os = require('os');
const fs = require('fs');
const { execFile } = require('child_process');
const { version: APP_VERSION } = require('../package.json');

const LINKS = {
    repo: 'https://github.com/xXSalamanderXx/du-limiter',
    issues: 'https://github.com/xXSalamanderXx/du-limiter/issues',
    releases: 'https://github.com/xXSalamanderXx/du-limiter/releases',
    profile: 'https://github.com/xXSalamanderXx',
    support: 'https://buymeacoffee.com/SinZZzz'
};

const configDir = path.join(app.getPath('appData'), 'du-limiter');
const configFile = path.join(configDir, 'config.json');
const gpuFlagFile = path.join(configDir, 'disable-gpu');
const SAFE_PATH = '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin';

fs.mkdirSync(configDir, { recursive: true });

// The backend runs as root, so it is passed to bash as an argument straight from the
// app bundle instead of being copied to a user-writable file first.
const backendScript = fs.readFileSync(path.join(__dirname, 'backend.sh'), 'utf8');

// ---------- Startup: blank-window safeguards ----------

// Software rendering fallback: set automatically after a GPU crash, or on request.
if (process.env.DU_LIMITER_DISABLE_GPU === '1' || fs.existsSync(gpuFlagFile)) {
    app.disableHardwareAcceleration();
}

// A second launch focuses the existing window instead of starting a competing instance.
if (!app.requestSingleInstanceLock()) {
    app.exit(0);
}

let mainWindow = null;

function showWindow() {
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) mainWindow.show();
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1350, height: 950, minWidth: 1000, minHeight: 700,
        title: 'DU Limiter',
        icon: path.join(__dirname, 'assets', 'icon.png'),
        show: false,
        backgroundColor: '#0B0F19',
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
            spellcheck: false
        }
    });

    mainWindow.once('ready-to-show', showWindow);
    // Never leave the user with an invisible/blank window if the first paint is slow.
    const showFallback = setTimeout(showWindow, 2500);
    mainWindow.on('closed', () => { clearTimeout(showFallback); mainWindow = null; });

    // Recover from a failed load or a crashed renderer instead of staying blank.
    let reloads = 0;
    const tryReload = () => {
        if (mainWindow && !mainWindow.isDestroyed() && reloads++ < 3) setTimeout(() => mainWindow && mainWindow.reload(), 300);
    };
    mainWindow.webContents.on('did-fail-load', (_e, code, desc, _url, isMainFrame) => {
        if (isMainFrame) { console.error(`Page failed to load (${code} ${desc}), retrying`); tryReload(); }
    });
    mainWindow.webContents.on('render-process-gone', (_e, details) => {
        console.error('Renderer gone:', details.reason);
        if (details.reason !== 'clean-exit') tryReload();
    });
    mainWindow.webContents.on('did-finish-load', () => { reloads = 0; });

    // The UI is a local page: block navigation and pop-ups.
    mainWindow.webContents.on('will-navigate', (e) => e.preventDefault());
    mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

    mainWindow.loadFile(path.join(__dirname, 'index.html'));
    Menu.setApplicationMenu(buildMenu());
}

app.on('child-process-gone', (_e, details) => {
    if (details.type === 'GPU' && details.reason !== 'clean-exit' && !fs.existsSync(gpuFlagFile)) {
        // A GPU crash is a classic cause of a white window on Linux. Switch to software
        // rendering for future launches and restart once.
        console.error('GPU process crashed, relaunching with hardware acceleration disabled');
        try { fs.writeFileSync(gpuFlagFile, `GPU process ${details.reason} at ${new Date().toISOString()}\n`); } catch (_) { /* ignore */ }
        app.relaunch();
        app.exit(0);
    }
});

app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    showWindow();
    mainWindow.focus();
});

app.whenReady().then(() => {
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => app.quit());

// ---------- Menu ----------

function send(channel) {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel);
}

function buildMenu() {
    return Menu.buildFromTemplate([
        {
            label: '📁 File',
            submenu: [
                {
                    label: '📤 Export Settings',
                    click: async () => {
                        const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
                            title: 'Export DU Limiter Settings',
                            defaultPath: path.join(app.getPath('downloads'), 'du-limiter-config.json'),
                            filters: [{ name: 'JSON Files', extensions: ['json'] }]
                        });
                        if (canceled || !filePath) return;
                        try {
                            fs.writeFileSync(filePath, JSON.stringify(readSettings(), null, 2));
                            dialog.showMessageBox(mainWindow, { type: 'info', title: 'Success', message: 'Settings exported successfully.' });
                        } catch (err) {
                            dialog.showErrorBox('Export failed', err.message);
                        }
                    }
                },
                {
                    label: '📥 Import Settings',
                    click: async () => {
                        const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
                            title: 'Import DU Limiter Settings',
                            filters: [{ name: 'JSON Files', extensions: ['json'] }],
                            properties: ['openFile']
                        });
                        if (canceled || !filePaths || !filePaths.length) return;
                        try {
                            const data = JSON.parse(fs.readFileSync(filePaths[0], 'utf8'));
                            if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('The file is not a DU Limiter settings file.');
                            writeSettings(data);
                            send('config-imported');
                        } catch (err) {
                            dialog.showErrorBox('Import failed', `Could not import settings:\n${err.message}`);
                        }
                    }
                },
                { type: 'separator' },
                { label: '❌ Quit', role: 'quit' }
            ]
        },
        {
            label: '👁️ View',
            submenu: [
                { role: 'reload' },
                { role: 'toggleDevTools' },
                { type: 'separator' },
                { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' },
                { type: 'separator' },
                { role: 'togglefullscreen' }
            ]
        },
        {
            label: 'ℹ️ Help',
            submenu: [
                { label: '❤️ Support', click: () => send('open-support-modal') },
                { type: 'separator' },
                { label: '🐙 GitHub Repository', click: () => shell.openExternal(LINKS.repo) },
                { label: '🐞 Report a Bug', click: () => shell.openExternal(LINKS.issues) },
                { label: '⬇️ Check for Updates', click: () => shell.openExternal(LINKS.releases) },
                { label: '👨‍💻 xXSalamanderXx on GitHub', click: () => shell.openExternal(LINKS.profile) },
                { type: 'separator' },
                {
                    label: '📖 How to Use',
                    click: () => dialog.showMessageBox(mainWindow, {
                        type: 'info', title: 'How to Use',
                        message: 'LIMITS TAB:\nSelect an adapter, set download/upload limits for a process, and toggle it active.\n\nFIREWALL TAB:\nManage global UFW rules, default routing policies, and quickly block complete adapters or local subnets.\n\nNOTE: System firewall and limiter changes require root authentication via pkexec.'
                    })
                },
                {
                    label: '💡 About',
                    click: async () => {
                        const { response } = await dialog.showMessageBox(mainWindow, {
                            type: 'info',
                            title: 'About DU Limiter',
                            buttons: ['OK', 'Open GitHub'],
                            defaultId: 0,
                            message: `DU Limiter\nVersion ${APP_VERSION}`,
                            detail: `Advanced, visual network shaping & firewall management for Linux.\nCreated by xXSalamanderXx 👨‍💻\n${LINKS.repo}\n\n⚠️ DISCLAIMER:\nThis application integrates directly with kernel routing (tc, cgroups, iptables, ufw). The creator is not liable for unintended network disruptions.`
                        });
                        if (response === 1) shell.openExternal(LINKS.repo);
                    }
                }
            ]
        }
    ]);
}

// ---------- Settings ----------

function readSettings() {
    try {
        const data = JSON.parse(fs.readFileSync(configFile, 'utf8'));
        return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    } catch (err) {
        if (err.code !== 'ENOENT') {
            // Keep a copy of the unreadable file and start fresh instead of breaking the UI.
            console.error('Config file is unreadable, starting with defaults:', err.message);
            try { fs.renameSync(configFile, `${configFile}.corrupt-${Date.now()}`); } catch (_) { /* ignore */ }
        }
        return {};
    }
}

function writeSettings(settings) {
    // Write to a temp file and rename, so a crash mid-write cannot corrupt the config.
    const tmp = `${configFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(settings, null, 2));
    fs.renameSync(tmp, configFile);
}

ipcMain.handle('load-settings', () => readSettings());
ipcMain.handle('save-settings', (_e, s) => {
    if (!s || typeof s !== 'object' || Array.isArray(s)) return false;
    writeSettings(s);
    return true;
});
ipcMain.handle('purge-settings', () => { fs.rmSync(configFile, { force: true }); return true; });
ipcMain.handle('app-info', () => ({ version: APP_VERSION, links: LINKS }));
ipcMain.handle('open-link', (_e, key) => { if (Object.hasOwn(LINKS, key)) shell.openExternal(LINKS[key]); });

// ---------- System info ----------

const IFACE_RE = /^[A-Za-z0-9_.@:-]{1,15}$/;

ipcMain.handle('get-interfaces', () => {
    const interfaces = os.networkInterfaces();
    return Object.keys(interfaces)
        .filter(name => name !== 'lo' && name !== 'duifb0')
        .map(name => ({ name, ip: interfaces[name].find(i => i.family === 'IPv4')?.address || 'No IPv4' }));
});

ipcMain.handle('get-network-stats', async (_e, iface) => {
    if (typeof iface !== 'string' || !IFACE_RE.test(iface)) return null;
    try {
        const dir = path.join('/sys/class/net', iface, 'statistics');
        const [rx, tx] = await Promise.all([
            fs.promises.readFile(path.join(dir, 'rx_bytes'), 'utf8'),
            fs.promises.readFile(path.join(dir, 'tx_bytes'), 'utf8')
        ]);
        return { rx: parseInt(rx, 10), tx: parseInt(tx, 10) };
    } catch (_) { return null; }
});

const MAX_PROCESSES = 150;
ipcMain.handle('get-processes', () => new Promise((resolve) => {
    execFile('ps', ['-eo', 'pid=,rss=,comm=', '--sort=-rss'], { maxBuffer: 8 * 1024 * 1024 }, (error, stdout) => {
        if (error) { resolve([]); return; }
        const list = [];
        for (const line of stdout.split('\n')) {
            const m = line.match(/^\s*(\d+)\s+(\d+)\s+(.+?)\s*$/);
            // rss 0 = kernel threads, which have no network sockets of their own.
            if (!m || m[2] === '0' || m[1] === String(process.pid)) continue;
            list.push({ pid: m[1], name: m[3] });
            if (list.length >= MAX_PROCESSES) break;
        }
        resolve(list);
    });
}));

ipcMain.handle('check-ufw', async () => {
    for (const dir of ['/usr/sbin', '/sbin', '/usr/local/sbin', '/usr/bin', '/bin']) {
        try { await fs.promises.access(path.join(dir, 'ufw'), fs.constants.X_OK); return true; } catch (_) { /* next */ }
    }
    return false;
});

// ---------- Privileged operations (pkexec) ----------

function friendlyError(code, stderr) {
    if (code === 126) return 'Authentication was cancelled.';
    if (code === 127 && !stderr.trim()) return 'Not authorized (pkexec / polkit agent unavailable?).';
    return stderr.trim() || `Command failed with exit code ${code}.`;
}

/** Run a bash script as root. Script and arguments are passed as argv: no shell parsing on our side. */
function runAsRoot(script, args = []) {
    return new Promise((resolve) => {
        execFile('pkexec', ['/bin/bash', '-c', script, 'du-limiter', ...args], { maxBuffer: 8 * 1024 * 1024 }, (error, stdout, stderr) => {
            const code = error ? (typeof error.code === 'number' ? error.code : 1) : 0;
            if (error && error.code === 'ENOENT') {
                resolve({ success: false, stdout: '', stderr: 'pkexec is not installed (install the polkit package).' });
                return;
            }
            resolve({ success: !error, code, stdout: stdout || '', stderr: error ? friendlyError(code, stderr || '') : (stderr || '') });
        });
    });
}

const UNITS = new Set(['KB/s', 'MB/s']);
const ACTIONS = new Set(['enable', 'disable', 'block', 'unblock', 'reset']);
const NUM_RE = /^\d{1,7}(\.\d{1,3})?$/;

function jobArgs(job) {
    const pid = String(job.pid ?? '');
    const iface = String(job.interface || 'any');
    const action = String(job.action || '');
    if (!/^\d{1,8}$/.test(pid)) throw new Error(`Invalid PID: ${pid}`);
    if (!IFACE_RE.test(iface)) throw new Error(`Invalid interface: ${iface}`);
    if (!ACTIONS.has(action)) throw new Error(`Invalid action: ${action}`);
    const num = (v) => (NUM_RE.test(String(v ?? '')) ? String(v) : '0');
    const unit = (u) => (UNITS.has(u) ? u : 'KB/s');
    return [iface, pid, num(job.downLimit), num(job.upLimit), unit(job.dlUnit), unit(job.ulUnit), action];
}

ipcMain.handle('apply-limits', async (_e, jobs) => {
    try {
        if (!Array.isArray(jobs) || jobs.length === 0) return { success: true, stdout: '', stderr: '' };
        const args = ['--batch', ...jobs.flatMap(jobArgs)];
        return await runAsRoot(backendScript, args);
    } catch (err) {
        return { success: false, stdout: '', stderr: err.message };
    }
});

// UFW commands are built by the UI; only plain `ufw ...` invocations made of safe tokens are
// accepted, so user-typed values (IP, port) can never inject extra shell commands as root.
const UFW_TOKEN_RE = /^[A-Za-z0-9_.,:/-]+$/;
function validateUfwCommand(cmd) {
    // Plain spaces only: a newline or tab would start a new command in the root script.
    if (typeof cmd !== 'string' || /[^\x20-\x7e]/.test(cmd)) return false;
    let tokens = cmd.trim().split(/ +/);
    if (tokens.length >= 2 && tokens[tokens.length - 2] === '||' && tokens[tokens.length - 1] === 'true') tokens = tokens.slice(0, -2);
    return tokens[0] === 'ufw' && tokens.length >= 2 && tokens.every(t => UFW_TOKEN_RE.test(t));
}

ipcMain.handle('run-ufw', async (_e, commands) => {
    if (!Array.isArray(commands) || commands.length === 0) return { success: false, stdout: '', stderr: 'No firewall commands given.' };
    const bad = commands.find(c => !validateUfwCommand(c));
    if (bad !== undefined) return { success: false, stdout: '', stderr: `Rejected unsafe firewall command: ${bad}` };
    const script = `export PATH=${SAFE_PATH}\nstatus=0\n${commands.map(c => (c.endsWith('|| true') ? c : `${c} || status=1`)).join('\n')}\nexit $status\n`;
    return runAsRoot(script);
});

ipcMain.handle('ufw-status', () => runAsRoot(`export PATH=${SAFE_PATH}\nufw status numbered && echo '---SPLIT---' && ufw status verbose\n`));

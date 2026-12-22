'use strict';

const { app, BrowserWindow, ipcMain, Menu, Tray, Notification, dialog, shell, clipboard, nativeImage, net } = require('electron');
const path = require('path');
const os = require('os');
const fs = require('fs');
const { execFile } = require('child_process');
const { version: APP_VERSION } = require('../package.json');
const deps = require('./deps');
const fwlog = require('./fwlog');
const { splitCommand, joinCommand, reorderCommands } = require('./rules');

const LINKS = {
    repo: 'https://github.com/xXSalamanderXx/du-limiter',
    issues: 'https://github.com/xXSalamanderXx/du-limiter/issues',
    releases: 'https://github.com/xXSalamanderXx/du-limiter/releases',
    profile: 'https://github.com/xXSalamanderXx',
    support: 'https://buymeacoffee.com/SinZZzz'
};
const REPO_SLUG = 'xXSalamanderXx/du-limiter';

const configDir = path.join(app.getPath('appData'), 'du-limiter');
const configFile = path.join(configDir, 'config.json');
const gpuFlagFile = path.join(configDir, 'disable-gpu');
const SAFE_PATH = '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin';

fs.mkdirSync(configDir, { recursive: true });

// The backend runs as root, so it is passed to bash as an argument straight from the
// app bundle instead of being copied to a user-writable file first.
const backendScript = fs.readFileSync(path.join(__dirname, 'backend.sh'), 'utf8');

// ---------- Startup: blank-window safeguards ----------

/** Restart the app. Inside an AppImage the binary lives in a mount that disappears on exit,
 *  so the AppImage file itself has to be relaunched. */
function relaunchApp() {
    const opts = process.env.APPIMAGE ? { execPath: process.env.APPIMAGE, args: process.argv.slice(1) } : undefined;
    app.relaunch(opts);
    app.releaseSingleInstanceLock();
    app.exit(0);
}

// Software rendering fallback: set automatically after a GPU crash, or on request.
if (process.env.DU_LIMITER_DISABLE_GPU === '1' || fs.existsSync(gpuFlagFile)) {
    app.disableHardwareAcceleration();
}

// A second launch focuses the existing window instead of starting a competing instance.
if (!app.requestSingleInstanceLock()) {
    app.exit(0);
}

let mainWindow = null;
let tray = null;
let isQuitting = false;
let trayHintShown = false;
const iconPath = path.join(__dirname, 'assets', 'icon.png');

function showWindow() {
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) mainWindow.show();
}

function focusWindow() {
    if (!mainWindow || mainWindow.isDestroyed()) { createWindow(); return; }
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1350, height: 950, minWidth: 1000, minHeight: 700,
        title: 'DU Limiter',
        icon: iconPath,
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
    mainWindow.webContents.on('did-start-loading', () => fwlog.stop()); // page reload
    mainWindow.on('closed', () => { fwlog.stop(); clearTimeout(showFallback); mainWindow = null; });
    mainWindow.on('close', onWindowClose);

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
        relaunchApp();
    }
});

// Launching the app again while it sits in the tray brings the window back. This is also
// the way back on desktops that do not show tray icons.
app.on('second-instance', focusWindow);

app.whenReady().then(() => {
    createWindow();
    createTray();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('before-quit', () => { isQuitting = true; });
app.on('will-quit', () => fwlog.stop());
app.on('window-all-closed', () => app.quit());

function quitApp() {
    isQuitting = true;
    app.quit();
}

// ---------- Close behaviour & system tray ----------

const CLOSE_BEHAVIORS = new Set(['ask', 'tray', 'quit']);

function getCloseBehavior() {
    const value = readSettings().closeBehavior;
    return CLOSE_BEHAVIORS.has(value) ? value : 'ask';
}

function setCloseBehavior(value) {
    const settings = readSettings();
    settings.closeBehavior = value;
    writeSettings(settings);
    // The renderer keeps its own copy of the settings and saves it as a whole: keep it in step.
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('close-behavior-changed', value);
}

function hideToTray() {
    createTray();
    mainWindow.hide();
    if (!trayHintShown && Notification.isSupported()) {
        trayHintShown = true;
        new Notification({
            title: 'DU Limiter is still running',
            body: 'It is in the system tray. Click the tray icon to open it again or quit.',
            icon: iconPath,
            silent: true
        }).show();
    }
}

let closePromptOpen = false;
async function onWindowClose(e) {
    if (isQuitting) return;
    const behavior = getCloseBehavior();
    if (behavior === 'quit') { quitApp(); return; }
    e.preventDefault();
    if (behavior === 'tray') { hideToTray(); return; }
    if (closePromptOpen) return;
    closePromptOpen = true;
    try {
        const { response, checkboxChecked } = await dialog.showMessageBox(mainWindow, {
            type: 'question',
            title: 'Close DU Limiter',
            message: 'Minimise DU Limiter to the system tray, or quit?',
            detail: 'Keep DU Limiter running in the system tray so your speed limits and blocks stay managed. Firewall (UFW) rules are permanent either way.\n\nYou can change this later in Settings → When Closing the Window.',
            buttons: ['Minimise to Tray', 'Quit', 'Cancel'],
            defaultId: 0,
            cancelId: 2,
            checkboxLabel: "Don't ask again",
            checkboxChecked: false
        });
        if (response === 2) return;
        const choice = response === 0 ? 'tray' : 'quit';
        if (checkboxChecked) setCloseBehavior(choice);
        if (choice === 'tray') hideToTray(); else quitApp();
    } finally {
        closePromptOpen = false;
    }
}

function createTray() {
    if (tray) return;
    try {
        const image = nativeImage.createFromPath(iconPath).resize({ width: 32, height: 32, quality: 'best' });
        tray = new Tray(image);
    } catch (err) {
        console.error('System tray is unavailable:', err.message);
        return;
    }
    tray.setToolTip('DU Limiter');
    tray.setContextMenu(Menu.buildFromTemplate([
        { label: 'Open DU Limiter', click: focusWindow },
        { type: 'separator' },
        { label: 'Check for Updates', click: () => checkForUpdates() },
        { label: 'About', click: showAbout },
        { label: 'Support Me ❤️', click: openSupport },
        { type: 'separator' },
        { label: 'Quit DU Limiter', click: quitApp }
    ]));
    // Some desktops (e.g. KDE) send a left click instead of opening the menu.
    tray.on('click', focusWindow);
}

function openSupport() {
    focusWindow();
    send('open-support-modal');
}

async function showAbout() {
    const options = {
        type: 'info',
        title: 'About DU Limiter',
        buttons: ['OK', 'Changelog', 'Open GitHub'],
        defaultId: 0,
        cancelId: 0,
        message: `DU Limiter\nVersion ${APP_VERSION}`,
        detail: `Advanced, visual network shaping & firewall management for Linux.\nCreated by xXSalamanderXx 👨‍💻\n${LINKS.repo}\n\n⚠️ DISCLAIMER:\nThis application integrates directly with kernel routing (tc, cgroups, iptables, ufw). The creator is not liable for unintended network disruptions.`
    };
    const parent = mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() ? mainWindow : null;
    const { response } = parent ? await dialog.showMessageBox(parent, options) : await dialog.showMessageBox(options);
    if (response === 1) openChangelog();
    if (response === 2) shell.openExternal(LINKS.repo);
}

function openChangelog() {
    focusWindow();
    send('open-changelog');
}

// ---------- Update check ----------

function compareVersions(a, b) {
    const pa = String(a).replace(/^v/, '').split(/[.-]/).map(n => parseInt(n, 10) || 0);
    const pb = String(b).replace(/^v/, '').split(/[.-]/).map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
    return 0;
}

/** The window shows the result (see setupUpdateCheck in renderer.js). */
function checkForUpdates() {
    focusWindow();
    send('open-update-check');
}

ipcMain.handle('check-updates', async () => {
    try {
        const res = await net.fetch(`https://api.github.com/repos/${REPO_SLUG}/releases/latest`, {
            headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'du-limiter' },
            signal: AbortSignal.timeout(15000)
        });
        if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
        const release = await res.json();
        const latest = String(release.tag_name || '').replace(/^v/, '');
        if (!latest) throw new Error('No release found');
        return { ok: true, current: APP_VERSION, latest, newer: compareVersions(latest, APP_VERSION) > 0, notes: String(release.body || '').slice(0, 50000) };
    } catch (err) {
        return { ok: false, current: APP_VERSION, error: err.name === 'TimeoutError' ? 'GitHub did not answer in time.' : err.message };
    }
});

const CHANGELOG_LIMIT = 10;

/** The newest versions in the bundled CHANGELOG.md. `isNew` marks those after `since`, the version used before. */
ipcMain.handle('changelog', (_e, since) => {
    try {
        const text = fs.readFileSync(path.join(__dirname, '..', 'CHANGELOG.md'), 'utf8').replace(/^\[[^\]]+\]: .*$/gm, '');
        const known = typeof since === 'string' && /^\d+\.\d+\.\d+$/.test(since);
        return text.split(/^## /m).slice(1).map(part => {
            const m = part.match(/^\[(\d+\.\d+\.\d+)\](?: - (\S+))?.*\n([\s\S]*)$/);
            return m && { version: m[1], date: m[2] || '', notes: m[3].trim(), isNew: known && compareVersions(m[1], since) > 0 };
        }).filter(r => r && compareVersions(r.version, APP_VERSION) <= 0).slice(0, CHANGELOG_LIMIT);
    } catch (err) {
        console.error('Changelog unavailable:', err.message);
        return [];
    }
});

// ---------- Menu ----------

function send(channel) {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel);
}

function buildMenu() {
    return Menu.buildFromTemplate([
        {
            label: '📁 File',
            submenu: [
                { label: '📤 Export Configuration…', click: () => exportConfig() },
                { label: '🛡️ Export Firewall Only…', click: () => exportFirewall() },
                { label: '📥 Import Configuration…', click: () => importConfig() },
                { type: 'separator' },
                { label: '❌ Quit', accelerator: 'CmdOrCtrl+Q', click: quitApp }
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
                { label: '⬇️ Check for Updates', click: () => checkForUpdates() },
                { label: '📜 Changelog', click: openChangelog },
                { label: '👨‍💻 xXSalamanderXx on GitHub', click: () => shell.openExternal(LINKS.profile) },
                { type: 'separator' },
                {
                    label: '📖 How to Use',
                    click: () => dialog.showMessageBox(mainWindow, {
                        type: 'info', title: 'How to Use',
                        message: 'LIMITS TAB:\nSelect an adapter, set download/upload limits for a process, and toggle it active.\n\nFIREWALL TAB:\nManage global UFW rules, default routing policies, and allow or block common services (LAN, SMB, SSH, Plex/Jellyfin, printers and more) with one click.\n\nNEED HELP?\nClick any round "i" button for an explanation and the recommended setting.\n\nSYSTEM TRAY:\nClosing the window can minimise DU Limiter to the system tray so it keeps running. Choose the close behaviour in Settings.\n\nBACKUP:\nFile → Export/Import Configuration saves and restores all settings, process limits and UFW firewall rules.\n\nNOTE: System firewall and limiter changes require root authentication via pkexec.'
                    })
                },
                { label: '💡 About', click: showAbout }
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

ipcMain.handle('check-ufw', () => ufwInstalled());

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

// UFW commands are built by the UI. splitCommand() only accepts plain words and 'quoted text', and every
// word is quoted again before it reaches the root shell, so typed values can never become shell commands.
function safeUfwCommand(cmd) {
    if (typeof cmd !== 'string') return null;
    const optional = / \|\| true$/.test(cmd);
    const words = splitCommand(cmd.replace(/ \|\| true$/, ''));
    if (!words || words[0] !== 'ufw' || words.length < 2) return null;
    return joinCommand(words) + (optional ? ' || true' : '');
}
const validateUfwCommand = (cmd) => safeUfwCommand(cmd) !== null;

let loadedStatus = null; // the firewall state the window is showing

const STATUS_MARK = '---STATUS---';
const UFW_STATUS = `ufw status verbose || exit 1
echo '---SPLIT---'; grep -E '^DEFAULT_(INPUT|OUTPUT|FORWARD)_POLICY=' /etc/default/ufw || true
echo '---SPLIT---'; ufw show added
`;

/** The new firewall state comes back with the result, so a change needs only one password prompt. */
function withStatus(res) {
    const [stdout, status] = res.stdout.split(`${STATUS_MARK}\n`);
    const complete = status && status.includes('---SPLIT---') ? status : null;
    if (complete) loadedStatus = complete;
    return { ...res, stdout, status: complete };
}

ipcMain.handle('run-ufw', async (_e, commands) => {
    if (!Array.isArray(commands) || commands.length === 0) return { success: false, stdout: '', stderr: 'No firewall commands given.' };
    const bad = commands.find(c => !validateUfwCommand(c));
    if (bad !== undefined) return { success: false, stdout: '', stderr: `Rejected unsafe firewall command: ${bad}` };
    return withStatus(await runUfwCommands(commands, `echo '${STATUS_MARK}'\n( ${UFW_STATUS})`));
});

const readUfwStatus = () => runAsRoot(`export PATH=${SAFE_PATH}\n${UFW_STATUS}`);
ipcMain.handle('ufw-status', async () => {
    const res = await readUfwStatus();
    if (res.success) loadedStatus = res.stdout;
    return res;
});

// Reorder and/or remove rules, all or nothing: the rule files are backed up and put back if any
// command fails or the result is not exactly the requested list.
const REORDER_HEAD = `export PATH=${SAFE_PATH}
show() { ufw show added | grep '^ufw '; }
[ "$(show)" = "$1" ] || { echo 'The firewall rules were changed by something else. Refresh and try again.' >&2; exit 4; }
files='/etc/ufw/user.rules /etc/ufw/user6.rules'
backup=$(mktemp -d) && cp -p $files "$backup/" || { echo 'Could not back up the rules, nothing was changed.' >&2; exit 5; }
undo() {
    if cp -p "$backup/user.rules" "$backup/user6.rules" /etc/ufw/ && ufw reload >/dev/null; then
        rm -rf "$backup"; echo 'The change failed, so your previous rules were restored.' >&2
    else echo "The change failed and the rules could not be restored. Backup: $backup" >&2; fi
    exit 1
}
trap undo HUP INT TERM
`;

ipcMain.handle('reorder-ufw', async (_e, before, after) => {
    const valid = (list) => Array.isArray(list) && list.every(l => /^ufw (route )?(allow|deny|reject|limit) /.test(l) && validateUfwCommand(l)) && new Set(list).size === list.length;
    if (!valid(before) || !valid(after) || !after.every(l => before.includes(l))) return { success: false, stdout: '', stderr: 'These rules cannot be reordered automatically.' };
    const commands = reorderCommands(before, after).map(safeUfwCommand);
    const script = `${REORDER_HEAD}${commands.map(c => `${c} >/dev/null || undo`).join('\n')}
[ "$(show)" = "$2" ] || undo
trap - HUP INT TERM
rm -rf "$backup"
echo '${STATUS_MARK}'
${UFW_STATUS}`;
    return withStatus(await runAsRoot(script, [before.join('\n'), after.join('\n')]));
});

ipcMain.handle('start-fw-log', async (e) => {
    const send = (channel, data) => { if (!e.sender.isDestroyed()) e.sender.send(channel, data); };
    const res = await fwlog.start((lines) => send('fw-log', lines), () => send('fw-log-ended'));
    return res.ready ? { success: true } : { success: false, stderr: friendlyError(res.code, res.stderr) };
});
ipcMain.handle('stop-fw-log', () => fwlog.stop());

async function runUfwCommands(commands, after = '') {
    const lines = commands.map(safeUfwCommand).map(c => (c.endsWith('|| true') ? c : `${c} || status=1`));
    return runAsRoot(`export PATH=${SAFE_PATH}\nstatus=0\n${lines.join('\n')}\n${after}\nexit $status\n`);
}

// ---------- Dependencies ----------

ipcMain.handle('check-dependencies', () => deps.checkDependencies());
ipcMain.handle('copy-text', (_e, text) => { if (typeof text === 'string' && text.length < 10000) clipboard.writeText(text); });
ipcMain.handle('restart-app', () => relaunchApp());
ipcMain.handle('set-close-behavior', (_e, value) => { if (CLOSE_BEHAVIORS.has(value)) setCloseBehavior(value); });

// ---------- Export / import of the whole configuration ----------
//
// File format: { app: 'du-limiter', format: 2, version, exportedAt, settings, firewall }
// firewall = { active, defaults: { incoming, outgoing, routed }, rules: ['ufw allow 22/tcp', ...] } or null.
// A plain settings object (exports from 1.0.0) is still accepted.

const POLICY_NAMES = { DROP: 'deny', ACCEPT: 'allow', REJECT: 'reject' };
const POLICIES = new Set(['allow', 'deny', 'reject']);

const ufwInstalled = () => deps.findBinary('ufw');

/** Rules as `ufw ...` commands, from `ufw show added`, including comments (they hold the labels of rules
 *  added by the quick cards). Anything that is not safe to run again is reported as skipped. */
function parseAddedRules(text) {
    const rules = [];
    const skipped = [];
    for (const raw of text.split('\n')) {
        const line = raw.trim();
        if (!line.startsWith('ufw ')) continue;
        if (validateUfwCommand(line)) rules.push(line); else skipped.push(line);
    }
    return { rules, skipped };
}

/** Firewall state for an export. `status` is UFW_STATUS output; without it, it is read (password prompt). */
async function readFirewallState(status) {
    if (!ufwInstalled()) return { firewall: null, note: 'UFW is not installed.' };
    if (!status) {
        const res = await readUfwStatus();
        if (!res.success) return { firewall: null, note: res.stderr };
        status = res.stdout;
    }
    const [verbose = '', defaults = '', added = ''] = status.split('---SPLIT---');
    const policy = (key) => {
        const m = defaults.match(new RegExp(`^DEFAULT_${key}_POLICY="?([A-Z]+)"?`, 'm'));
        return m ? POLICY_NAMES[m[1]] || null : null;
    };
    const { rules, skipped } = parseAddedRules(added);
    return {
        firewall: {
            active: /Status:\s*active/.test(verbose),
            defaults: { incoming: policy('INPUT'), outgoing: policy('OUTPUT'), routed: policy('FORWARD') },
            rules
        },
        skipped
    };
}

function dialogParent() {
    return mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() ? mainWindow : null;
}
const messageBox = (opts) => (dialogParent() ? dialog.showMessageBox(dialogParent(), opts) : dialog.showMessageBox(opts));

async function askExportPath(title, name) {
    const opts = {
        title,
        defaultPath: path.join(app.getPath('downloads'), `${name}-${new Date().toISOString().slice(0, 10)}.json`),
        filters: [{ name: 'JSON Files', extensions: ['json'] }]
    };
    const { canceled, filePath } = dialogParent() ? await dialog.showSaveDialog(dialogParent(), opts) : await dialog.showSaveDialog(opts);
    return canceled ? null : filePath || null;
}

function writeExport(filePath, content) {
    try {
        fs.writeFileSync(filePath, JSON.stringify({ app: 'du-limiter', format: 2, version: APP_VERSION, exportedAt: new Date().toISOString(), ...content }, null, 2));
        return true;
    } catch (err) {
        dialog.showErrorBox('Export failed', err.message);
        return false;
    }
}

const skippedText = (skipped) => (skipped && skipped.length ? `\nSkipped ${skipped.length} rule(s) that cannot be restored automatically:\n${skipped.join('\n')}` : '');

async function exportConfig() {
    const filePath = await askExportPath('Export DU Limiter Configuration', 'du-limiter-config');
    if (!filePath) return { success: false, canceled: true };
    // Reading the firewall needs root: one password prompt.
    const fw = await readFirewallState();
    if (!writeExport(filePath, { settings: readSettings(), firewall: fw.firewall })) return { success: false };
    const lines = ['App settings, themes and process limits were exported.'];
    if (fw.firewall) lines.push(`Firewall: ${fw.firewall.rules.length} rule(s), default policies and on/off state were exported.`);
    else lines.push(`Firewall rules were NOT included: ${fw.note}`);
    lines.push(skippedText(fw.skipped));
    await messageBox({ type: fw.firewall ? 'info' : 'warning', title: 'Export Complete', message: 'Configuration exported.', detail: `${lines.join('\n').trim()}\n\n${filePath}` });
    return { success: true };
}

/** Only the firewall: rules in order with labels, defaults and on/off state. With `fromLoaded` the state
 *  the window already shows is used, so a backup before a fix needs no extra password prompt. */
async function exportFirewall(fromLoaded = false) {
    const filePath = await askExportPath('Export Firewall Only', 'du-limiter-firewall');
    if (!filePath) return { success: false, canceled: true };
    const fw = await readFirewallState(fromLoaded ? loadedStatus : null);
    if (!fw.firewall) {
        dialog.showErrorBox('Export failed', `The firewall could not be read:\n${fw.note}`);
        return { success: false };
    }
    if (!writeExport(filePath, { type: 'firewall', firewall: fw.firewall })) return { success: false };
    if (!fromLoaded || fw.skipped.length) {
        await messageBox({ type: fw.skipped.length ? 'warning' : 'info', title: 'Export Complete', message: 'Firewall exported.', detail: `${fw.firewall.rules.length} rule(s), default policies and on/off state.\n${skippedText(fw.skipped)}\n${filePath}\n\nRestore it with Import in Settings.` });
    }
    return { success: true, filePath };
}

function validFirewall(fw) {
    if (!fw || typeof fw !== 'object' || Array.isArray(fw)) return null;
    const rules = Array.isArray(fw.rules) ? fw.rules.filter(r => typeof r === 'string' && validateUfwCommand(r) && !/\|\|/.test(r)) : [];
    const defaults = {};
    for (const dir of ['incoming', 'outgoing', 'routed']) {
        const v = fw.defaults && fw.defaults[dir];
        if (POLICIES.has(v)) defaults[dir] = v;
    }
    return { active: fw.active === true, defaults, rules, invalid: Array.isArray(fw.rules) ? fw.rules.length - rules.length : 0 };
}

async function importConfig() {
    const opts = { title: 'Import DU Limiter Configuration', filters: [{ name: 'JSON Files', extensions: ['json'] }], properties: ['openFile'] };
    const { canceled, filePaths } = dialogParent() ? await dialog.showOpenDialog(dialogParent(), opts) : await dialog.showOpenDialog(opts);
    if (canceled || !filePaths || !filePaths.length) return { success: false, canceled: true };

    let settings;
    let firewall = null;
    let firewallOnly = false;
    try {
        const data = JSON.parse(fs.readFileSync(filePaths[0], 'utf8'));
        if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('The file is not a DU Limiter configuration file.');
        if (data.app === 'du-limiter') {
            settings = data.settings;
            firewall = validFirewall(data.firewall);
            firewallOnly = data.type === 'firewall';
            if (firewallOnly && !firewall) throw new Error('The file has no valid firewall settings.');
        } else {
            settings = data; // 1.0.0 export: settings only
        }
        if (!firewallOnly && (!settings || typeof settings !== 'object' || Array.isArray(settings))) throw new Error('The file has no valid settings.');
    } catch (err) {
        dialog.showErrorBox('Import failed', `Could not import the configuration:\n${err.message}`);
        return { success: false };
    }

    let fwMode = 'none';
    if (firewall) {
        const d = firewall.defaults;
        const summary = [
            `Firewall rules: ${firewall.rules.length}`,
            `Default policy: incoming ${d.incoming || '?'}, outgoing ${d.outgoing || '?'}${d.routed ? `, routed ${d.routed}` : ''}`,
            `Firewall was: ${firewall.active ? 'ACTIVE' : 'inactive'}`
        ];
        if (firewall.invalid) summary.push(`${firewall.invalid} unsafe/invalid rule(s) in the file will be ignored.`);
        const { response } = await messageBox({
            type: 'question',
            title: 'Import Configuration',
            message: firewallOnly ? 'This is a firewall backup. How should it be imported?' : 'This file also contains UFW firewall settings. How should they be imported?',
            detail: `${summary.join('\n')}\n\n• Replace: resets UFW (it keeps a backup of the old rules in /etc/ufw), then restores the policies, rules and on/off state from the file.\n• Add Missing Rules: keeps your current firewall and only adds rules from the file that you don't have.${firewallOnly ? '\n\nYour app settings are not changed.' : '\n• App Settings Only: leaves the firewall untouched.\n\nApp settings, themes and process limits are imported in every case.'}`,
            buttons: ['Replace Firewall', 'Add Missing Rules', ...(firewallOnly ? [] : ['App Settings Only']), 'Cancel'],
            defaultId: firewallOnly ? 0 : 1,
            cancelId: firewallOnly ? 2 : 3
        });
        if (response === (firewallOnly ? 2 : 3)) return { success: false, canceled: true };
        fwMode = ['replace', 'merge', 'none'][response];
    } else {
        const { response } = await messageBox({
            type: 'question', title: 'Import Configuration',
            message: 'Import this configuration?',
            detail: 'Your current app settings, theme and saved process limits will be replaced. The file has no firewall settings, so UFW is not changed.',
            buttons: ['Import', 'Cancel'], defaultId: 0, cancelId: 1
        });
        if (response === 1) return { success: false, canceled: true };
    }

    let fwResult = null;
    if (fwMode !== 'none') {
        if (!ufwInstalled()) {
            fwResult = { success: false, stderr: 'UFW is not installed, so the firewall settings were not imported.' };
        } else {
            const cmds = [];
            if (fwMode === 'replace') {
                cmds.push('ufw --force reset');
                const d = firewall.defaults;
                if (d.incoming) cmds.push(`ufw default ${d.incoming} incoming`);
                if (d.outgoing) cmds.push(`ufw default ${d.outgoing} outgoing`);
                if (d.routed) cmds.push(`ufw default ${d.routed} routed || true`);
            }
            cmds.push(...firewall.rules);
            if (fwMode === 'replace' && firewall.active) cmds.push('ufw --force enable');
            fwResult = cmds.length ? await runUfwCommands(cmds) : { success: true };
        }
    }

    try {
        // The file may come from an older version: this version's release notes were already shown.
        if (!firewallOnly) writeSettings({ ...settings, lastSeenVersion: APP_VERSION });
    } catch (err) {
        dialog.showErrorBox('Import failed', err.message);
        return { success: false };
    }
    send('config-imported');

    if (fwResult && !fwResult.success) {
        await messageBox({ type: 'warning', title: 'Import Finished With Errors', message: firewallOnly ? 'The firewall could not be fully restored.' : 'App settings were imported, but the firewall could not be fully restored.', detail: fwResult.stderr });
    } else {
        await messageBox({ type: 'info', title: 'Import Complete', message: 'Configuration imported.', detail: firewallOnly ? 'Your firewall was restored.' : fwMode === 'none' ? 'App settings were restored.' : 'App settings and firewall were restored.' });
    }
    return { success: true };
}

ipcMain.handle('export-config', () => exportConfig());
ipcMain.handle('export-firewall', (_e, fromLoaded) => exportFirewall(fromLoaded === true));
ipcMain.handle('import-config', () => importConfig());

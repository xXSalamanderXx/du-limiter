'use strict';
/* global THEMES, applyTheme */  // provided by themes.js

const FONT_SIZES = { 'tiny': '12px', 'small': '14px', 'medium': '16px', 'large': '18px', 'massive': '22px' };
const GRAPH_POINTS = 50;

let currentSettings = { theme: 'dark', fontSize: 'medium', hideGraphs: false, refreshInterval: '1', autoSave: true, sortColumn: 'name', sortDirection: 'asc', closeBehavior: 'ask' };
let processesData = [];
let speedHistory = [];
let sortConfig = { column: 'name', direction: 'asc' };
let liveSpeedTimer = null;
let searchQuery = '';
let toastTimeout = null;
let lastNetworkStats = { rx: 0, tx: 0, timestamp: 0 };
let pendingUfwCommands = [];
let ufwRulesCount = 0;
let currentUfwRuleIds = [];

const $ = (id) => document.getElementById(id);

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const isPidKey = (key) => /^\d+$/.test(key);
const saveSettings = () => window.api.saveSettings(currentSettings);
const autoSave = () => { if (currentSettings.autoSave) saveSettings(); };

/** Settings of a running process. PIDs get reused after a reboot, so a stored entry only
 *  applies when the process name still matches (entries from older versions have no name). */
function procSetting(proc) {
    const s = currentSettings[proc.pid];
    if (!s || (s.name && s.name !== proc.name)) return null;
    return s;
}

/** Numeric settings keys with an active limit or block. */
function activePidKeys() {
    return Object.keys(currentSettings).filter(k => isPidKey(k) && (currentSettings[k].enabled || currentSettings[k].blocked));
}

// ------------- STARTUP -------------
document.addEventListener('DOMContentLoaded', async () => {
    try {
        const saved = await window.api.loadSettings();
        if (saved && typeof saved === 'object') currentSettings = { ...currentSettings, ...saved };
        if (!THEMES[currentSettings.theme]) currentSettings.theme = 'dark';
        // The config file is the source of truth; localStorage only paints the first frame.
        localStorage.setItem('du-limiter-theme', currentSettings.theme);
        applyTheme(currentSettings.theme);
        document.documentElement.style.fontSize = FONT_SIZES[currentSettings.fontSize] || '16px';

        setupSettingsModal(); setupSupportModal(); setupTabs(); setupLinks(); setupConfirmModal();
        setupProcessTable(); setupFirewallModule(); setupGraph(); setupDependencyScreen();
        window.api.onConfigImported(() => location.reload());
        window.api.onCloseBehaviorChanged((value) => {
            currentSettings.closeBehavior = value;
            $('closeBehaviorSelect').value = value;
        });
        window.api.getAppInfo().then(info => {
            document.querySelectorAll('.app-version').forEach(el => { el.textContent = info.version; });
        });

        sortConfig.column = currentSettings.sortColumn || 'name';
        sortConfig.direction = currentSettings.sortDirection || 'asc';

        $('toggleGlobalGraph').checked = !currentSettings.hideGraphs;
        $('toggleAutoSave').checked = currentSettings.autoSave;
        $('globalGraphContainer').style.display = currentSettings.hideGraphs ? 'none' : 'flex';
        $('saveGlobalBtn').style.display = currentSettings.autoSave ? 'none' : 'flex';
        $('refreshIntervalSelect').value = currentSettings.refreshInterval;
        $('themeSelect').value = currentSettings.theme;
        $('fontSizeSelect').value = currentSettings.fontSize;
        $('closeBehaviorSelect').value = ['ask', 'tray', 'quit'].includes(currentSettings.closeBehavior) ? currentSettings.closeBehavior : 'ask';

        document.querySelectorAll('th[data-sort]').forEach(th => {
            th.classList.remove('sort-asc', 'sort-desc');
            if (th.dataset.sort === sortConfig.column) th.classList.add(sortConfig.direction === 'asc' ? 'sort-asc' : 'sort-desc');
            th.addEventListener('click', () => handleSort(th.dataset.sort));
        });

        $('searchInput').addEventListener('input', (e) => { searchQuery = e.target.value.toLowerCase(); renderTable(); });
        $('refreshBtn').addEventListener('click', loadProcesses);
        $('saveGlobalBtn').addEventListener('click', saveGlobal);
        $('resetAllBtn').addEventListener('click', resetAll);
        $('reapplyBtn').addEventListener('click', reapplyAll);
        $('interfaceSelect').addEventListener('change', (e) => {
            currentSettings.lastInterface = e.target.value;
            autoSave();
            $('globalAdapterName').innerText = `(${e.target.value})`;
            lastNetworkStats = { rx: 0, tx: 0, timestamp: 0 };
            speedHistory = [];
            drawGraph();
        });

        await withLoading('Initializing System...', async () => {
            await Promise.all([loadInterfaces(), loadProcesses()]);
        });
        setupLiveSpeedInterval();
        checkDependencies();
    } catch (err) {
        console.error('Startup failed:', err);
        showToast('Startup error', String(err && err.message || err), true);
    }
});

// ------------- FULL SCREEN LOADER -------------
let loadingDepth = 0;
let loadingTimer = null;

function showLoading(text = 'Loading...') {
    loadingDepth++;
    const overlay = $('loadingOverlay');
    $('loadingText').innerText = text;
    clearTimeout(loadingTimer);
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
    loadingTimer = setTimeout(() => overlay.classList.remove('opacity-0'), 10);
}

function hideLoading() {
    loadingDepth = Math.max(0, loadingDepth - 1);
    if (loadingDepth > 0) return;
    const overlay = $('loadingOverlay');
    clearTimeout(loadingTimer);
    overlay.classList.add('opacity-0');
    loadingTimer = setTimeout(() => { overlay.classList.remove('flex'); overlay.classList.add('hidden'); }, 300);
}

async function withLoading(text, fn) {
    showLoading(text);
    try { return await fn(); } finally { hideLoading(); }
}

// ------------- LINKS -------------
function setupLinks() {
    document.addEventListener('click', (e) => {
        const link = e.target.closest('[data-link]');
        if (link) { e.preventDefault(); window.api.openLink(link.dataset.link); }
    });
}

// ------------- TAB NAVIGATION -------------
function setupTabs() {
    const btnLimits = $('tabLimitsBtn');
    const btnFirewall = $('tabFirewallBtn');
    const viewLimits = $('viewLimits');
    const viewFirewall = $('viewFirewall');

    const setActive = (btnActive, btnInactive, viewActive, viewInactive) => {
        viewActive.classList.remove('hidden'); viewInactive.classList.add('hidden');
        btnActive.classList.replace('text-thememuted', 'text-themeprimary');
        btnActive.classList.replace('border-transparent', 'border-themeprimary');
        btnInactive.classList.replace('text-themeprimary', 'text-thememuted');
        btnInactive.classList.replace('border-themeprimary', 'border-transparent');
    };

    const setUfwMissing = (missing) => {
        $('ufwMissingOverlay').classList.toggle('hidden', !missing);
        $('ufwMissingOverlay').classList.toggle('flex', missing);
    };

    btnLimits.addEventListener('click', () => setActive(btnLimits, btnFirewall, viewLimits, viewFirewall));

    btnFirewall.addEventListener('click', async () => {
        if (!viewFirewall.classList.contains('hidden')) return;
        setActive(btnFirewall, btnLimits, viewFirewall, viewLimits);
        await withLoading('Authenticating & Fetching Firewall State...', async () => {
            const hasUfw = await window.api.checkUfw();
            setUfwMissing(!hasUfw);
            if (!hasUfw) { $('ufwGlobalBox').style.borderColor = 'var(--c-amber)'; return; }
            await loadUfwRules();
        });
    });

    $('recheckUfwBtn').addEventListener('click', () => withLoading('Checking System...', async () => {
        const hasUfw = await window.api.checkUfw();
        if (hasUfw) { setUfwMissing(false); await loadUfwRules(); }
        else showToast('Still Missing', 'UFW is not installed yet.', true);
    }));
}

// ------------- FIREWALL MODULE -------------
async function queueOrExecuteUfw(commands, successMsg) {
    if (currentSettings.autoSave) {
        showToast('Modifying Firewall...', 'Authentication required.');
        const res = await window.api.runUfw(commands);
        if (res.success) { showToast('Success', successMsg); await loadUfwRules(); return true; }
        showToast('Firewall Error', res.stderr, true);
        return false;
    }
    pendingUfwCommands.push(...commands);
    showToast('Rule Queued', "Click 'Save Config' to commit firewall changes.");
    $('saveGlobalBtn').classList.add('animate-pulse');
    return true;
}

async function saveGlobal() {
    await saveSettings();
    if (pendingUfwCommands.length === 0) { showToast('Success', 'Configuration Saved!'); return; }

    // Numbered deletes run first and highest number first, so earlier deletes do not
    // renumber the rules that later deletes refer to.
    const numbered = /^ufw --force delete (\d+)$/;
    const deletes = [...new Set(pendingUfwCommands.filter(c => numbered.test(c)).map(c => parseInt(c.match(numbered)[1], 10)))].sort((a, b) => b - a);
    const others = pendingUfwCommands.filter(c => !numbered.test(c));
    const commands = [...deletes.map(id => `ufw --force delete ${id}`), ...others];

    showToast('Applying Firewall...', 'Committing staged firewall rules.');
    const res = await window.api.runUfw(commands);
    if (res.success) {
        pendingUfwCommands = [];
        $('saveGlobalBtn').classList.remove('animate-pulse');
        showToast('Success', 'Firewall Configuration Saved!');
        loadUfwRules();
    } else {
        showToast('Firewall Error', res.stderr, true);
    }
}

const checkIcon = `<svg class="w-8 h-8 inline-block ml-1.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path></svg>`;
const crossIcon = `<svg class="w-8 h-8 inline-block ml-1.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"></path></svg>`;

function updateDefaultIcon(id, val) {
    const el = $(id);
    if (!el) return;
    el.innerHTML = val === 'allow' ? checkIcon : crossIcon;
    el.className = val === 'allow' ? 'text-[var(--c-green)] ml-1 flex items-center justify-center' : 'text-[var(--c-red)] ml-1 flex items-center justify-center';
}

function setUfwStatusUi(active) {
    $('ufwGlobalToggle').checked = active;
    $('ufwStatusText').innerText = active ? 'ACTIVE' : 'INACTIVE';
    $('ufwStatusText').className = active ? 'font-extrabold text-sm text-[var(--c-green)]' : 'font-extrabold text-sm text-gray-500';
    $('ufwGlobalBox').style.borderColor = active ? 'var(--c-green)' : 'var(--c-amber)';
}

async function loadUfwRules() {
    const res = await window.api.ufwStatus();
    if (!res.success && !res.stdout.includes('Status: inactive')) {
        showToast('Error reading UFW state', res.stderr, true);
        return;
    }

    const stdout = res.stdout;
    const tbody = $('ufwRulesList');
    const [numbered = '', verbose = ''] = stdout.split('---SPLIT---');

    const isInactive = stdout.includes('Status: inactive');
    setUfwStatusUi(!isInactive);

    const defaultMatch = verbose.match(/Default:\s+(allow|deny|reject)\s+\(incoming\),\s+(allow|deny|reject)\s+\(outgoing\)/);
    if (defaultMatch) {
        $('ufwDefaultIn').value = defaultMatch[1];
        $('ufwDefaultOut').value = defaultMatch[2];
        updateDefaultIcon('iconDefaultIn', defaultMatch[1]);
        updateDefaultIcon('iconDefaultOut', defaultMatch[2]);
    }

    if (isInactive) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-10 text-thememuted font-bold italic">Firewall is Inactive. Enable it to view rules.</td></tr>';
        currentUfwRuleIds = [];
        ufwRulesCount = 0;
        updateDashboardStats();
        return;
    }

    const RULE_RE = /\[\s*(\d+)\]\s+(.*?)\s{2,}(ALLOW IN|DENY IN|REJECT IN|LIMIT IN|ALLOW OUT|DENY OUT|REJECT OUT|LIMIT OUT|ALLOW FWD|DENY FWD|REJECT FWD|LIMIT FWD|ALLOW|DENY|REJECT|LIMIT)\s{2,}(.*)/;
    const LAN_RE = /(^|[\s(])(10\.0\.0\.0\/8|172\.16\.0\.0\/12|192\.168\.0\.0\/16)\b/;
    const SMB_RE = /\b137,138,139,445\b/;
    const SSH_RE = /(^|\s)22\/tcp\b/;
    const flags = { ssh: {}, smb: {}, lan: {} };
    const rows = [];
    currentUfwRuleIds = [];
    let parsingRules = false;

    for (const line of numbered.split('\n')) {
        if (line.includes('----')) { parsingRules = true; continue; }
        if (!parsingRules) continue;
        const match = line.match(RULE_RE);
        if (!match) continue;

        const [, id, to, action, from] = match.map(s => s.trim());
        currentUfwRuleIds.push(parseInt(id, 10));
        const kind = action.startsWith('ALLOW') ? 'allow' : (action.startsWith('DENY') || action.startsWith('REJECT')) ? 'deny' : null;
        if (kind) {
            const target = `${to} ${from}`;
            if (SSH_RE.test(target)) flags.ssh[kind] = true;
            if (SMB_RE.test(target)) flags.smb[kind] = true;
            if (LAN_RE.test(target)) flags.lan[kind] = true;
        }

        let actionColor = 'text-gray-500';
        if (action.includes('ALLOW')) actionColor = 'text-[var(--c-green)]';
        if (action.includes('DENY')) actionColor = 'text-[var(--c-red)]';
        if (action.includes('REJECT')) actionColor = 'text-[var(--c-amber)]';

        rows.push(`<tr class="border-b border-themeborder hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                <td class="px-6 py-4 font-mono font-bold text-thememuted">[${id}]</td>
                <td class="px-6 py-4 font-bold text-themetext">${escapeHtml(to)}</td>
                <td class="px-6 py-4 font-extrabold ${actionColor}">${escapeHtml(action)}</td>
                <td class="px-6 py-4 font-medium text-thememuted">${escapeHtml(from)}</td>
                <td class="px-6 py-4 text-right">
                    <button data-delete-rule="${id}" class="bg-themebg hover:bg-[var(--c-red)] text-[var(--c-red)] hover:text-[var(--c-red-text)] border border-[color-mix(in_srgb,var(--c-red)_50%,transparent)] hover:border-transparent font-bold py-1.5 px-3 rounded-lg transition text-xs">Delete</button>
                </td>
            </tr>`);
    }

    tbody.innerHTML = rows.length ? rows.join('') : '<tr><td colspan="5" class="text-center py-10 text-thememuted font-bold italic">No rules configured.</td></tr>';

    const setBtn = (id, state, isAllow, defaultText) => {
        const btn = $(id);
        if (!btn) return;
        btn.disabled = !!state;
        btn.classList.toggle('cursor-not-allowed', !!state);
        btn.classList.toggle('opacity-50', !!state);
        btn.classList.toggle('ring-2', !!state);
        btn.classList.remove('ring-[var(--c-green)]', 'ring-[var(--c-red)]');
        if (state) {
            btn.classList.add(isAllow ? 'ring-[var(--c-green)]' : 'ring-[var(--c-red)]');
            btn.innerHTML = (isAllow ? checkIcon : crossIcon) + (isAllow ? ' Allowed' : ' Blocked');
        } else {
            btn.innerHTML = defaultText;
        }
    };

    setBtn('btnSshAllow', flags.ssh.allow, true, 'Allow');
    setBtn('btnSshDeny', flags.ssh.deny, false, 'Block');
    setBtn('btnSmbAllow', flags.smb.allow, true, 'Allow (LAN)');
    setBtn('btnSmbDeny', flags.smb.deny, false, 'Block');
    setBtn('btnLanAllow', flags.lan.allow, true, 'Allow All');
    setBtn('btnLanDeny', flags.lan.deny, false, 'Block All');

    ufwRulesCount = currentUfwRuleIds.length;
    updateDashboardStats();
}

function deleteUfwRule(id) {
    showConfirm('Delete Rule?', `Are you sure you want to delete firewall rule [${id}]?`, 'bg-themecard border-[3px] border-[var(--c-red)] text-[var(--c-red)] hover:bg-[var(--c-red)] hover:text-[var(--c-red-text)]', 'Yes, Delete', () => {
        queueOrExecuteUfw([`ufw --force delete ${id}`], `Rule [${id}] deleted.`);
    });
}

function quickRule(type, action) {
    const cmds = [];
    const subnets = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'];
    if (type === 'lan') {
        subnets.forEach(sub => {
            if (action === 'allow') {
                cmds.push(`ufw delete deny from ${sub} || true`, `ufw delete deny to ${sub} || true`,
                    `ufw delete reject from ${sub} || true`, `ufw delete reject to ${sub} || true`,
                    `ufw allow from ${sub}`, `ufw allow to ${sub}`);
            } else {
                cmds.push(`ufw delete allow from ${sub} || true`, `ufw delete allow to ${sub} || true`,
                    `ufw deny from ${sub}`, `ufw deny to ${sub}`);
            }
        });
    } else if (type === 'smb') {
        const protos = ['tcp', 'udp'];
        if (action === 'allow') {
            cmds.push('ufw delete deny 137,138,139,445/tcp || true', 'ufw delete deny 137,138,139,445/udp || true');
            subnets.forEach(sub => protos.forEach(pro => {
                cmds.push(`ufw delete deny from ${sub} to any port 137,138,139,445 proto ${pro} || true`);
                cmds.push(`ufw allow from ${sub} to any port 137,138,139,445 proto ${pro}`);
            }));
        } else {
            subnets.forEach(sub => protos.forEach(pro => {
                cmds.push(`ufw delete allow from ${sub} to any port 137,138,139,445 proto ${pro} || true`);
            }));
            cmds.push('ufw delete allow 137,138,139,445/tcp || true', 'ufw delete allow 137,138,139,445/udp || true',
                'ufw deny 137,138,139,445/tcp', 'ufw deny 137,138,139,445/udp');
        }
    } else if (type === 'ssh') {
        if (action === 'allow') cmds.push('ufw delete deny 22/tcp || true', 'ufw delete reject 22/tcp || true', 'ufw allow 22/tcp');
        else cmds.push('ufw delete allow 22/tcp || true', 'ufw deny 22/tcp');
    }
    if (cmds.length) queueOrExecuteUfw(cmds, `${action.toUpperCase()} rule safely applied for ${type.toUpperCase()}`);
}

const IPV4_CIDR_RE = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}(\/([12]?\d|3[0-2]))?$/;
const IPV6_CIDR_RE = /^[0-9A-Fa-f:]*:[0-9A-Fa-f:.]*(\/(\d|[1-9]\d|1[01]\d|12[0-8]))?$/;
const PORT_RE = /^\d{1,5}(:\d{1,5})?(,\d{1,5}(:\d{1,5})?)*$/;

function setupFirewallModule() {
    $('ufwRefreshRulesBtn').addEventListener('click', () => withLoading('Authenticating & Fetching Firewall State...', loadUfwRules));

    $('ufwRulesList').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-delete-rule]');
        if (btn) deleteUfwRule(btn.dataset.deleteRule);
    });
    document.querySelectorAll('[data-quick-type]').forEach(btn => {
        btn.addEventListener('click', () => quickRule(btn.dataset.quickType, btn.dataset.quickAction));
    });

    $('ufwGlobalToggle').addEventListener('click', (e) => {
        e.preventDefault();
        const intendedState = !$('ufwGlobalToggle').checked;
        const act = intendedState ? 'enable' : 'disable';
        const style = intendedState
            ? 'bg-themecard border-[3px] border-[var(--c-green)] text-[var(--c-green)]'
            : 'bg-themecard border-[3px] border-[var(--c-amber)] text-[var(--c-amber)]';
        showConfirm(`Firewall ${intendedState ? 'Enable' : 'Disable'}`, `Are you sure you want to ${act} the global firewall?`, style, 'Yes', async () => {
            // `--force` skips ufw's interactive "may disrupt SSH" question.
            const ok = await queueOrExecuteUfw([intendedState ? 'ufw --force enable' : 'ufw disable'], `Firewall ${act.toUpperCase()}`);
            if (ok && !currentSettings.autoSave) setUfwStatusUi(intendedState);
        });
    });

    $('ufwApplyDefaultsBtn').addEventListener('click', () => {
        const inc = $('ufwDefaultIn').value;
        const out = $('ufwDefaultOut').value;
        queueOrExecuteUfw([`ufw default ${inc} incoming`, `ufw default ${out} outgoing`], `Default policies updated: IN=${inc.toUpperCase()}, OUT=${out.toUpperCase()}`);
    });

    $('ufwDeleteAllBtn').addEventListener('click', () => {
        if (currentUfwRuleIds.length === 0) return showToast('Info', 'No rules to delete.');
        showConfirm('Delete All Rules?', 'This will delete all custom firewall rules while keeping the firewall active.', 'bg-themecard border-[3px] border-[var(--c-red)] text-[var(--c-red)] hover:bg-[var(--c-red)] hover:text-[var(--c-red-text)]', 'Delete All', () => {
            const cmds = [...currentUfwRuleIds].sort((a, b) => b - a).map(id => `ufw --force delete ${id}`);
            queueOrExecuteUfw(cmds, 'All rules securely deleted.');
        });
    });

    $('ufwResetBtn').addEventListener('click', () => {
        showConfirm('Factory Reset Firewall?', 'This will completely reset UFW, wipe all rules, set strict defaults (Deny In / Allow Out), and re-enable it.', 'bg-themecard border-[3px] border-[var(--c-red)] text-[var(--c-red)] hover:bg-[var(--c-red)] hover:text-[var(--c-red-text)]', 'Factory Reset', () => {
            queueOrExecuteUfw(['ufw --force reset', 'ufw default deny incoming', 'ufw default allow outgoing', 'ufw --force enable'], 'Firewall factory reset to secure defaults.');
        });
    });

    $('ufwAdvActionBtn').addEventListener('click', () => {
        const action = $('advAction').value;
        const dir = $('advDir').value;
        const iface = $('advIface').value;
        const proto = $('advProto').value;
        const ip = $('advIp').value.trim();
        const port = $('advPort').value.trim();

        if (ip && !IPV4_CIDR_RE.test(ip) && !IPV6_CIDR_RE.test(ip)) return showToast('Invalid IP', 'Enter an IPv4/IPv6 address or subnet, e.g. 192.168.1.0/24', true);
        if (port && !PORT_RE.test(port)) return showToast('Invalid Port', 'Use a port (443), list (80,443) or range (6000:6007).', true);
        if (port && /[:,]/.test(port) && proto === 'any') return showToast('Protocol Required', 'Port lists and ranges need TCP or UDP selected.', true);

        let cmd = `ufw ${action} ${dir}`;
        if (iface !== 'any') cmd += ` on ${iface}`;
        if (ip) cmd += ` from ${ip}`;
        if (port || proto !== 'any') cmd += ' to any';
        if (port) cmd += ` port ${port}`;
        if (proto !== 'any') cmd += ` proto ${proto}`;

        queueOrExecuteUfw([cmd], `Applied custom rule: ${cmd}`);
    });
}

// ------------- MODALS -------------
function setupSupportModal() {
    const m = $('supportModal'); const b = $('supportBox');
    const open = () => { m.classList.remove('hidden'); m.classList.add('flex'); setTimeout(() => { m.classList.remove('opacity-0'); b.classList.remove('scale-95'); }, 10); };
    const close = () => { m.classList.add('opacity-0'); b.classList.add('scale-95'); setTimeout(() => { m.classList.add('hidden'); m.classList.remove('flex'); }, 300); };
    window.api.onOpenSupportModal(open);
    $('supportBtn').addEventListener('click', open);
    $('closeSupportBtn').addEventListener('click', close);
    m.addEventListener('click', (e) => { if (e.target === m) close(); });
    $('bmcImage').addEventListener('click', () => window.api.openLink('support'));
}

// One confirm dialog at a time: opening a new one replaces the previous callbacks
// instead of stacking listeners (which used to run several actions on one click).
let confirmState = null;

function setupConfirmModal() {
    const modal = $('confirmModal');
    const close = (confirmed) => {
        if (!confirmState) return;
        const { onConfirm, onCancel } = confirmState;
        confirmState = null;
        modal.classList.add('opacity-0'); $('confirmBox').classList.add('scale-95');
        setTimeout(() => { if (!confirmState) { modal.classList.add('hidden'); modal.classList.remove('flex'); } }, 200);
        if (confirmed) onConfirm(); else if (onCancel) onCancel();
    };
    $('confirmProceedBtn').addEventListener('click', () => close(true));
    $('confirmCancelBtn').addEventListener('click', () => close(false));
    modal.addEventListener('click', (e) => { if (e.target === modal) close(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && confirmState) close(false); });
}

function showConfirm(title, message, btnStyle, btnText, onConfirm, onCancel) {
    if (confirmState && confirmState.onCancel) confirmState.onCancel();
    confirmState = { onConfirm, onCancel };
    const modal = $('confirmModal');
    $('confirmTitle').innerText = title;
    $('confirmMessage').innerText = message;
    const btn = $('confirmProceedBtn');
    if (!btnStyle.includes('border:')) {
        btn.className = `px-6 py-3 rounded-xl font-bold text-base shadow-md hover:opacity-90 transition ${btnStyle}`;
        btn.removeAttribute('style');
    } else {
        btn.className = 'px-6 py-3 rounded-xl font-bold text-base shadow-md hover:opacity-90 transition';
        btn.setAttribute('style', btnStyle);
    }
    btn.innerText = btnText;
    modal.classList.remove('hidden'); modal.classList.add('flex');
    setTimeout(() => { modal.classList.remove('opacity-0'); $('confirmBox').classList.remove('scale-95'); btn.focus(); }, 10);
}

function showToast(title, details = null, isError = false) {
    clearTimeout(toastTimeout);
    const toast = $('toast'); const sub = $('toastSubMsg'); const icon = $('toastIcon');
    $('toastMsg').innerText = title;
    if (details) { sub.innerText = details; sub.classList.remove('hidden'); } else { sub.classList.add('hidden'); }
    toast.classList.remove('translate-y-16', 'opacity-0'); toast.classList.add('translate-y-0', 'opacity-100');
    toast.style.borderColor = isError ? 'var(--c-red)' : 'var(--c-green)';
    icon.style.color = isError ? 'var(--c-red)' : 'var(--c-green)';
    icon.innerHTML = isError
        ? '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>'
        : '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path>';
    toastTimeout = setTimeout(() => { toast.classList.replace('translate-y-0', 'translate-y-16'); toast.classList.replace('opacity-100', 'opacity-0'); }, isError ? 7000 : 4000);
}

function updateDashboardStats() {
    let blocked = 0; let limited = 0;
    for (const proc of processesData) {
        const s = procSetting(proc);
        if (!s) continue;
        if (s.blocked) blocked++; else if (s.enabled) limited++;
    }
    $('statBlocked').innerText = blocked;
    $('statLimited').innerText = limited;
    $('statRules').innerText = ufwRulesCount;
}

// ------------- LIVE TRAFFIC GRAPH -------------
function setupLiveSpeedInterval() {
    clearInterval(liveSpeedTimer);
    const secs = Math.max(1, parseInt(currentSettings.refreshInterval, 10) || 1);
    liveSpeedTimer = setInterval(updateRealGlobalSpeeds, secs * 1000);
}

function formatSpeed(kbps) { return kbps >= 1024 ? (kbps / 1024).toFixed(2) + ' MB/s' : Math.max(0, kbps).toFixed(1) + ' KB/s'; }

let speedUpdateRunning = false;
async function updateRealGlobalSpeeds() {
    if (speedUpdateRunning) return;
    const adp = $('interfaceSelect').value;
    if (!adp) return;
    speedUpdateRunning = true;
    try {
        const stats = await window.api.getNetworkStats(adp);
        if (!stats) return;
        const now = Date.now();
        if (lastNetworkStats.timestamp !== 0) {
            const timeDiff = (now - lastNetworkStats.timestamp) / 1000;
            if (timeDiff > 0) {
                const rxKbps = Math.max(0, ((stats.rx - lastNetworkStats.rx) / timeDiff) / 1024);
                const txKbps = Math.max(0, ((stats.tx - lastNetworkStats.tx) / timeDiff) / 1024);
                $('globalDlText').innerText = `↓ ${formatSpeed(rxKbps)}`;
                $('globalUlText').innerText = `↑ ${formatSpeed(txKbps)}`;
                speedHistory.push({ dl: rxKbps, ul: txKbps });
                if (speedHistory.length > GRAPH_POINTS) speedHistory.shift();
                drawGraph();
            }
        }
        lastNetworkStats = { rx: stats.rx, tx: stats.tx, timestamp: now };
    } finally {
        speedUpdateRunning = false;
    }
}

// The graph is redrawn only when new data arrives or the canvas is resized
// (it used to redraw at 60 fps forever, burning CPU while idle).
function setupGraph() {
    const cvs = $('globalGraph');
    new ResizeObserver(() => drawGraph()).observe(cvs.parentNode);
}

function drawGraph() {
    if (currentSettings.hideGraphs) return;
    const cvs = $('globalGraph');
    const rect = cvs.parentNode.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(rect.width * dpr); const h = Math.round(rect.height * dpr);
    if (cvs.width !== w || cvs.height !== h) { cvs.width = w; cvs.height = h; }
    const ctx = cvs.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    const d = speedHistory;
    if (d.length < 2) return;

    let max = 10; d.forEach(x => { max = Math.max(max, x.dl, x.ul); });
    const step = w / (GRAPH_POINTS - 1);
    const style = getComputedStyle(document.documentElement);
    const draw = (key, col) => {
        ctx.beginPath(); ctx.moveTo(0, h - (d[0][key] / max) * h);
        for (let i = 1; i < d.length; i++) ctx.lineTo(i * step, h - (d[i][key] / max) * h);
        ctx.strokeStyle = col; ctx.lineWidth = 2 * dpr; ctx.lineJoin = 'round'; ctx.stroke();
        ctx.lineTo((d.length - 1) * step, h); ctx.lineTo(0, h);
        const grad = ctx.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, col + '4d'); grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad; ctx.fill();
    };
    draw('ul', style.getPropertyValue('--c-blue').trim() || '#3b82f6');
    draw('dl', style.getPropertyValue('--c-green').trim() || '#10b981');
}

// ------------- PROCESS TABLE -------------
function handleSort(col) {
    if (sortConfig.column === col) sortConfig.direction = sortConfig.direction === 'asc' ? 'desc' : 'asc';
    else { sortConfig.column = col; sortConfig.direction = 'asc'; }
    currentSettings.sortColumn = sortConfig.column; currentSettings.sortDirection = sortConfig.direction;
    autoSave();
    document.querySelectorAll('th[data-sort]').forEach(th => {
        th.classList.remove('sort-asc', 'sort-desc');
        if (th.dataset.sort === col) th.classList.add(sortConfig.direction === 'asc' ? 'sort-asc' : 'sort-desc');
    });
    renderTable();
}

const UNIT_OPTIONS = (selected) => ['KB/s', 'MB/s'].map(u => `<option value="${u}" class="bg-themecard text-themetext" ${selected === u ? 'selected' : ''}>${u}</option>`).join('');
const CHEVRON = '<div class="pointer-events-none absolute right-1.5 text-thememuted"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"></path></svg></div>';
const ICON_FILE = '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>';
const ICON_UNBLOCK = '<svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path></svg> Unblock';
const ICON_BLOCK = '<svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"></path></svg> Block';

function sortedProcesses() {
    let list = processesData;
    if (searchQuery.trim() !== '') list = list.filter(p => p.name.toLowerCase().includes(searchQuery) || p.pid.includes(searchQuery));
    const flag = (p, key) => { const s = procSetting(p); return s && s[key] === true ? 0 : 1; };
    const dir = sortConfig.direction === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
        let va, vb;
        if (sortConfig.column === 'enabled' || sortConfig.column === 'blocked') { va = flag(a, sortConfig.column); vb = flag(b, sortConfig.column); }
        else if (sortConfig.column === 'pid') { va = parseInt(a.pid, 10); vb = parseInt(b.pid, 10); }
        else { va = String(a[sortConfig.column] || '').toLowerCase(); vb = String(b[sortConfig.column] || '').toLowerCase(); }
        if (va === vb) return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
        return va < vb ? -dir : dir;
    });
}

function rowHtml(proc) {
    const s = procSetting(proc) || { dl: '', ul: '', dlUnit: 'KB/s', ulUnit: 'KB/s', enabled: false, blocked: false };
    const pid = escapeHtml(proc.pid);
    let trStyle = '--local-toggle: var(--toggle-off); --local-toggle-checked: var(--c-amber); border-left: 4px solid transparent; transition: background-color 0.2s;';
    let iconStyle = 'color: var(--text-muted); background-color: color-mix(in srgb, var(--text-muted) 10%, transparent);';
    let toggleTextStyle = 'color: var(--text-muted);';
    let inputOpacity = '';
    let toggleText = s.enabled ? 'ACTIVE' : 'OFF';

    if (s.blocked) {
        trStyle = '--local-toggle: color-mix(in srgb, var(--c-red) 40%, transparent); --local-toggle-checked: var(--c-red); background-color: color-mix(in srgb, var(--c-red) 10%, transparent); border-bottom: 1px solid color-mix(in srgb, var(--c-red) 30%, transparent); border-left: 4px solid var(--c-red); transition: background-color 0.2s;';
        iconStyle = 'color: var(--c-red); background-color: color-mix(in srgb, var(--c-red) 20%, transparent);';
        inputOpacity = 'opacity: 0.5;';
        toggleTextStyle = 'color: var(--c-red); font-weight: 800;';
        toggleText = 'BLOCKED';
    } else if (s.enabled) {
        trStyle = '--local-toggle: var(--toggle-off); --local-toggle-checked: var(--c-active); background-color: color-mix(in srgb, var(--c-active) 10%, transparent); border-bottom: 1px solid color-mix(in srgb, var(--c-active) 30%, transparent); border-left: 4px solid var(--c-active); transition: background-color 0.2s;';
        iconStyle = 'color: var(--c-active); background-color: color-mix(in srgb, var(--c-active) 20%, transparent);';
        toggleTextStyle = 'color: var(--c-active);';
    }
    const dis = s.blocked ? 'disabled' : '';
    // Full class names must appear literally so the Tailwind build can find them.
    const RING = { dl: 'focus-within:ring-[var(--c-green)]', ul: 'focus-within:ring-[var(--c-blue)]' };
    const limitBox = (dir, label, color, value, unit) => `
                        <div style="${inputOpacity}" class="flex items-center bg-black/5 border border-themeborder rounded-lg overflow-hidden focus-within:ring-2 ${RING[dir]} transition-all h-10">
                            <div class="flex items-center justify-center bg-black/5 px-2.5 border-r border-themeborder h-full"><span style="color: var(${color})" class="font-extrabold text-xs">${label}</span></div>
                            <input type="number" min="0" step="any" data-field="${dir}" value="${escapeHtml(value)}" placeholder="∞" class="w-16 bg-transparent text-themetext px-2 text-lg font-bold text-center outline-none h-full" ${dis}>
                            <div class="flex items-center justify-center bg-black/5 border-l border-themeborder h-full relative">
                                <select data-field="${dir}Unit" class="appearance-none bg-transparent pl-2 pr-6 outline-none text-xs font-bold cursor-pointer text-themetext w-full h-full z-10" ${dis}>${UNIT_OPTIONS(unit)}</select>
                                ${CHEVRON}
                            </div>
                        </div>`;

    return `<tr data-pid="${pid}" class="hover:bg-black/5 dark:hover:bg-white/5 transition-colors" style="${trStyle}">
            <td class="px-5 py-4"><div class="flex items-center space-x-3"><div style="${iconStyle}" class="p-2 rounded-lg shadow-sm">${ICON_FILE}</div><span class="text-base font-bold text-themetext">${escapeHtml(proc.name)}</span></div></td>
            <td class="px-5 py-4 text-thememuted font-mono text-sm font-bold">${pid}</td>
            <td class="px-5 py-4">
                <div class="flex items-center space-x-3">${limitBox('dl', 'DL', '--c-green', s.dl, s.dlUnit)}${limitBox('ul', 'UL', '--c-blue', s.ul, s.ulUnit)}</div>
            </td>
            <td class="px-5 py-4 text-center">
                <div class="flex flex-col items-center space-y-1.5">
                    <label class="relative inline-flex items-center cursor-pointer">
                      <input type="checkbox" data-field="enabled" class="sr-only peer" ${s.enabled ? 'checked' : ''} ${dis}>
                      <div class="w-10 h-5 bg-[var(--local-toggle)] rounded-full peer peer-checked:after:translate-x-[1.25rem] peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-themeborder after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[var(--local-toggle-checked)] border border-transparent"></div>
                    </label>
                    <span class="text-[10px] font-extrabold uppercase tracking-wider" style="${toggleTextStyle}">${toggleText}</span>
                </div>
            </td>
            <td class="px-5 py-4 text-center">
                <button data-action="block" style="background-color: var(--bg-main); color: var(--text-settings); border: 3px solid ${s.blocked ? 'var(--c-green)' : 'var(--c-red)'};" class="font-extrabold py-2.5 px-4 rounded-lg shadow-md transition-transform transform hover:scale-105 active:scale-95 text-xs w-28 flex justify-center items-center">${s.blocked ? ICON_UNBLOCK : ICON_BLOCK}</button>
            </td>
        </tr>`;
}

function renderTable() {
    updateDashboardStats();
    const tbody = $('processList');
    const sorted = sortedProcesses();
    tbody.innerHTML = sorted.length
        ? sorted.map(rowHtml).join('')
        : '<tr><td colspan="5" class="px-5 py-8 text-center text-[var(--text-muted)] font-bold text-base">No processes found.</td></tr>';
}

/** Read a row's inputs into the settings entry for that process. */
function readRow(tr, proc) {
    const field = (f) => tr.querySelector(`[data-field="${f}"]`);
    const prev = procSetting(proc) || {};
    currentSettings[proc.pid] = {
        name: proc.name,
        dl: field('dl').value, ul: field('ul').value,
        dlUnit: field('dlUnit').value, ulUnit: field('ulUnit').value,
        enabled: field('enabled').checked, blocked: !!prev.blocked
    };
    return currentSettings[proc.pid];
}

// One set of delegated listeners for the whole table instead of 6 listeners per row
// that were rebuilt on every render.
function setupProcessTable() {
    const tbody = $('processList');
    const rowContext = (el) => {
        const tr = el.closest('tr[data-pid]');
        if (!tr) return null;
        const proc = processesData.find(p => p.pid === tr.dataset.pid);
        return proc ? { tr, proc } : null;
    };

    const onFieldInput = (e) => {
        const field = e.target.dataset.field;
        if (!field || field === 'enabled') return;
        const ctx = rowContext(e.target);
        if (ctx) readRow(ctx.tr, ctx.proc);
    };
    tbody.addEventListener('input', onFieldInput);

    tbody.addEventListener('change', (e) => {
        if (e.target.dataset.field !== 'enabled') { onFieldInput(e); return; }
        const ctx = rowContext(e.target);
        if (!ctx) return;
        const { tr, proc } = ctx;
        const toggle = e.target;
        const iface = $('interfaceSelect').value;

        if (toggle.checked) {
            if (!iface) { toggle.checked = false; showToast('Error', 'Select Network Adapter!', true); return; }
            const v = (f) => tr.querySelector(`[data-field="${f}"]`).value;
            showConfirm('Apply Limit?', `Limiting Process: ${proc.name}\nDL: ${v('dl') || '∞'} ${v('dlUnit')}\nUL: ${v('ul') || '∞'} ${v('ulUnit')}\nAdapter: ${iface}`, 'bg-[var(--c-active)] text-[var(--c-active-text)] border-none', 'Enable Limit',
                async () => {
                    const s = readRow(tr, proc);
                    showToast('Applying Limiter...');
                    try {
                        await window.api.applyLimit({ interface: iface, pid: proc.pid, downLimit: s.dl || 0, upLimit: s.ul || 0, dlUnit: s.dlUnit, ulUnit: s.ulUnit, action: 'enable' });
                        showToast('Success', `Limiter ON for ${proc.name}`);
                        autoSave();
                    } catch (err) {
                        s.enabled = false;
                        showToast('Failed', String(err), true);
                    }
                    renderTable();
                }, () => { toggle.checked = false; });
        } else {
            const removeLocal = () => { readRow(tr, proc); autoSave(); renderTable(); };
            if (!iface) { removeLocal(); return; }
            showConfirm('Remove Limit?', `Are you sure you want to remove the speed limit for ${proc.name}?`, 'bg-[var(--c-reset)] text-[var(--c-reset-text)] border-none', 'Yes, Remove',
                async () => {
                    showToast('Removing Limiter...');
                    try {
                        await window.api.applyLimit({ interface: iface, pid: proc.pid, action: 'disable' });
                        showToast('Removed', `Limiter OFF for ${proc.name}`);
                        removeLocal();
                    } catch (err) {
                        toggle.checked = true;
                        showToast('Failed', String(err), true);
                    }
                }, () => { toggle.checked = true; });
        }
    });

    tbody.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action="block"]');
        if (!btn) return;
        const ctx = rowContext(btn);
        if (!ctx) return;
        const { tr, proc } = ctx;
        const isBlk = !(procSetting(proc) || {}).blocked;
        showConfirm(`${isBlk ? 'Block' : 'Unblock'} Connection?`, `Are you sure you want to ${isBlk ? 'block' : 'unblock'} all internet access for ${proc.name}?`,
            isBlk ? 'bg-[var(--c-red)] text-[var(--c-red-text)] border-none' : 'bg-[var(--c-green)] text-[var(--c-green-text)] border-none', isBlk ? 'Yes, Block It' : 'Yes, Unblock',
            async () => {
                showToast(`${isBlk ? 'Blocking' : 'Unblocking'}...`);
                try {
                    await window.api.applyLimit({ interface: 'any', pid: proc.pid, action: isBlk ? 'block' : 'unblock' });
                    readRow(tr, proc).blocked = isBlk;
                    autoSave();
                    showToast('Success', `${proc.name} ${isBlk ? 'Blocked' : 'Unblocked'}`);
                    renderTable();
                } catch (err) {
                    showToast('Failed', String(err), true);
                }
            });
    });
}

async function reapplyAll() {
    const iface = $('interfaceSelect').value;
    if (!iface) return showToast('Error', 'Select Adapter!', true);
    const jobs = [];
    for (const proc of processesData) {
        const s = procSetting(proc);
        if (s && s.blocked) jobs.push({ interface: 'any', pid: proc.pid, action: 'block' });
        else if (s && s.enabled) jobs.push({ interface: iface, pid: proc.pid, downLimit: s.dl || 0, upLimit: s.ul || 0, dlUnit: s.dlUnit, ulUnit: s.ulUnit, action: 'enable' });
    }
    if (!jobs.length) return showToast('Nothing to Re-Apply', 'No running process has a limit or block configured.');
    showToast('Re-Applying...', `Enforcing ${jobs.length} rule(s).`);
    try {
        await window.api.applyLimits(jobs);
        showToast('Success', 'All limits re-applied.');
    } catch (err) {
        showToast('Some rules failed', String(err), true);
    }
}

/** Remove every limit and block this app created. Returns after the privileged call. */
async function resetAllRules() {
    const iface = $('interfaceSelect').value || 'any';
    const jobs = activePidKeys().map(pid => ({ interface: iface, pid, action: 'reset' }));
    if (jobs.length) await window.api.applyLimits(jobs);
}

function resetAll() {
    showConfirm('Reset All Limits?', 'Would you like to completely reset all PROCESS speed limits and firewall blocks?\n\n(Note: This does not wipe System Firewall rules.)', 'background-color: var(--c-reset); color: var(--c-reset-text); border: none;', 'Yes, Reset All',
        async () => {
            showToast('Resetting Process Limits...', 'Removing active process rules.');
            try { await resetAllRules(); } catch (err) { showToast('Reset failed', String(err), true); return; }
            const keep = ['theme', 'fontSize', 'hideGraphs', 'refreshInterval', 'autoSave', 'lastInterface', 'sortColumn', 'sortDirection', 'closeBehavior', 'depsDismissed'];
            currentSettings = Object.fromEntries(keep.filter(k => k in currentSettings).map(k => [k, currentSettings[k]]));
            await saveSettings();
            renderTable();
            showToast('Success', 'Wiped all process configurations.');
        });
}

async function loadProcesses() { processesData = await window.api.getProcesses(); renderTable(); }

async function loadInterfaces() {
    const sel = $('interfaceSelect');
    const fwSel = $('advIface');
    const ifaces = await window.api.getInterfaces();

    sel.innerHTML = '<option value="" class="bg-themecard text-themetext" disabled>Select Adapter</option>';
    fwSel.innerHTML = '<option value="any" class="bg-themebg text-themetext">Any Interface</option>';
    for (const i of ifaces) {
        sel.add(new Option(`${i.name} (${i.ip})`, i.name));
        fwSel.add(new Option(i.name, i.name));
    }
    sel.querySelectorAll('option').forEach(o => { o.className = 'bg-themecard text-themetext'; });
    fwSel.querySelectorAll('option').forEach(o => { o.className = 'bg-themebg text-themetext'; });

    if (currentSettings.lastInterface && ifaces.some(i => i.name === currentSettings.lastInterface)) sel.value = currentSettings.lastInterface;
    else if (ifaces.length > 0) sel.value = ifaces[0].name;
    $('globalAdapterName').innerText = `(${sel.value})`;
}

function setupSettingsModal() {
    const m = $('settingsModal'); const b = $('settingsBox');
    $('settingsBtn').addEventListener('click', () => { m.classList.remove('hidden'); m.classList.add('flex'); setTimeout(() => { m.classList.remove('opacity-0'); b.classList.remove('scale-95'); }, 10); });
    const cls = () => { m.classList.add('opacity-0'); b.classList.add('scale-95'); setTimeout(() => { m.classList.add('hidden'); m.classList.remove('flex'); }, 200); };
    $('closeSettingsBtn').addEventListener('click', cls);
    m.addEventListener('click', (e) => { if (e.target === m) cls(); });

    // Themes are pure CSS variables, so they apply instantly: no reload needed.
    $('themeSelect').addEventListener('change', (e) => {
        currentSettings.theme = e.target.value;
        localStorage.setItem('du-limiter-theme', currentSettings.theme);
        applyTheme(currentSettings.theme);
        saveSettings();
        renderTable();
        drawGraph();
    });
    $('fontSizeSelect').addEventListener('change', (e) => {
        currentSettings.fontSize = e.target.value;
        document.documentElement.style.fontSize = FONT_SIZES[e.target.value] || '16px';
        saveSettings();
    });
    $('toggleGlobalGraph').addEventListener('change', (e) => {
        currentSettings.hideGraphs = !e.target.checked;
        $('globalGraphContainer').style.display = currentSettings.hideGraphs ? 'none' : 'flex';
        saveSettings();
        drawGraph();
    });
    $('toggleAutoSave').addEventListener('change', (e) => {
        currentSettings.autoSave = e.target.checked;
        $('saveGlobalBtn').style.display = currentSettings.autoSave ? 'none' : 'flex';
        saveSettings();
    });
    $('refreshIntervalSelect').addEventListener('change', (e) => { currentSettings.refreshInterval = e.target.value; saveSettings(); setupLiveSpeedInterval(); });
    $('closeBehaviorSelect').addEventListener('change', (e) => { currentSettings.closeBehavior = e.target.value; saveSettings(); });

    $('exportConfigBtn').addEventListener('click', async () => {
        await saveSettings(); // the export reads the saved file
        await window.api.exportConfig();
    });
    $('importConfigBtn').addEventListener('click', () => window.api.importConfig());

    $('purgeSettingsBtn').addEventListener('click', () => {
        cls();
        showConfirm('Purge All Settings?', 'WARNING: This will permanently remove all injected speed limits, blocks, and permanently delete your config file.\n\n(Note: System UFW Firewall state will remain completely unaffected)\n\nThe app will restart after purging.', 'bg-themecard border-[3px] border-[var(--c-red)] text-[var(--c-red)] hover:bg-[var(--c-red)] hover:text-[var(--c-red-text)]', 'Purge Everything',
            async () => {
                showToast('Purging...', 'Cleaning system rules and wiping config.');
                try { await resetAllRules(); } catch (err) { console.error(err); }
                await window.api.purgeSettings();
                localStorage.removeItem('du-limiter-theme');
                location.reload();
            });
    });
}

// ------------- DEPENDENCY CHECK -------------
let depsInfo = null;

function setupDependencyScreen() {
    const modal = $('depsModal');
    $('depsRestartBtn').addEventListener('click', () => window.api.restartApp());
    $('depsContinueBtn').addEventListener('click', () => {
        // Optional tools (UFW) are not asked about again once dismissed; required ones are.
        currentSettings.depsDismissed = depsInfo ? depsInfo.missingOptional : [];
        saveSettings();
        modal.classList.add('hidden'); modal.classList.remove('flex');
    });
    $('depsSteps').addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-copy]');
        if (!btn) return;
        await window.api.copyText(btn.dataset.copy);
        btn.textContent = 'Copied!';
        setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
    });
}

async function checkDependencies() {
    try {
        depsInfo = await window.api.checkDependencies();
    } catch (err) {
        console.error('Dependency check failed:', err);
        return;
    }
    const ufwStep = depsInfo.distro.pm ? { apt: 'sudo apt install -y ufw', dnf: 'sudo dnf install -y ufw', pacman: 'sudo pacman -S --needed ufw', zypper: 'sudo zypper install -y ufw' }[depsInfo.distro.pm] : 'Install the "ufw" package';
    $('ufwInstallCmd').textContent = ufwStep;

    const dismissed = Array.isArray(currentSettings.depsDismissed) ? currentSettings.depsDismissed : [];
    const newOptional = depsInfo.missingOptional.filter(id => !dismissed.includes(id));
    if (!depsInfo.missingRequired.length && !newOptional.length) return;

    $('depsDistro').textContent = `Detected: ${depsInfo.distro.name}`;
    $('depsList').innerHTML = depsInfo.items.map(i => `
        <li class="flex items-start space-x-3 text-sm">
            <span class="font-extrabold w-5 text-center" style="color: var(${i.ok ? '--c-green' : (i.required ? '--c-red' : '--c-amber')})">${i.ok ? '✓' : '✗'}</span>
            <span><span class="font-bold text-[var(--text-settings)]">${escapeHtml(i.name)}</span>${i.required ? '' : ' <span class="text-xs font-bold uppercase" style="color: var(--c-amber)">optional</span>'}
            <span class="text-[var(--text-settings-muted)]"> · ${escapeHtml(i.purpose)}</span></span>
        </li>`).join('');
    $('depsSteps').innerHTML = depsInfo.steps.map((step, n) => `
        <div>
            <p class="text-sm font-bold text-[var(--text-settings)] mb-1.5">${n + 1}. ${escapeHtml(step.title)}</p>
            ${step.command ? `
            <div class="flex items-stretch bg-black/30 border border-themeborder rounded-lg overflow-hidden">
                <code class="flex-1 px-4 py-3 font-mono text-sm text-themetext select-all break-all">${escapeHtml(step.command)}</code>
                <button data-copy="${escapeHtml(step.command)}" class="px-4 text-sm font-bold bg-themeprimary text-themeptext hover:bg-themehover transition w-24">Copy</button>
            </div>` : `<p class="text-sm text-[var(--text-settings-muted)] whitespace-pre-wrap">${escapeHtml(step.text)}</p>`}
        </div>`).join('');
    const modal = $('depsModal');
    modal.classList.remove('hidden'); modal.classList.add('flex');
}

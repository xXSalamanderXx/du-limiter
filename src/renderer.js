'use strict';
/* global THEMES, applyTheme, INFO, FIREWALL_SERVICES, LAN_SUBNETS, parseRule, ruleKey, ruleCommand, analyseRules, planRuleFix, applyCommands, covers, isBroadAllow, isV6Only, renderMarkdown */  // provided by themes.js, guide.js, rules.js and markdown.js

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
let stagedOrder = null; // rules in the order dragged by the user, until applied or undone
let ufwState = { loaded: false, active: false, incoming: null, outgoing: null, logging: null, rules: [], checkedAt: null };
let pendingQuick = {}; // cards changed while auto-save is off: { ssh: 'allow' }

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
        const usedBefore = localStorage.getItem('du-limiter-theme') !== null; // set on every start
        const saved = await window.api.loadSettings();
        if (saved && typeof saved === 'object') currentSettings = { ...currentSettings, ...saved };
        if (!THEMES[currentSettings.theme]) currentSettings.theme = 'dark';
        // The config file is the source of truth; localStorage only paints the first frame.
        localStorage.setItem('du-limiter-theme', currentSettings.theme);
        applyTheme(currentSettings.theme);
        document.documentElement.style.fontSize = FONT_SIZES[currentSettings.fontSize] || '16px';

        setupSettingsModal(); setupSupportModal(); setupTabs(); setupLinks(); setupConfirmModal();
        setupProcessTable(); setupFirewallModule(); setupGraph(); setupDependencyScreen(); setupInfoPopup(); setupFullWindow(); setupFirewallLog(); setupUpdateDialogs();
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
        await checkDependencies();
        await showChangelogAfterUpdate(usedBefore);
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
        closeInfo();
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
        if (res.success) { showToast('Success', successMsg); await loadUfwRules(res.status); return true; }
        showToast('Firewall Error', res.stderr, true);
        if (res.status) await loadUfwRules(res.status); // some of the commands may have worked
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

    const commands = pendingUfwCommands;
    showToast('Applying Firewall...', 'Committing staged firewall rules.');
    const res = await window.api.runUfw(commands);
    if (res.success) {
        pendingUfwCommands = [];
        pendingQuick = {};
        $('saveGlobalBtn').classList.remove('animate-pulse');
        showToast('Success', 'Firewall Configuration Saved!');
        loadUfwRules(res.status);
    } else {
        showToast('Firewall Error', res.stderr, true);
    }
}

// Colours show what is safe: letting others in is the risk, blocking your own programs is only inconvenient.
const POLICY_WORDS = {
    allow: { word: 'ALLOWED', inColor: '--c-red', outColor: '--c-green', in: 'Anyone can connect unless a rule blocks it', out: 'Your programs can connect' },
    deny: { word: 'BLOCKED', inColor: '--c-blue', outColor: '--c-amber', in: 'Only what your rules allow gets in', out: 'Only what your rules allow gets out' },
    reject: { word: 'REJECTED', inColor: '--c-blue', outColor: '--c-amber', in: 'Only what your rules allow gets in', out: 'Only what your rules allow gets out' }
};

const iconSvg = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

/** How safe the firewall is right now, for the shield: { level, icon, word, title, text }. A title means a warning is shown. */
function firewallSafety() {
    const { loaded, active, incoming, outgoing, rules } = ufwState;
    if (!loaded || (active && (!incoming || !outgoing))) return { level: 'unknown', icon: 'shield-unknown', word: 'Unknown' };
    if (!active) return { level: 'danger', icon: 'shield-alert', word: 'Not protected', title: 'Your firewall is off.', text: 'Other devices can reach every program that is listening on this computer. Turn it on with the switch above.' };
    if (incoming === 'allow') {
        return { level: 'danger', icon: 'shield-alert', word: 'Exposed', title: 'Your firewall lets everyone in.', text: 'Incoming is set to Allow, so other devices can reach this computer unless a rule blocks them. Set Incoming to Deny and press Apply.' };
    }
    if (rules.some(r => isBroadAllow(r) && !r.from && !r.to)) {
        return { level: 'danger', icon: 'shield-alert', word: 'Exposed', title: 'One of your rules lets everyone in.', text: 'It allows everything from anywhere, so your Incoming setting has no effect. Delete that rule in the list below.' };
    }
    if (outgoing === 'allow') return { level: 'safe', icon: 'shield-ok', word: 'Protected' };
    const some = rules.some(r => r.chain === 'out' && (r.action === 'allow' || r.action === 'limit'));
    return {
        level: 'locked', icon: 'shield-lock', word: 'Full lockdown', title: 'Full lockdown: very secure, but your connections stop working.',
        text: `${some ? 'Only outgoing connections you allowed with a rule still work.' : 'This computer cannot start any connection.'} Internet, updates, network drives, file sharing, printers, Plex / Jellyfin and casting may stop working, also on your local network. To undo this, set Outgoing to Allow and press Apply.`
    };
}

function renderFirewallShield() {
    const { level, icon, word, title, text } = firewallSafety();
    $('fwShield').dataset.level = level;
    $('fwShield').querySelector('use').setAttribute('href', `#i-${icon}`);
    $('fwShield').setAttribute('aria-label', `Firewall: ${word}`);
    $('fwShieldText').textContent = word;
    $('fwWarning').classList.toggle('hidden', !title);
    $('fwWarning').classList.toggle('flex', !!title);
    const color = `var(${level === 'danger' ? '--c-red' : '--c-amber'})`;
    $('fwWarning').style.borderColor = color;
    $('fwWarning').querySelector('.icon').style.color = color;
    $('fwWarningTitle').textContent = title || '';
    $('fwWarningText').textContent = text || '';
}

/** The "Current Firewall State" box: always what UFW reported, never what the dropdowns show. */
function renderFirewallState() {
    const { loaded, active, incoming, outgoing } = ufwState;
    const row = (label, word, color, text) => `<div class="flex items-baseline"><dt class="w-20 flex-shrink-0 font-bold text-thememuted">${label}:</dt>
        <dd><b class="font-extrabold" style="color: var(${color})">${word}</b><span class="block text-xs font-semibold text-thememuted">${text}</span></dd></div>`;
    const policy = (label, value, dir) => {
        const p = POLICY_WORDS[value];
        if (!p) return row(label, 'UNKNOWN', '--text-muted', 'Could not be read');
        return active ? row(label, p.word, p[`${dir}Color`], p[dir]) : row(label, 'NOT FILTERED', '--c-amber', `Will be ${p.word.toLowerCase()} once the firewall is on`);
    };
    $('fwStateList').innerHTML = !loaded
        ? row('Firewall', 'NOT LOADED', '--text-muted', "Press 'Authenticate &amp; Refresh' below")
        : row('Firewall', active ? 'ON' : 'OFF', active ? '--c-green' : '--c-red', active ? 'Your rules are being enforced' : 'No rules are being enforced')
            + policy('Incoming', incoming, 'in') + policy('Outgoing', outgoing, 'out');
    renderFirewallShield();
    updateDefaultsHint();
}

function updateDefaultsHint() {
    const { incoming, outgoing } = ufwState;
    const changed = incoming && outgoing && ($('ufwDefaultIn').value !== incoming || $('ufwDefaultOut').value !== outgoing);
    $('defaultsHint').textContent = changed ? 'Not applied yet' : '';
}

function setUfwStatusUi(active) {
    $('ufwGlobalToggle').checked = active;
    $('ufwStatusText').innerText = active ? 'ACTIVE' : 'INACTIVE';
    $('ufwStatusText').className = active ? 'font-extrabold text-sm text-[var(--c-green)]' : 'font-extrabold text-sm text-gray-500';
    $('ufwGlobalBox').style.borderColor = active ? 'var(--c-green)' : 'var(--c-amber)';
}

/** Show the firewall state. `status` is the output that came back with a change, if there is one. */
async function loadUfwRules(status) {
    const res = typeof status === 'string' ? { success: true, stdout: status } : await window.api.ufwStatus();
    if (!res.success && !res.stdout.includes('Status: inactive')) {
        showToast('Error reading UFW state', res.stderr, true);
        return;
    }

    const stdout = res.stdout;
    const [verbose = '', defaults = '', added = ''] = stdout.split('---SPLIT---');

    const isInactive = verbose.includes('Status: inactive');
    setUfwStatusUi(!isInactive);

    // /etc/default/ufw also has the defaults while the firewall is off; `ufw status` does not.
    const policy = (key) => ({ DROP: 'deny', ACCEPT: 'allow', REJECT: 'reject' }[(defaults.match(new RegExp(`^DEFAULT_${key}_POLICY="?(\\w+)`, 'm')) || [])[1]] || null);
    const defaultMatch = verbose.match(/Default:\s+(allow|deny|reject)\s+\(incoming\),\s+(allow|deny|reject)\s+\(outgoing\)/);
    const incoming = defaultMatch ? defaultMatch[1] : policy('INPUT');
    const outgoing = defaultMatch ? defaultMatch[2] : policy('OUTPUT');
    if (incoming) $('ufwDefaultIn').value = incoming;
    if (outgoing) $('ufwDefaultOut').value = outgoing;
    const logMatch = verbose.match(/Logging:\s+(off|on \((\w+)\))/);
    ufwState = { loaded: true, active: !isInactive, incoming, outgoing, logging: logMatch ? logMatch[2] || 'off' : null, rules: added.split('\n').filter(l => l.startsWith('ufw ')).map(parseRule), checkedAt: new Date() };
    stagedOrder = null;
    renderFirewallState();
    renderLogNotice();

    ufwRulesCount = isInactive ? 0 : ufwState.rules.length;
    renderRules();
    renderQuickCards();
    updateDashboardStats();
}

// ------------- RULES LIST -------------
const TAG = 'du-limiter:';
const shownRules = () => stagedOrder || ufwState.rules;

/** Which quick card made a rule: { svc, sure }. Rules made before v1.4 have no label, so an exact
 *  match with what a card creates counts as "probably". */
let cardRuleKeys = null;
function ruleOrigin(rule) {
    if (rule.comment.startsWith(TAG)) {
        const svc = FIREWALL_SERVICES.find(s => s.id === rule.comment.slice(TAG.length));
        if (svc) return { svc, sure: true };
    }
    if (!cardRuleKeys) {
        cardRuleKeys = new Map();
        for (const svc of FIREWALL_SERVICES) for (const action of ['allow', 'deny']) {
            quickRuleCommands(svc, action).filter(c => !c.startsWith('ufw delete')).forEach(c => cardRuleKeys.set(ruleKey(parseRule(c)), svc));
        }
    }
    const svc = cardRuleKeys.get(ruleKey(rule));
    return svc ? { svc, sure: false } : null;
}

const portText = (ports) => ports.map(([lo, hi]) => (lo === hi ? lo : `${lo}:${hi}`)).join(',');

function ruleParts(r) {
    if (r.opaque) return { to: r.line.replace(/^ufw /, ''), from: '', action: '' };
    const side = (addr, ports, app, iface) => [
        addr ? addr.text : '',
        app || (ports ? `${portText(ports)}${r.proto ? `/${r.proto}` : ''}` : ''),
        !addr && !ports && !app ? 'Anywhere' : '',
        iface ? `on ${iface}` : ''
    ].filter(Boolean).join(' ');
    const protoOnly = r.proto && !r.ports && !r.sport ? ` (${r.proto.toUpperCase()} only)` : '';
    return {
        to: side(r.to, r.ports, r.app, r.chain === 'in' ? r.ifaceIn : r.ifaceOut) + protoOnly,
        from: side(r.from, r.sport, r.sapp, r.chain === 'fwd' ? r.ifaceIn : null),
        action: `${r.action.toUpperCase()} ${r.chain.toUpperCase()}`
    };
}

/** One rule in words, for the fix preview and confirmations. */
function describeRule(r) {
    const p = ruleParts(r);
    return r.opaque ? p.to : `${p.action} · to ${p.to} · from ${p.from}`;
}

const positionList = (rules) => rules.map(r => shownRules().indexOf(r) + 1).sort((a, b) => a - b).join(', ');

const ruleNumbers = (rules) => `rule${rules.length === 1 ? '' : 's'} ${positionList(rules)}`;

function ruleWarning(a, rule) {
    if (a.bypassedBy.length) return ['--c-red', `⚠ Not fully working: ${ruleNumbers(a.bypassedBy)} above let${a.bypassedBy.length === 1 ? 's' : ''} connections through first`];
    if (a.dead) return ['--c-amber', `Has no effect: rule ${positionList([a.dead])} above already blocks this`];
    const origin = ruleOrigin(rule);
    if (a.redundant && a.redundant.by && isBroadAllow(a.redundant.by) && origin && origin.svc.scope === 'lan') return ['--text-muted', `Already included in rule ${positionList([a.redundant.by])}, which allows your local network`];
    if (a.redundant) return ['--text-muted', a.redundant.by ? `Redundant: ${a.redundant.text} rule ${positionList([a.redundant.by])}` : `Redundant: ${a.redundant.text}`];
    return null;
}

function renderRules() {
    const tbody = $('ufwRulesList');
    const message = (text) => { tbody.innerHTML = `<tr><td colspan="7" class="text-center py-10 text-thememuted font-bold italic">${text}</td></tr>`; };
    const rules = shownRules();
    const usable = ufwState.active && rules.length > 0;
    $('orderBar').classList.toggle('hidden', !stagedOrder);
    $('orderBar').classList.toggle('flex', !!stagedOrder);
    $('fixBanner').classList.add('hidden'); $('fixBanner').classList.remove('flex');
    if (!ufwState.active) return message('Firewall is Inactive. Enable it to view rules.');
    if (!usable) return message('No rules configured.');

    const analysis = analyseRules(rules);
    const bypassed = analysis.filter(a => a.bypassedBy.length).length;
    if (bypassed && !stagedOrder) {
        $('fixBannerText').textContent = `${bypassed} block rule${bypassed === 1 ? ' is' : 's are'} not fully working, because an "allow" rule above ${bypassed === 1 ? 'it' : 'them'} matches first.`;
        $('fixBanner').classList.remove('hidden'); $('fixBanner').classList.add('flex');
    }
    const colors = { allow: '--c-green', deny: '--c-red', reject: '--c-amber', limit: '--c-amber' };
    const arrow = (i, dir, enabled) => `<button data-move="${dir}" data-index="${i}" ${enabled ? '' : 'disabled'} class="order-btn" aria-label="Move rule ${i + 1} ${dir}" title="Move ${dir}">${SVG('w-4 h-4', dir === 'up' ? 'M5 15l7-7 7 7' : 'M19 9l-7 7-7-7')}</button>`;
    tbody.innerHTML = rules.map((r, i) => {
        const p = ruleParts(r);
        const origin = ruleOrigin(r);
        const warning = ruleWarning(analysis[i], r);
        const label = origin
            ? `<span class="rule-badge ${origin.sure ? 'sure' : 'likely'}" title="${origin.sure ? 'Added by' : 'Same as the rule made by'} the ${escapeHtml(origin.svc.name)} quick card${origin.sure ? '' : '. It has no label, so it was added before version 1.4 or by hand'}">${escapeHtml(origin.svc.name)}</span>`
            : `<span class="rule-badge custom" title="Added by you or by another program">Custom</span>`;
        const comment = r.comment && !r.comment.startsWith(TAG) ? `<span class="block text-xs font-medium text-thememuted mt-1 truncate max-w-[14rem]" title="${escapeHtml(r.comment)}">${escapeHtml(r.comment)}</span>` : '';
        const family = r.families.length === 1 && !r.from && !r.to ? '' : r.families.length === 1 && r.families[0] === 6 ? ' <span class="text-xs text-thememuted">IPv6</span>' : '';
        return `<tr data-rule="${i}" class="border-b border-themeborder hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                <td class="pl-4 pr-2 py-3 whitespace-nowrap"><div class="flex items-center">
                    <span class="drag-handle" draggable="true" title="Drag to change the order"><svg class="w-4 h-4" viewBox="0 0 16 16" fill="currentColor"><circle cx="5" cy="3" r="1.4"/><circle cx="11" cy="3" r="1.4"/><circle cx="5" cy="8" r="1.4"/><circle cx="11" cy="8" r="1.4"/><circle cx="5" cy="13" r="1.4"/><circle cx="11" cy="13" r="1.4"/></svg></span>
                    ${arrow(i, 'up', canMove(i, i - 1))}${arrow(i, 'down', canMove(i, i + 1))}
                </div></td>
                <td class="px-3 py-3 font-mono font-bold text-thememuted">${i + 1}</td>
                <td class="px-4 py-3 font-bold text-themetext">${escapeHtml(p.to)}${family}${warning ? `<span class="block text-xs font-semibold mt-1 whitespace-normal" style="color: var(${warning[0]})">${escapeHtml(warning[1])}</span>` : ''}</td>
                <td class="px-4 py-3 font-extrabold" style="color: var(${colors[r.action] || '--text-muted'})">${escapeHtml(p.action)}</td>
                <td class="px-4 py-3 font-medium text-thememuted">${escapeHtml(p.from)}</td>
                <td class="px-4 py-3">${label}${comment}</td>
                <td class="px-4 py-3 text-right">
                    <button data-delete-rule="${i}" class="bg-themebg hover:bg-[var(--c-red)] text-[var(--c-red)] hover:text-[var(--c-red-text)] border border-[color-mix(in_srgb,var(--c-red)_50%,transparent)] hover:border-transparent font-bold py-1.5 px-3 rounded-lg transition text-xs">Delete</button>
                </td>
            </tr>`;
    }).join('');
}

/** UFW always lists IPv6-only rules after the others, so rules can only move within their own group. */
function canMove(from, to) {
    const rules = shownRules();
    return from !== to && !!rules[from] && !!rules[to] && isV6Only(rules[from]) === isV6Only(rules[to]);
}

function moveRule(from, to) {
    if (!canMove(from, to)) return;
    const rules = [...shownRules()];
    rules.splice(to, 0, ...rules.splice(from, 1));
    stagedOrder = rules.every((r, i) => r === ufwState.rules[i]) ? null : rules;
    renderRules();
    const row = $('ufwRulesList').querySelector(`[data-rule="${to}"]`);
    row.classList.add('just-moved');
    row.scrollIntoView({ block: 'nearest' });
}

/** Send a new list (reordered and/or shorter) to UFW. All or nothing, see main.js. */
async function applyRuleList(rules, successMsg) {
    if (pendingUfwCommands.length) { showToast('Unsaved Firewall Changes', "Press 'Save Config' on the Process Limits tab first.", true); return false; }
    if (ufwState.rules.some(r => r.locked)) { showToast('Cannot Reorder', 'A rule has a comment with an apostrophe, which UFW cannot give back exactly. Delete that rule and add it again.', true); return false; }
    return withLoading('Updating Rules...', async () => {
        const res = await window.api.reorderUfw(ufwState.rules.map(r => r.line), rules.map(r => r.line));
        if (!res.success) { showToast('Rules Not Changed', res.stderr, true); return false; }
        await loadUfwRules(res.status);
        showToast('Success', successMsg);
        return true;
    });
}

function setupRulesList() {
    const list = $('ufwRulesList');
    list.addEventListener('click', (e) => {
        const del = e.target.closest('[data-delete-rule]');
        if (del) { deleteUfwRule(shownRules()[del.dataset.deleteRule]); return; }
        const move = e.target.closest('[data-move]');
        if (!move) return;
        const from = Number(move.dataset.index);
        const to = from + (move.dataset.move === 'up' ? -1 : 1);
        moveRule(from, to);
        // Keep the keyboard focus on the same arrow of the same rule.
        const next = list.querySelector(`[data-move="${move.dataset.move}"][data-index="${to}"]`);
        if (next && !next.disabled) next.focus();
    });

    let dragFrom = null;
    let dropAt = null; // index the rule would get
    const clear = () => list.querySelectorAll('.drop-above, .drop-below, .dragging').forEach(r => r.classList.remove('drop-above', 'drop-below', 'dragging'));
    list.addEventListener('dragstart', (e) => {
        const row = e.target.closest && e.target.closest('.drag-handle') ? e.target.closest('tr') : null;
        if (!row) { e.preventDefault(); return; }
        dragFrom = Number(row.dataset.rule);
        dropAt = null;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(dragFrom));
        e.dataTransfer.setDragImage(row, 20, 20);
        setTimeout(() => row.classList.add('dragging'), 0);
    });
    list.addEventListener('dragover', (e) => {
        const row = e.target.closest('tr[data-rule]');
        if (dragFrom === null || !row) return;
        const over = Number(row.dataset.rule);
        const box = row.getBoundingClientRect();
        const below = e.clientY > box.top + box.height / 2;
        const to = over + (below ? 1 : 0) - (dragFrom < over + (below ? 1 : 0) ? 1 : 0);
        list.querySelectorAll('.drop-above, .drop-below').forEach(r => r.classList.remove('drop-above', 'drop-below'));
        dropAt = canMove(dragFrom, to) ? to : null;
        if (dropAt === null) return;
        e.preventDefault();
        row.classList.add(below ? 'drop-below' : 'drop-above');
    });
    list.addEventListener('drop', (e) => {
        e.preventDefault();
        if (dragFrom !== null && dropAt !== null) moveRule(dragFrom, dropAt);
    });
    list.addEventListener('dragend', () => { dragFrom = null; dropAt = null; clear(); });

    $('orderUndoBtn').addEventListener('click', () => { stagedOrder = null; renderRules(); });
    $('orderApplyBtn').addEventListener('click', () => applyRuleList(stagedOrder, 'New rule order is active.'));
}

function deleteUfwRule(rule) {
    showConfirm('Delete Rule?', `Are you sure you want to delete this firewall rule?\n\n${describeRule(rule)}`, 'bg-themecard border-[3px] border-[var(--c-red)] text-[var(--c-red)] hover:bg-[var(--c-red)] hover:text-[var(--c-red-text)]', 'Yes, Delete', () => {
        queueOrExecuteUfw([ruleCommand(rule, 'delete')], 'Rule deleted.');
    });
}

// ------------- FIX RULES -------------
/** A rule in plain words: "Block SSH (22/tcp) from anyone". */
const SHORT_NAMES = { smb: 'file sharing', ssh: 'SSH', media: 'Plex / Jellyfin', phone: 'KDE Connect', desktop: 'remote desktop', printer: 'printer sharing', steam: 'Steam Remote Play', web: 'web server' };
function plainRule(r) {
    if (r.opaque) return r.line.replace(/^ufw /, '');
    const verb = { allow: 'Allow', deny: 'Block', reject: 'Refuse', limit: 'Limit attempts to' }[r.action];
    const origin = ruleOrigin(r);
    const ports = r.app || (r.ports ? `${r.ports.length === 1 && r.ports[0][0] === r.ports[0][1] ? 'port' : 'ports'} ${portText(r.ports)}${r.proto ? `/${r.proto}` : ''}` : r.proto ? `all ${r.proto.toUpperCase()}` : 'everything');
    const what = origin && SHORT_NAMES[origin.svc.id] ? `${SHORT_NAMES[origin.svc.id]} (${ports})` : ports;
    const from = r.from ? r.from.text : 'anyone';
    const to = r.to ? r.to.text : null;
    const sport = r.sport ? ` using source port ${portText(r.sport)}` : '';
    const iface = r.chain === 'fwd' ? `${r.ifaceIn ? `, in on ${r.ifaceIn}` : ''}${r.ifaceOut ? `, out on ${r.ifaceOut}` : ''}` : (r.ifaceIn || r.ifaceOut) ? ` on ${r.ifaceIn || r.ifaceOut}` : '';
    if (r.chain === 'out') return `${verb} ${what} going out to ${to || 'anywhere'}${r.from ? ` from ${from}` : ''}${sport}${iface}`;
    return `${verb} ${what} from ${from}${to ? ` to ${to}` : ''}${sport}${iface}${r.chain === 'fwd' ? ' (forwarded)' : ''}`;
}

/** Each fix is one choice. The ones that do nothing for these rules are hidden or shown as done. */
const RULE_FIXES = [
    {
        id: 'both', options: { order: true, cleanup: true }, title: 'Repair and tidy up', always: false,
        text: 'Only removes redundant rules (duplicates of what another rule already does) and makes your own block rules work.',
        effect: (p) => ['same', `Your connections stay the way you set them. ${blockOnlyText(p)}`],
        means: (p) => `Only redundant rules are removed. Everything else you allowed keeps working.${lockdownHint(p)}`
    },
    {
        id: 'tighten', options: { order: true, cleanup: true, tighten: true }, title: 'Lock down my network',
        text: 'The safest choice. Devices on your network can only use the services you allowed one by one, instead of everything on this computer.',
        effect: () => ['change', 'This changes your connectivity: it also removes rules that are in use, not only redundant ones.'],
        means: (p) => `Devices on your network can no longer reach everything on this computer. ${stillAllowedText(p)}${ufwState.incoming === 'allow' ? ' Your Incoming default is Allow, so set it to Deny as well or this has little effect.' : ''} Anything else that relied on it stops working until you allow it on its card.`
    },
    {
        id: 'order', options: { order: true, cleanup: false }, title: 'Only repair my block rules', always: true,
        text: 'Moves block rules above the "allow" rules that let connections through before the block is read. Removes nothing.',
        done: 'All your block rules are working.',
        effect: (p) => ['same', `No rules are removed. ${blockOnlyText(p)}`],
        means: () => 'Your block rules move to where the firewall reads them in time. Everything else stays the same.'
    },
    {
        id: 'cleanup', options: { order: false, cleanup: true }, title: 'Only remove redundant rules', always: true,
        text: 'Removes rules that do nothing because another rule already does the same job.',
        done: 'You have no redundant rules.',
        effect: () => ['same', 'Your connectivity does not change. Everything allowed stays allowed, everything blocked stays blocked.'],
        means: (p) => `Your list just gets shorter and easier to read.${lockdownHint(p)}`
    },
    {
        id: 'exceptions', options: { order: false, cleanup: false, exceptions: true }, title: 'Make my blocked exceptions work',
        text: 'Some "allow" rules sit below a block and do nothing. This moves them up. Only choose it if you want that access.',
        effect: () => ['change', 'This changes your connectivity: it opens access that is blocked now.'],
        means: (p) => `This opens access that is blocked now: ${p.moved.map(m => plainRule(m.rule)).join('; ')}.`
    }
];

/** One line under each fix that answers "will this break anything?". */
function effectHtml(fix, plan) {
    const [kind, text] = fix.effect(plan);
    return `<p class="fix-effect"><span style="color: var(${kind === 'same' ? '--c-blue' : '--c-amber'})">${iconSvg(kind === 'same' ? 'shield-ok' : 'warning')}</span><span>${escapeHtml(text)}</span></p>`;
}

const listText = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
const ruleSubject = (r) => { const o = ruleOrigin(r); return (o && SHORT_NAMES[o.svc.id]) || (r.ports || r.app ? ruleParts(r).to : `traffic from ${ruleParts(r).from}`); };

/** Tidying removes the per-service rules that locking down would keep, so say so before it is too late. */
function lockdownHint(plan) {
    return plan.removed.some(x => x.by && isBroadAllow(x.by) && !isBroadAllow(x.rule))
        ? ' Want "Lock down my network"? Choose that one instead of this, because it needs some of the rules removed here.' : '';
}

function blockOnlyText(plan) {
    const names = [...new Set(plan.moved.map(m => ruleSubject(m.rule)))];
    return names.length ? `The only difference: ${listText(names)}, which you chose to block, will really be blocked.` : '';
}

function stillAllowedText(plan) {
    const names = [...new Set(plan.rules.filter(r => r.chain === 'in' && r.action === 'allow').map(r => {
        const o = ruleOrigin(r);
        return o && o.svc.id === 'docker' ? 'Docker containers' : ruleSubject(r);
    }))];
    return names.length ? `Still allowed: ${listText(names)}.` : 'No services are allowed one by one yet, so nothing on this computer can be reached.';
}

/** Compare two rule lists. "Order changed" marks as few rules as possible, preferring `moved`. */
function diffRules(before, after, moved) {
    const kept = after.filter(r => before.includes(r) && !moved.includes(r));
    // Longest run of rules that kept their relative order; whatever is outside it was moved.
    const best = kept.map(r => [r]);
    kept.forEach((r, i) => kept.slice(0, i).forEach((q, k) => {
        if (before.indexOf(q) < before.indexOf(r) && best[k].length + 1 > best[i].length) best[i] = [...best[k], r];
    }));
    const still = new Set(best.reduce((a, b) => (b.length > a.length ? b : a), []));
    const state = (r) => (!after.includes(r) ? 'removed' : !before.includes(r) ? 'added' : still.has(r) ? 'same' : 'moved');
    const all = [...before, ...after.filter(r => !before.includes(r))];
    return { state, count: (kind) => all.filter(r => state(r) === kind).length };
}

const DIFF_LABELS = { removed: 'Removed', added: 'Added', moved: 'Order changed', same: 'No change' };
const samePlan = (a, b) => a.rules.length === b.rules.length && a.rules.every((r, i) => r === b.rules[i]);
let currentFix = null; // { fix, plan } while the comparison is open

function setFixStep(preview) {
    $('fixChoose').classList.toggle('hidden', preview);
    $('fixPreview').classList.toggle('hidden', !preview);
    $('fixPreview').classList.toggle('flex', preview);
    if (!preview) currentFix = null;
    closeInfo();
}

function showFixChoices() {
    const rules = ufwState.rules;
    const base = { rules };
    const plans = RULE_FIXES.map(fix => ({ fix, plan: planRuleFix(rules, { order: false, cleanup: false, ...fix.options }) }));
    const plan = (id) => plans.find(p => p.fix.id === id).plan;
    const visible = plans.filter(({ fix, plan: p }) => {
        if (fix.always) return true;
        if (fix.id === 'both') return !samePlan(plan('order'), base) && !samePlan(plan('cleanup'), base);
        if (fix.id === 'tighten') return rules.some(isBroadAllow);
        return !samePlan(p, base);
    });
    const recommended = ['both', 'order', 'cleanup'].find(id => visible.some(v => v.fix.id === id && !samePlan(v.plan, base)));
    const bypassed = analyseRules(rules).filter(a => a.bypassedBy.length).length;
    $('fixTitle').textContent = 'Fix Rules';
    $('fixSubtitle').textContent = !rules.length ? 'You have no rules yet.'
        : recommended ? `${bypassed ? `${bypassed} block rule${bypassed === 1 ? ' is' : 's are'} not fully working. ` : ''}Pick a fix to compare your rules before and after. Nothing changes yet.`
            : '✓ No problems found in your rules.';
    $('fixChecked').textContent = ufwState.checkedAt ? ufwState.checkedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'never';
    $('fixChoose').innerHTML = visible.map(({ fix, plan: p }) => {
        const nothing = samePlan(p, base);
        const diff = diffRules(rules, p.rules, p.moved.map(m => m.rule));
        const tags = ['removed', 'moved'].filter(k => diff.count(k)).map(k => `<span class="diff-tag ${k}">${diff.count(k)} ${DIFF_LABELS[k].toLowerCase()}</span>`).join(' ');
        const badge = fix.id === recommended ? '<span class="diff-tag added ml-2">Recommended</span>' : fix.id === 'tighten' ? '<span class="diff-tag same ml-2">Safest</span>' : '';
        return `<div class="fix-card ${nothing ? 'done' : ''} ${fix.id === recommended ? 'recommended' : ''}">
                <div class="min-w-0"><h4 class="font-extrabold text-base text-themetext">${fix.title}${badge}</h4>
                    <p class="text-sm font-semibold text-thememuted mt-1">${nothing ? `✓ ${fix.done}` : fix.text}</p>${nothing ? '' : `<div class="mt-2">${effectHtml(fix, p)}</div><p class="mt-2 space-x-1">${tags}</p>`}</div>
                ${nothing ? '' : `<button data-fix="${fix.id}" class="flex-shrink-0 px-5 py-2.5 rounded-xl font-extrabold text-sm bg-themeprimary text-themeptext hover:bg-themehover transition">Compare</button>`}
            </div>`;
    }).join('');
    setFixStep(false);
}

function showFixPreview(id) {
    const fix = RULE_FIXES.find(f => f.id === id);
    const before = ufwState.rules;
    const plan = planRuleFix(before, { order: false, cleanup: false, ...fix.options });
    const diff = diffRules(before, plan.rules, plan.moved.map(m => m.rule));
    setFixStep(true);
    hideToast(); // it would cover the Apply button
    currentFix = { fix, plan };
    $('fixTitle').textContent = fix.title;
    $('fixSubtitle').textContent = 'Compare your rules. Nothing changes until you press an Apply button.';
    $('fixMeans').textContent = fix.means(plan);
    $('fixEffect').innerHTML = effectHtml(fix, plan);
    $('fixCounts').innerHTML = ['removed', 'added', 'moved', 'same'].map(k => `<span class="diff-tag ${k}">${diff.count(k)} ${DIFF_LABELS[k]}</span>`).join('');
    const why = new Map(plan.removed.map(x => [x.rule, x.by ? `Redundant: "${plainRule(x.by)}" already covers it` : x.text]));
    const count = (n) => `(${n} rule${n === 1 ? '' : 's'}, read from top to bottom)`;
    const row = (r, i, note) => `<li class="diff-row ${diff.state(r)}"><span class="w-6 flex-shrink-0 font-mono font-bold text-thememuted">${i + 1}</span>
            <span class="flex-1 min-w-0"><span class="diff-name font-bold">${escapeHtml(plainRule(r))}</span>${note ? `<span class="block text-xs font-semibold text-thememuted mt-0.5">${escapeHtml(note)}</span>` : ''}</span>
            ${diff.state(r) === 'same' ? '' : `<span class="diff-tag ${diff.state(r)}">${DIFF_LABELS[diff.state(r)]}</span>`}</li>`;
    $('fixBefore').innerHTML = before.map((r, i) => row(r, i, why.get(r) || (diff.state(r) === 'moved' ? `Moves to number ${plan.rules.indexOf(r) + 1}` : ''))).join('');
    $('fixAfter').innerHTML = plan.rules.map((r, i) => row(r, i, diff.state(r) === 'moved' ? `Was number ${before.indexOf(r) + 1}` : '')).join('') || '<li class="p-6 text-center text-sm font-bold text-thememuted">No rules left. The Incoming and Outgoing defaults decide everything.</li>';
    $('fixBeforeCount').textContent = count(before.length);
    $('fixAfterCount').textContent = count(plan.rules.length);
    $('fixBefore').scrollTop = 0; $('fixAfter').scrollTop = 0;
}

function closeFix() { setFixStep(false); $('fixModal').classList.replace('flex', 'hidden'); }

function openFix() {
    if (!ufwState.active) { showToast('Firewall Is Off', "Turn it on, or press 'Authenticate & Refresh' first.", true); return; }
    if (stagedOrder) { showToast('Order Not Applied Yet', "Press 'Apply Order' or 'Undo' above the rules first.", true); return; }
    showFixChoices();
    $('fixModal').classList.replace('hidden', 'flex');
}

/** Read the rules from the system again, so advice is never based on an old list. */
async function recheckRules() {
    const before = ufwState.checkedAt;
    await withLoading('Re-checking Rules...', () => loadUfwRules());
    if (ufwState.checkedAt === before) return; // failed or cancelled: an error is already shown
    if (!$('fixModal').classList.contains('hidden')) { if (ufwState.active) showFixChoices(); else closeFix(); }
    const problems = ufwState.active ? analyseRules(ufwState.rules).filter(a => a.bypassedBy.length || a.redundant).length : 0;
    showToast('Rules Re-checked', !ufwState.active ? 'The firewall is off.' : problems ? `${problems} rule${problems === 1 ? '' : 's'} could be improved.` : 'No problems found.');
}

async function applyFix(withBackup) {
    const { plan } = currentFix;
    if (withBackup) {
        const res = await window.api.exportFirewall(true);
        if (!res.success) { showToast('Fix Not Applied', res.canceled ? 'No backup was saved, so nothing was changed.' : 'The backup could not be saved, so nothing was changed.', true); return; }
    }
    if (!currentFix || currentFix.plan !== plan) return; // closed while the save window was open
    const done = await applyRuleList(plan.rules, withBackup ? 'Your rules are fixed and the backup is saved.' : 'Your rules are fixed.');
    if (done) closeFix();
}

function setupFixRules() {
    $('fixRulesBtn').addEventListener('click', openFix);
    $('fixBannerBtn').addEventListener('click', openFix);
    $('fixBannerRecheckBtn').addEventListener('click', recheckRules);
    $('fixRecheckBtn').addEventListener('click', recheckRules);
    $('fixCloseBtn').addEventListener('click', closeFix);
    $('fixBackBtn').addEventListener('click', showFixChoices);
    $('fixModal').addEventListener('click', (e) => { if (e.target === $('fixModal')) closeFix(); });
    $('fixChoose').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-fix]');
        if (btn) showFixPreview(btn.dataset.fix);
    });
    $('fixApplyBtn').addEventListener('click', () => applyFix(false));
    $('fixBackupApplyBtn').addEventListener('click', () => applyFix(true));
    $('fwExportBtn').addEventListener('click', () => window.api.exportFirewall(false));
}

// ------------- FIREWALL SERVICE CARDS -------------
const SVG = (cls, d) => `<svg class="${cls}" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="${d}"></path></svg>`;

function buildQuickCards() {
    const cardHtml = (svc) => `
        <div class="bg-themecard px-3.5 py-3 rounded-xl border border-themeborder flex items-center justify-between gap-2 shadow-md" data-service="${svc.id}">
            <div class="min-w-0">
                <div class="flex items-center font-extrabold text-themetext text-sm">
                    <span class="service-name flex-shrink-0 mr-2" style="color: var(${svc.color})">${SVG('w-5 h-5', svc.icon)}</span>
                    <span class="service-name truncate">${escapeHtml(svc.name)}</span>
                    <button type="button" class="info-btn ml-2" data-info="svc-${svc.id}" aria-label="More information about ${escapeHtml(svc.name)}" title="More information">i</button>
                </div>
                <p data-status class="text-[11px] font-semibold text-thememuted mt-1 truncate"></p>
            </div>
            <div class="flex space-x-1.5 flex-shrink-0">
                <button class="choice allow" data-quick-type="${svc.id}" data-quick-action="allow"></button>
                <button class="choice deny" data-quick-type="${svc.id}" data-quick-action="deny"></button>
            </div>
        </div>`;
    $('quickRulesMain').innerHTML = FIREWALL_SERVICES.filter(s => !s.more).map(cardHtml).join('');
    $('quickRulesMore').innerHTML = FIREWALL_SERVICES.filter(s => s.more).map(cardHtml).join('');
    $('quickMoreBtn').addEventListener('click', () => {
        const open = $('quickRulesMore').classList.toggle('hidden') === false;
        $('quickMoreBtn').setAttribute('aria-expanded', String(open));
        $('quickMoreText').textContent = open ? 'Show less' : 'Show more';
        $('quickMoreBtn').querySelector('svg').classList.toggle('rotate-180', open);
        closeInfo();
    });
    renderQuickCards();
}

/** Does the LAN card already allow everything this card would allow? Then the card adds nothing. */
function includedInLan(svc) {
    if (svc.scope !== 'lan') return false;
    return svc.specs.every(([ports, proto]) => LAN_SUBNETS.every(sub => {
        const wanted = parseRule(`ufw allow from ${sub} to any port ${ports} proto ${proto}`);
        const winner = ufwState.rules.find(r => r.chain === 'in' && covers(r, wanted) && (r.action !== 'allow' || isBroadAllow(r)));
        return !!winner && winner.action === 'allow';
    }));
}

/** What the current rules say about a card: state is 'allow', 'deny', 'mixed' or 'none'. */
function serviceState(svc) {
    const inbound = ufwState.rules.filter(r => !r.opaque && r.chain === 'in');
    const kind = (r) => (r.action === 'allow' || r.action === 'limit' ? 'allow' : 'deny');
    const isLan = (r) => !!r.from && LAN_SUBNETS.includes(r.from.text);
    const everything = (r) => !r.ports && !r.app && !r.proto && !r.sport;
    const used = new Set();
    let groups; // the matching rules for every subnet / port the card covers
    if (svc.id === 'lan') {
        groups = LAN_SUBNETS.map(sub => inbound.filter(r => everything(r) && !r.ifaceIn && !r.to && r.from && r.from.text === sub));
    } else if (svc.iface) {
        groups = [inbound.filter(r => everything(r) && r.ifaceIn === svc.iface && !r.from && !r.to)];
    } else {
        groups = (svc.checks || svc.specs).flatMap(([ports, proto]) => parsePorts(ports).map(([lo, hi]) => inbound.filter(r => {
            if (r.app && (svc.aliases || []).includes(r.app)) return true;
            return r.ports && (!r.proto || r.proto === proto) && r.ports.some(([a, b]) => a <= lo && b >= hi);
        })));
    }
    const kinds = new Set(groups.map(g => { g.forEach(r => used.add(r)); const k = new Set(g.map(kind)); return k.size === 1 ? [...k][0] : k.size ? 'mixed' : 'none'; }));
    const state = kinds.size === 1 ? [...kinds][0] : 'mixed';
    const sources = [...used];
    const limited = (r) => !!r.ifaceIn || !!r.to;
    const scope = sources.some(r => !r.from && !limited(r)) ? 'any' : sources.every(r => isLan(r) && !limited(r)) ? 'lan' : 'some';
    const analysis = analyseRules(ufwState.rules);
    const about = (r) => analysis[ufwState.rules.indexOf(r)];
    const broken = (state === 'deny' && sources.some(r => about(r).bypassedBy.length)) || (state === 'allow' && sources.some(r => about(r).dead));
    return { state, scope, broken, included: !kinds.has('deny') && !kinds.has('mixed') && includedInLan(svc) };
}

function renderQuickCards() {
    const lanAllowed = ufwState.active && serviceState(FIREWALL_SERVICES.find(s => s.id === 'lan')).state === 'allow';
    for (const svc of FIREWALL_SERVICES) {
        const card = document.querySelector(`[data-service="${svc.id}"]`);
        const { state, scope, broken, included } = ufwState.active ? serviceState(svc) : { state: 'none' };
        let status;
        if (pendingQuick[svc.id]) status = `Waiting: ${pendingQuick[svc.id] === 'allow' ? 'Allow' : 'Block'} (click Save Config)`;
        else if (!ufwState.loaded) status = 'Not loaded yet';
        else if (!ufwState.active) status = 'Firewall is off';
        else if (broken) status = svc.id === 'lan' ? '⚠ Not fully working, use Fix Rules' : `⚠ ${state === 'deny' ? 'Not fully blocked' : 'Still blocked'}, press Repair`;
        else if (included) status = 'Already enabled with LAN card';
        else if (state === 'mixed') status = 'Partly set, see rules below';
        else if (state === 'none' && svc.id !== 'lan' && lanAllowed) status = 'Open to local network (LAN card)';
        else if (state === 'none') status = `Not set, default: ${ufwState.incoming ? ufwState.incoming[0].toUpperCase() + ufwState.incoming.slice(1) : 'unknown'}`;
        else if (svc.id === 'lan') status = state === 'allow' ? 'All local devices can connect' : 'Local devices are blocked';
        else if (svc.iface) status = state === 'allow' ? 'Containers can connect' : 'Containers are blocked';
        else status = `${state === 'allow' ? 'Open to' : 'Blocked for'} ${{ any: 'everyone', lan: 'local network', some: 'some addresses' }[scope]}`;
        const statusEl = card.querySelector('[data-status]');
        statusEl.textContent = status;
        statusEl.title = broken ? 'A wider rule above this one matches first.'
            : included ? 'The LAN card allows everything from your local network, including this. You do not need to turn it on separately.' : status;
        const grey = included && !broken && !pendingQuick[svc.id];
        card.classList.toggle('included', grey);
        statusEl.style.color = broken ? 'var(--c-red)' : '';

        const chosen = state === 'allow' || state === 'deny';
        for (const btn of card.querySelectorAll('.choice')) {
            const isAllow = btn.dataset.quickAction === 'allow';
            btn.title = grey ? (isAllow ? 'Already enabled with the LAN card' : `Block only ${svc.name}, the rest of your local network stays allowed`) : '';
            if (grey) {
                btn.classList.remove('selected', 'other');
                btn.disabled = isAllow;
                btn.setAttribute('aria-pressed', String(isAllow));
                btn.innerHTML = isAllow ? `${SVG('w-3.5 h-3.5', 'M5 13l4 4L19 7')}Included` : 'Block';
                continue;
            }
            const selected = state === btn.dataset.quickAction;
            const repair = selected && broken && svc.id !== 'lan';
            btn.classList.toggle('selected', selected);
            btn.classList.toggle('other', chosen && !selected);
            btn.disabled = selected && !repair;
            btn.setAttribute('aria-pressed', String(selected));
            btn.innerHTML = repair ? `${iconSvg('wrench', 'w-3.5 h-3.5')}Repair` : selected
                ? SVG('w-3.5 h-3.5', isAllow ? 'M5 13l4 4L19 7' : 'M6 18L18 6M6 6l12 12') + (isAllow ? 'Allowed' : 'Blocked')
                : (isAllow ? 'Allow' : 'Block');
        }
    }
}

function quickRuleCommands(svc, action) {
    const label = ` comment ${TAG}${svc.id}`; // shown as "Added by" in the rules list
    const cmds = [];
    const remove = (rule) => cmds.push(`ufw delete ${rule} || true`);
    if (svc.id === 'lan') {
        for (const sub of LAN_SUBNETS) {
            for (const old of action === 'allow' ? ['deny', 'reject'] : ['allow']) { remove(`${old} from ${sub}`); remove(`${old} to ${sub}`); }
            // Versions before 1.4 also added "to <subnet>", which matches connections from anywhere, not only the LAN.
            remove(`${action} to ${sub}`);
            cmds.push(`ufw ${action} from ${sub}${label}`);
        }
        return cmds;
    }
    const opposite = action === 'allow' ? ['deny', 'reject'] : ['allow', 'limit'];
    if (svc.iface) {
        for (const old of opposite) remove(`${old} in on ${svc.iface}`);
        return [...cmds, `ufw ${action} in on ${svc.iface}${label}`];
    }
    for (const alias of svc.aliases || []) remove(`${opposite[0]} ${alias}`);
    for (const [ports, proto] of svc.specs) {
        for (const old of opposite) remove(`${old} ${ports}/${proto}`);
        if (/^\d+$/.test(ports)) remove(`${opposite[0]} ${ports}`); // rule without a protocol
        const lanRule = (verb, sub) => `${verb} from ${sub} to any port ${ports} proto ${proto}`;
        if (svc.scope === 'lan') LAN_SUBNETS.forEach(sub => remove(lanRule(opposite[0], sub)));
        if (action === 'allow' && svc.scope === 'lan') LAN_SUBNETS.forEach(sub => cmds.push(`ufw ${lanRule('allow', sub)}${label}`));
        else cmds.push(`ufw ${action} ${ports}/${proto}${label}`);
    }
    return cmds;
}

/**
 * Everything a card has to do so its choice really works, without leaving anything for the user to repair:
 * - LAN allowed: rules of cards that LAN already includes are removed, because they no longer do anything.
 * - any other card: its rules go above a wider rule that would win, e.g. "block SSH" above "allow LAN".
 */
function cardPlan(svc, action) {
    const commands = quickRuleCommands(svc, action);
    const added = new Set(commands.filter(c => !c.startsWith('ufw delete')).map(c => ruleKey(parseRule(c))));
    const before = applyCommands(ufwState.rules, [...pendingUfwCommands, ...commands]);
    if (svc.id === 'lan') {
        const analysis = analyseRules(before);
        const included = action !== 'allow' ? [] : before.filter((r, i) => {
            const origin = ruleOrigin(r);
            const covered = origin && origin.svc.scope === 'lan' && r.action === 'allow' && analysis[i].redundant;
            return covered && covered.by && isBroadAllow(covered.by);
        });
        return { commands: [...commands, ...included.map(r => ruleCommand(r, 'delete'))], included: [...new Set(included.map(r => ruleOrigin(r).svc.name))] };
    }
    if (before.some(r => r.locked)) return { commands, included: [] }; // UFW cannot give these back exactly, so nothing is moved
    const after = planRuleFix(before, { order: true, exceptions: true, cleanup: false, only: new Set(before.filter(r => added.has(ruleKey(r)))) }).rules;
    return { commands: [...commands, ...reorderCommands(before.map(r => r.line), after.map(r => r.line))], included: [] };
}

async function quickRule(type, action) {
    const svc = FIREWALL_SERVICES.find(s => s.id === type);
    const queued = !currentSettings.autoSave;
    const plan = cardPlan(svc, action);
    const ok = await queueOrExecuteUfw(plan.commands, `${svc.name}: ${action === 'allow' ? 'allowed' : 'blocked'}.${plan.included.length ? ` It now includes ${listText(plan.included)}.` : ''}`);
    if (ok && queued) { pendingQuick[type] = action; renderQuickCards(); }
}

const IPV4_CIDR_RE = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}(\/([12]?\d|3[0-2]))?$/;
const IPV6_CIDR_RE = /^[0-9A-Fa-f:]*:[0-9A-Fa-f:.]*(\/(\d|[1-9]\d|1[01]\d|12[0-8]))?$/;
const PORT_RE = /^\d{1,5}(:\d{1,5})?(,\d{1,5}(:\d{1,5})?)*$/;

function setupFirewallModule() {
    renderFirewallState();
    $('ufwDefaultIn').addEventListener('change', updateDefaultsHint);
    $('ufwDefaultOut').addEventListener('change', updateDefaultsHint);
    $('ufwRefreshRulesBtn').addEventListener('click', () => withLoading('Authenticating & Fetching Firewall State...', loadUfwRules));

    setupRulesList();
    setupFixRules();
    buildQuickCards();
    $('quickRules').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-quick-type]');
        if (btn) quickRule(btn.dataset.quickType, btn.dataset.quickAction);
    });
    $('advDir').addEventListener('change', (e) => {
        $('advIpLabel').textContent = `${e.target.value === 'out' ? 'To' : 'From'} IP / subnet (optional)`;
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
        const apply = () => queueOrExecuteUfw([`ufw default ${inc} incoming`, `ufw default ${out} outgoing`], `Default policies updated: IN=${inc.toUpperCase()}, OUT=${out.toUpperCase()}`);
        if (out === 'allow' || ufwState.outgoing === out) { apply(); return; }
        showConfirm('Block Outgoing Connections?', `${inc === 'allow' ? '' : 'This is full lockdown: very secure, but with almost no connectivity. '}Internet, updates, network drives, file sharing, printers, Plex / Jellyfin and casting may stop working, also on your local network.\n\nYou can undo it by setting Outgoing to Allow.`, 'bg-[var(--c-amber)] text-black', 'Block Outgoing', apply);
    });

    $('ufwDeleteAllBtn').addEventListener('click', () => {
        if (!ufwState.active || ufwState.rules.length === 0) return showToast('Info', 'No rules to delete.');
        showConfirm('Delete All Rules?', `This deletes all ${ufwState.rules.length} firewall rules, including the ones from the quick cards. The firewall stays on.\n\n⚠ This action cannot be undone. To keep a copy, press Cancel and use Export first.`, 'bg-themecard border-[3px] border-[var(--c-red)] text-[var(--c-red)] hover:bg-[var(--c-red)] hover:text-[var(--c-red-text)]', 'Delete All', () => {
            queueOrExecuteUfw(ufwState.rules.map(r => ruleCommand(r, 'delete')), 'All rules securely deleted.');
        });
    });

    $('ufwResetBtn').addEventListener('click', () => {
        showConfirm('Factory Reset Firewall?', 'This deletes all firewall rules, sets the recommended defaults (Incoming: Deny, Outgoing: Allow) and turns the firewall on.\n\n⚠ This action cannot be undone. To keep a copy, press Cancel and use Export first.', 'bg-themecard border-[3px] border-[var(--c-red)] text-[var(--c-red)] hover:bg-[var(--c-red)] hover:text-[var(--c-red-text)]', 'Factory Reset', () => {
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

        if (iface === 'any' && proto === 'any' && !ip && !port) return showToast('Rule Is Empty', 'Fill in a port, IP/subnet, protocol or adapter first.', true);

        let cmd = `ufw ${action} ${dir}`;
        if (iface !== 'any') cmd += ` on ${iface}`;
        // The address is the other device: the source for incoming, the destination for outgoing.
        if (ip && dir === 'in') cmd += ` from ${ip}`;
        if (ip && dir === 'out') cmd += ` to ${ip}`;
        else if (port || proto !== 'any') cmd += ' to any';
        if (port) cmd += ` port ${port}`;
        if (proto !== 'any') cmd += ` proto ${proto}`;

        queueOrExecuteUfw([cmd], `Applied custom rule: ${cmd}`);
    });
}

// ------------- FULL WINDOW RULES -------------
function setFullWindow(on) {
    closeInfo();
    document.body.classList.toggle('fw-full', on);
}

function setupFullWindow() {
    $('fwExpandBtn').addEventListener('click', () => setFullWindow(true));
    $('fwBackBtn').addEventListener('click', () => setFullWindow(false));
    // Capture phase: runs before the popup/dialog handlers, so Esc closes only the topmost thing.
    window.addEventListener('keydown', (e) => {
        const modalOpen = ['settingsModal', 'supportModal', 'depsModal'].some(id => !$(id).classList.contains('hidden'));
        if (e.key === 'Escape' && !infoAnchor && !confirmState) {
            const top = ['updateModal', 'changelogModal'].find(isDialogOpen);
            if (top) { setDialog(top, false); e.stopImmediatePropagation(); return; }
        }
        if (e.key !== 'Escape' || infoAnchor || confirmState || modalOpen || e.target.tagName === 'SELECT') return;
        if (!$('fixModal').classList.contains('hidden')) { if (currentFix) showFixChoices(); else closeFix(); } else if (!$('fwLogView').classList.contains('hidden')) closeFirewallLog();
        else setFullWindow(false);
    }, true);
}

// ------------- LIVE FIREWALL LOG -------------
const LOG_LIMIT = 500;
const PROTO_NAMES = { 1: 'ICMP', 2: 'IGMP', 58: 'ICMPv6' };
let logEntries = []; // newest first
let logPaused = false;
let logFrozen = []; // what is on screen while paused
let logUnseen = 0;
let logSession = 0;

/** Parse e.g. "2026-12-22T14:00:01+0100 host kernel: [UFW BLOCK] IN=eth0 OUT= SRC=... DST=... PROTO=TCP SPT=1 DPT=2" */
function parseLogLine(line) {
    const m = line.match(/\[UFW ([A-Z ]+)\]\s*(.*)$/);
    if (!m) return null;
    const field = (key) => (m[2].match(new RegExp(`(?:^|\\s)${key}=(\\S*)`)) || [])[1] || '';
    const iso = line.match(/^(\d{4}-\d\d-\d\d)T(\d\d:\d\d:\d\d)/);
    const [inIf, outIf] = [field('IN'), field('OUT')];
    const proto = field('PROTO');
    return {
        date: iso ? iso[1] : '', time: iso ? iso[2] : line.slice(0, 15), action: m[1],
        dir: inIf && outIf ? 'Forwarded' : outIf ? 'Outgoing' : 'Incoming',
        from: field('SRC'), to: field('DST'), port: field('DPT'), proto: PROTO_NAMES[proto] || proto,
        iface: inIf && outIf ? `${inIf} → ${outIf}` : inIf || outIf
    };
}

/** What each kind of log line means, in the order they are matched. */
const LOG_KINDS = [
    { match: /LIMIT/, icon: 'shield-clock', color: '--c-blue', word: 'Too many tries', legend: 'Too many attempts, stopped', hint: 'Stopped: too many attempts in a short time. You are safe from it.' },
    { match: /BLOCK/, icon: 'shield-ok', color: '--c-blue', word: 'Blocked', legend: 'Blocked, you are safe from it', hint: 'Your firewall stopped this. It did not get in, so you are safe from it.', out: 'Your firewall stopped this. It did not leave your computer.' },
    { match: /ALLOW/, icon: 'allowed', color: '--c-green', word: 'Allowed', legend: 'Allowed by a rule or default', hint: 'Let through by one of your rules or a default.' },
    { match: /INVALID/, icon: 'warning', color: '--c-amber', word: 'Damaged', legend: 'Damaged or unexpected packet', hint: 'A damaged or unexpected packet. This is common and usually harmless.' },
    { match: /./, icon: 'eye', color: '--text-muted', word: 'Noted', legend: 'Only noted, not blocked by this entry', hint: 'Written down by a higher logging level. This entry does not say whether it was allowed or blocked.' }
];
const logKind = (action) => LOG_KINDS.find(k => k.match.test(action));

function renderFirewallLog() {
    const status = $('fwLogStatus');
    if (logPaused) status.textContent = `Paused${logUnseen ? ` (${logUnseen} new)` : ''}`;
    const query = $('fwLogSearch').value.trim().toLowerCase();
    const kind = $('fwLogFilter').value;
    const rows = (logPaused ? logFrozen : logEntries).filter(e => (kind === 'all' || e.action.includes(kind))
        && (!query || [e.time, e.action, logKind(e.action).word, e.dir, e.from, e.to, e.port, e.proto, e.iface].join(' ').toLowerCase().includes(query)));
    const result = (e) => {
        const k = logKind(e.action);
        return `<td class="px-5 py-2 font-extrabold" title="${escapeHtml(e.dir === 'Outgoing' && k.out ? k.out : k.hint)}"><span class="flex items-center gap-2" style="color: var(${k.color})">${iconSvg(k.icon, 'w-6 h-6')}${k.word}</span></td>`;
    };
    const cell = (v, cls = '') => `<td class="px-5 py-2 ${cls}">${escapeHtml(v || '-')}</td>`;
    $('fwLogRows').innerHTML = rows.length
        ? rows.map(e => `<tr title="${escapeHtml(e.date)}">${cell(e.time, 'font-mono text-thememuted')}${result(e)}${cell(e.dir, 'font-bold')}${cell(e.from, 'font-mono')}${cell(e.to, 'font-mono')}${cell(e.port, 'font-mono font-bold')}${cell(e.proto)}${cell(e.iface, 'font-mono text-thememuted')}</tr>`).join('')
        : `<tr><td colspan="8" class="text-center py-10 text-thememuted font-bold italic">${logEntries.length ? 'Nothing matches your search.' : 'Waiting for firewall activity...'}</td></tr>`;
}

function setLogLive(text) {
    $('fwLogStatus').innerHTML = `<span class="live-dot rounded-full h-3 w-3 mr-2 animate-pulse"></span>${text}`;
}

function renderLogNotice() {
    const { loaded, active, logging } = ufwState;
    const text = !loaded ? '' : !active ? 'The firewall is off, so nothing new is logged. Turn it on in the Firewall tab.'
        : logging === 'off' ? 'UFW logging is off. Set "How much UFW logs" to Low to see activity here.' : '';
    $('fwLogNotice').textContent = text;
    $('fwLogNotice').classList.toggle('hidden', !text);
    $('fwLogLevel').value = logging || '';
}

function setLogPaused(paused) {
    logPaused = paused;
    logFrozen = logEntries;
    logUnseen = 0;
    $('fwLogPauseBtn').textContent = paused ? 'Resume' : 'Pause';
    if (!paused) setLogLive('Live');
    renderFirewallLog();
}

async function openFirewallLog() {
    closeInfo();
    const session = ++logSession;
    logEntries = [];
    $('fwLogView').classList.replace('hidden', 'flex');
    setLogPaused(false);
    renderLogNotice();
    $('fwLogStatus').textContent = 'Waiting for password...';
    const res = await window.api.startFirewallLog();
    if (session !== logSession) return; // closed or reopened meanwhile
    if (!res.success) { closeFirewallLog(); showToast('Could not open the log', res.stderr, true); return; }
    if (!logPaused) setLogLive('Live');
}

function closeFirewallLog() {
    logSession++;
    closeInfo();
    window.api.stopFirewallLog();
    $('fwLogView').classList.replace('flex', 'hidden');
}

function setupFirewallLog() {
    $('fwLogLegend').innerHTML = LOG_KINDS.map(k => `<span class="flex items-center gap-1.5"><span style="color: var(${k.color})">${iconSvg(k.icon, 'w-4 h-4')}</span>${k.legend}</span>`).join('');
    $('fwLogsBtn').addEventListener('click', openFirewallLog);
    $('fwLogBackBtn').addEventListener('click', closeFirewallLog);
    $('fwLogPauseBtn').addEventListener('click', () => setLogPaused(!logPaused));
    $('fwLogClearBtn').addEventListener('click', () => { logEntries = []; logFrozen = []; logUnseen = 0; renderFirewallLog(); });
    $('fwLogSearch').addEventListener('input', renderFirewallLog);
    $('fwLogFilter').addEventListener('change', renderFirewallLog);
    $('fwLogLevel').addEventListener('change', async (e) => {
        const level = e.target.value;
        const ok = await queueOrExecuteUfw([`ufw logging ${level}`], `Firewall logging: ${level}`);
        if (!ok) renderLogNotice(); // show the real level again
    });
    window.api.onFirewallLog((lines) => {
        const entries = lines.map(parseLogLine).filter(Boolean);
        logEntries = [...entries.reverse(), ...logEntries].slice(0, LOG_LIMIT);
        if (logPaused) logUnseen += entries.length;
        renderFirewallLog();
    });
    window.api.onFirewallLogEnded(() => { $('fwLogStatus').textContent = 'Stopped'; });
}

// ------------- INFO POPUP -------------
let infoAnchor = null;

function closeInfo() {
    if (!infoAnchor) return;
    infoAnchor.classList.remove('open');
    infoAnchor = null;
    $('infoPopup').classList.replace('flex', 'hidden');
}

function placeInfo() {
    if (!infoAnchor) return;
    const popup = $('infoPopup');
    const a = infoAnchor.getBoundingClientRect();
    const gap = 8;
    popup.style.maxHeight = `${window.innerHeight - 2 * gap}px`;
    const { width, height } = popup.getBoundingClientRect();
    const below = a.bottom + gap;
    const top = below + height <= window.innerHeight - gap ? below : a.top - gap - height;
    const clamp = (v, size, room) => Math.max(gap, Math.min(v, room - size - gap));
    popup.style.top = `${clamp(top, height, window.innerHeight)}px`;
    // If it fits neither above nor below, sit beside the button instead of covering it.
    const covers = top < gap;
    const left = !covers ? a.left - 24 : (a.right + gap + width <= window.innerWidth - gap ? a.right + gap : a.left - gap - width);
    popup.style.left = `${clamp(left, width, window.innerWidth)}px`;
}

function openInfo(btn) {
    const info = INFO[btn.dataset.info];
    if (!info) return;
    closeInfo();
    infoAnchor = btn;
    btn.classList.add('open');
    $('infoTitle').textContent = info.title;
    const part = (label, color, text) => (text ? `<p class="whitespace-pre-line"><b style="color: var(${color})">${label}</b>\n${escapeHtml(text)}</p>` : '');
    $('infoBody').innerHTML = `<p class="whitespace-pre-line">${escapeHtml(info.about)}</p>`
        + (info.extra ? `<p class="whitespace-pre-line"><b style="color: var(--c-blue)">${escapeHtml(info.extra[0])}</b>\n${escapeHtml(info.extra[1])}</p>` : '')
        + part('✓ Allow it if', '--c-green', info.allow)
        + part('✗ Block it if', '--c-red', info.block)
        + part('★ Recommended', '--c-amber', info.tip)
        + part('Good to know', '--c-amber', info.note)
        + part('Example', '--c-blue', info.example)
        + (info.ports ? `<p class="text-xs text-thememuted">Ports: ${escapeHtml(info.ports)}</p>` : '');
    $('infoPopup').classList.replace('hidden', 'flex');
    $('infoBody').scrollTop = 0;
    placeInfo();
}

function setupInfoPopup() {
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-info]');
        if (!btn) return;
        e.preventDefault();
        if (btn === infoAnchor) closeInfo(); else openInfo(btn);
    });
    $('infoCloseBtn').addEventListener('click', closeInfo);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeInfo(); });
    window.addEventListener('resize', placeInfo);
    document.addEventListener('scroll', (e) => { if (e.target !== $('infoBody')) placeInfo(); }, true);
}

// ------------- UPDATES & CHANGELOG -------------
const isDialogOpen = (id) => !$(id).classList.contains('hidden');
function setDialog(id, open) {
    $(id).classList.toggle('hidden', !open);
    $(id).classList.toggle('flex', open);
}

let updateRun = 0;
async function runUpdateCheck() {
    const run = ++updateRun;
    const show = (state, title, text, { notes = '', retry = false, open = '' } = {}) => {
        $('updateIcon').querySelectorAll('[data-state]').forEach(el => el.classList.toggle('hidden', el.dataset.state !== state));
        $('updateTitle').textContent = title;
        $('updateText').textContent = text;
        $('updateNotes').innerHTML = notes ? renderMarkdown(notes) : '';
        $('updateNotes').classList.toggle('hidden', !notes);
        $('updateRetryBtn').classList.toggle('hidden', !retry);
        $('updateOpenBtn').classList.toggle('hidden', !open);
        $('updateOpenBtn').textContent = open;
        $('updateCloseBtn').textContent = state === 'newer' ? 'Later' : 'Close';
    };
    show('checking', 'Checking for updates...', 'Asking GitHub for the latest version.');
    setDialog('updateModal', true);
    // Long enough to see that something happened, even on a fast connection.
    const [res] = await Promise.all([window.api.checkUpdates(), new Promise(r => setTimeout(r, 700))]);
    if (run !== updateRun) return;
    if (!res.ok) show('failed', 'Could not check for updates', `${res.error} Check your internet connection, or look at the releases page.`, { retry: true, open: 'Open Releases Page' });
    else if (res.newer) show('newer', `DU Limiter ${res.latest} is available`, `You have version ${res.current}. Download the new AppImage and use it instead of the old one.`, { notes: res.notes, open: 'Download' });
    else show('current', "You're up to date", `DU Limiter ${res.current} is the latest version.`);
}

/** The last versions, newest open. After an update (`since` = the version before it) all new ones are open. */
async function openChangelog(since, updated = false) {
    const releases = await window.api.getChangelog(since);
    if (!releases.length) return false;
    $('changelogTitle').textContent = updated ? `DU Limiter was updated to ${releases[0].version}` : 'Changelog';
    $('changelogVersion').textContent = updated ? "Here is what's new. Older versions are below." : `What changed in ${releases.length === 1 ? 'this version' : `the last ${releases.length} versions`}. Click a version to open it.`;
    $('changelogNotes').innerHTML = releases.map((r, i) => `<details class="changelog-version" ${i === 0 || r.isNew ? 'open' : ''}>
            <summary>Version ${escapeHtml(r.version)} <span class="text-xs font-semibold text-thememuted ml-1">${escapeHtml(r.date)}</span>${r.isNew || (updated && i === 0) ? '<span class="diff-tag added ml-2">New</span>' : i === 0 ? '<span class="diff-tag same ml-2">Installed</span>' : ''}</summary>
            ${renderMarkdown(r.notes)}</details>`).join('');
    setDialog('changelogModal', true);
    $('changelogNotes').scrollTop = 0;
    return true;
}

/** Once after an update. A first install has nothing to compare with, so it is only remembered. */
async function showChangelogAfterUpdate(usedBefore) {
    const { version } = await window.api.getAppInfo();
    const last = currentSettings.lastSeenVersion;
    if (last === version) return;
    if (last || usedBefore) await openChangelog(last, true);
    currentSettings.lastSeenVersion = version;
    saveSettings();
}

function setupUpdateDialogs() {
    window.api.onOpenUpdateCheck(runUpdateCheck);
    window.api.onOpenChangelog(() => openChangelog());
    $('settingsUpdateLink').addEventListener('click', runUpdateCheck);
    $('settingsChangelogLink').addEventListener('click', () => openChangelog());
    $('updateRetryBtn').addEventListener('click', runUpdateCheck);
    for (const id of ['changelogCloseBtn', 'changelogDoneBtn']) $(id).addEventListener('click', () => setDialog('changelogModal', false));
    $('updateCloseBtn').addEventListener('click', () => { updateRun++; setDialog('updateModal', false); });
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

function hideToast() {
    clearTimeout(toastTimeout);
    $('toast').classList.replace('translate-y-0', 'translate-y-16');
    $('toast').classList.replace('opacity-100', 'opacity-0');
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
    toastTimeout = setTimeout(hideToast, isError ? 7000 : 4000);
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
                            <div class="flex items-center justify-center bg-black/5 border-l border-themeborder h-full select-wrap compact">
                                <select data-field="${dir}Unit" class="bg-transparent pl-2 outline-none text-xs font-bold cursor-pointer text-themetext h-full" ${dis}>${UNIT_OPTIONS(unit)}</select>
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
        autoSave(); // numbers edited while a limiter was on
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
            const keep = ['theme', 'fontSize', 'hideGraphs', 'refreshInterval', 'autoSave', 'lastInterface', 'sortColumn', 'sortDirection', 'closeBehavior', 'depsDismissed', 'lastSeenVersion'];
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
    fwSel.innerHTML = '<option value="any" class="bg-themebg text-themetext">Any Adapter</option>';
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
    const cls = () => { closeInfo(); m.classList.add('opacity-0'); b.classList.add('scale-95'); setTimeout(() => { m.classList.add('hidden'); m.classList.remove('flex'); }, 200); };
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
    $('exportFirewallBtn').addEventListener('click', () => window.api.exportFirewall(false));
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

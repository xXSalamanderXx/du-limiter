const THEMES = {
    'light': { mode: 'light', bg: '#f9fafb', card: '#ffffff', border: '#e5e7eb', text: '#111827', muted: '#6b7280', primary: '#3b82f6', hover: '#2563eb', ptext: '#ffffff', cred: '#dc2626', camber: '#d97706', cactive: '#d97706', cgreen: '#059669', cblue: '#3b82f6', cpurple: '#a855f7', credtext: '#ffffff', cgreentext: '#ffffff', cbluetext: '#ffffff', stext: '#111827', smuted: '#6b7280', toff: '#d1d5db', creset: '#dc2626', cresettext: '#ffffff' },
    'dark': { mode: 'dark', bg: '#0B0F19', card: '#131A2B', border: '#1E293B', text: '#f3f4f6', muted: '#9ca3af', primary: '#3b82f6', hover: '#2563eb', ptext: '#ffffff', cred: '#dc2626', camber: '#f59e0b', cactive: '#f59e0b', cgreen: '#059669', cblue: '#3b82f6', cpurple: '#a855f7', credtext: '#ffffff', cgreentext: '#ffffff', cbluetext: '#ffffff', stext: '#f3f4f6', smuted: '#9ca3af', toff: '#374151', creset: '#dc2626', cresettext: '#ffffff' },
    
    'neon-red': { mode: 'dark', bg: '#0c0c0c', card: '#121212', border: '#262626', text: '#f4f4f5', muted: '#8a8a8a', primary: '#ff003c', hover: '#cc0030', ptext: '#ffffff', cred: '#dc2626', camber: '#f59e0b', cactive: '#ff003c', cgreen: '#059669', cblue: '#3b82f6', cpurple: '#a855f7', credtext: '#ffffff', cgreentext: '#ffffff', cbluetext: '#ffffff', stext: '#f4f4f5', smuted: '#8a8a8a', toff: '#333333', creset: '#dc2626', cresettext: '#ffffff' },
    'neon-cyan': { mode: 'dark', bg: '#0c0c0c', card: '#121212', border: '#262626', text: '#f4f4f5', muted: '#8a8a8a', primary: '#00ffff', hover: '#00cccc', ptext: '#000000', cred: '#dc2626', camber: '#f59e0b', cactive: '#00ffff', cgreen: '#059669', cblue: '#3b82f6', cpurple: '#a855f7', credtext: '#ffffff', cgreentext: '#000000', cbluetext: '#000000', stext: '#f4f4f5', smuted: '#8a8a8a', toff: '#333333', creset: '#dc2626', cresettext: '#ffffff' },
    'neon-green': { mode: 'dark', bg: '#0c0c0c', card: '#121212', border: '#262626', text: '#f4f4f5', muted: '#8a8a8a', primary: '#39ff14', hover: '#32e612', ptext: '#000000', cred: '#dc2626', camber: '#f59e0b', cactive: '#39ff14', cgreen: '#059669', cblue: '#3b82f6', cpurple: '#a855f7', credtext: '#ffffff', cgreentext: '#ffffff', cbluetext: '#ffffff', stext: '#f4f4f5', smuted: '#8a8a8a', toff: '#333333', creset: '#dc2626', cresettext: '#ffffff' },
    'neon-purple': { mode: 'dark', bg: '#0c0c0c', card: '#121212', border: '#262626', text: '#f4f4f5', muted: '#8a8a8a', primary: '#b026ff', hover: '#9b22e6', ptext: '#ffffff', cred: '#dc2626', camber: '#f59e0b', cactive: '#b026ff', cgreen: '#059669', cblue: '#3b82f6', cpurple: '#a855f7', credtext: '#ffffff', cgreentext: '#ffffff', cbluetext: '#ffffff', stext: '#f4f4f5', smuted: '#8a8a8a', toff: '#333333', creset: '#dc2626', cresettext: '#ffffff' },
    
    'cappuccin': { mode: 'dark', bg: '#1e1e2e', card: '#313244', border: '#45475a', text: '#cdd6f4', muted: '#a6adc8', primary: '#cba6f7', hover: '#b4befe', ptext: '#000000', cred: '#e78284', camber: '#f9e2af', cactive: '#f9e2af', cgreen: '#a6d189', cblue: '#89b4fa', cpurple: '#cba6f7', credtext: '#11111b', cgreentext: '#11111b', cbluetext: '#11111b', stext: '#cdd6f4', smuted: '#a6adc8', toff: '#45475a', creset: '#e64553', cresettext: '#11111b' },
    'tokyo-night': { mode: 'dark', bg: '#1a1b26', card: '#24283b', border: '#414868', text: '#c0caf5', muted: '#565f89', primary: '#7aa2f7', hover: '#2ac3de', ptext: '#000000', cred: '#f7768e', camber: '#e0af68', cactive: '#e0af68', cgreen: '#73daca', cblue: '#7dcfff', cpurple: '#bb9af7', credtext: '#000000', cgreentext: '#000000', cbluetext: '#000000', stext: '#c0caf5', smuted: '#565f89', toff: '#414868', creset: '#db4b4b', cresettext: '#000000' },
    'sunset': { mode: 'dark', bg: '#2e1065', card: '#4c1d95', border: '#7c3aed', text: '#fdf4ff', muted: '#d8b4fe', primary: '#f97316', hover: '#ea580c', ptext: '#000000', cred: '#dc2626', camber: '#f59e0b', cactive: '#f59e0b', cgreen: '#059669', cblue: '#3b82f6', cpurple: '#a855f7', credtext: '#ffffff', cgreentext: '#ffffff', cbluetext: '#ffffff', stext: '#fdf4ff', smuted: '#d8b4fe', toff: '#5b21b6', creset: '#dc2626', cresettext: '#ffffff' },
    'sunrise': { mode: 'light', bg: '#fff7ed', card: '#ffedd5', border: '#fed7aa', text: '#431407', muted: '#9a3412', primary: '#e11d48', hover: '#be123c', ptext: '#ffffff', cred: '#dc2626', camber: '#d97706', cactive: '#d97706', cgreen: '#059669', cblue: '#3b82f6', cpurple: '#a855f7', credtext: '#ffffff', cgreentext: '#ffffff', cbluetext: '#ffffff', stext: '#431407', smuted: '#9a3412', toff: '#fdba74', creset: '#dc2626', cresettext: '#ffffff' },
    
    'dark-side': { mode: 'dark', bg: '#000000', card: '#0a0a0a', border: '#ff0000', text: '#ffffff', muted: '#a3a3a3', primary: '#ff0000', hover: '#cc0000', ptext: '#000000', cred: '#9e9e9e', camber: '#ff0000', cactive: '#ff0000', cgreen: '#9e9e9e', cblue: '#ff0000', cpurple: '#ff0000', credtext: '#000000', cgreentext: '#000000', cbluetext: '#000000', stext: '#ffffff', smuted: '#a3a3a3', toff: '#330000', creset: '#9e9e9e', cresettext: '#000000' },
    'jedi': { mode: 'dark', bg: '#000000', card: '#0a0a0a', border: '#39ff14', text: '#ffffff', muted: '#a3a3a3', primary: '#39ff14', hover: '#2eb810', ptext: '#000000', cred: '#00ffff', camber: '#39ff14', cactive: '#39ff14', cgreen: '#00ffff', cblue: '#39ff14', cpurple: '#39ff14', credtext: '#000000', cgreentext: '#000000', cbluetext: '#000000', stext: '#ffffff', smuted: '#a3a3a3', toff: '#003300', creset: '#00ffff', cresettext: '#000000' },
    'star-trek': { mode: 'dark', bg: '#000000', card: '#0a0a0a', border: '#ffe81f', text: '#ffffff', muted: '#a3a3a3', primary: '#ffe81f', hover: '#cca800', ptext: '#000000', cred: '#ef4444', camber: '#ffe81f', cactive: '#ffe81f', cgreen: '#ef4444', cblue: '#ffe81f', cpurple: '#ffe81f', credtext: '#ffffff', cgreentext: '#ffffff', cbluetext: '#000000', stext: '#ffffff', smuted: '#a3a3a3', toff: '#333300', creset: '#ef4444', cresettext: '#ffffff' },
    'doctor-who': { mode: 'dark', bg: '#000000', card: '#0a0a0a', border: '#003b6f', text: '#ffffff', muted: '#a3a3a3', primary: '#005bbb', hover: '#00428a', ptext: '#ffffff', cred: '#94a3b8', camber: '#005bbb', cactive: '#005bbb', cgreen: '#94a3b8', cblue: '#3b82f6', cpurple: '#a855f7', credtext: '#000000', cgreentext: '#000000', cbluetext: '#ffffff', stext: '#ffffff', smuted: '#a3a3a3', toff: '#001a33', creset: '#94a3b8', cresettext: '#000000' },
    
    'in-the-shadows': { mode: 'dark', bg: '#050505', card: '#0f0f0f', border: '#222222', text: '#e5e5e5', muted: '#737373', primary: '#1d4ed8', hover: '#1e40af', ptext: '#ffffff', cred: '#4b5563', camber: '#1d4ed8', cactive: '#1d4ed8', cgreen: '#ffffff', cblue: '#ffffff', cpurple: '#1d4ed8', credtext: '#ffffff', cgreentext: '#000000', cbluetext: '#000000', stext: '#ffffff', smuted: '#a3a3a3', toff: '#333333', creset: '#374151', cresettext: '#ffffff' },
    'pure-white': { mode: 'light', bg: '#ffffff', card: '#f9fafb', border: '#e5e7eb', text: '#000000', muted: '#6b7280', primary: '#000000', hover: '#333333', ptext: '#ffffff', cred: '#4b5563', camber: '#6b7280', cactive: '#6b7280', cgreen: '#374151', cblue: '#111827', cpurple: '#000000', credtext: '#ffffff', cgreentext: '#ffffff', cbluetext: '#ffffff', stext: '#000000', smuted: '#6b7280', toff: '#d1d5db', creset: '#374151', cresettext: '#ffffff' },
    'pure-black': { mode: 'dark', bg: '#000000', card: '#0a0a0a', border: '#262626', text: '#ffffff', muted: '#a3a3a3', primary: '#ffffff', hover: '#cccccc', ptext: '#000000', cred: '#9ca3af', camber: '#d1d5db', cactive: '#d1d5db', cgreen: '#e5e7eb', cblue: '#f3f4f6', cpurple: '#ffffff', credtext: '#000000', cgreentext: '#000000', cbluetext: '#000000', stext: '#ffffff', smuted: '#a3a3a3', toff: '#404040', creset: '#6b7280', cresettext: '#000000' },
    'midnight': { mode: 'dark', bg: '#000000', card: '#0a0a0a', border: '#262626', text: '#ffffff', muted: '#a3a3a3', primary: '#ffffff', hover: '#cccccc', ptext: '#000000', cred: '#dc2626', camber: '#f59e0b', cactive: '#f59e0b', cgreen: '#059669', cblue: '#3b82f6', cpurple: '#a855f7', credtext: '#ffffff', cgreentext: '#ffffff', cbluetext: '#ffffff', stext: '#ffffff', smuted: '#a3a3a3', toff: '#404040', creset: '#dc2626', cresettext: '#ffffff' }
};

const FONT_SIZES = { 'tiny': '12px', 'small': '14px', 'medium': '16px', 'large': '18px', 'massive': '22px' };

let currentSettings = { theme: 'dark', fontSize: 'medium', hideGraphs: false, refreshInterval: '1', autoSave: true, sortColumn: 'name', sortDirection: 'asc' };
let processesData = []; let speedHistory = { global: [] }; 
let sortConfig = { column: 'name', direction: 'asc' }; 
let liveSpeedIntervalHandler; let searchQuery = "";
let toastTimeout; let lastNetworkStats = { rx: 0, tx: 0, timestamp: 0 };
let pendingUfwCommands = []; 
let ufwRulesCount = 0; 

// Store for checking existing rules
window.currentUfwRuleIds = [];

document.addEventListener('DOMContentLoaded', async () => {
    const savedTheme = localStorage.getItem('du-limiter-theme');
    const saved = await window.api.loadSettings();
    if(saved) currentSettings = { ...currentSettings, ...saved };
    if(savedTheme) currentSettings.theme = savedTheme;
    
    applyTheme(currentSettings.theme);
    document.documentElement.style.fontSize = FONT_SIZES[currentSettings.fontSize] || '16px';
    
    setupSettingsModal(); setupSupportModal(); setupTabs();
    window.api.onConfigImported(() => location.reload()); 
    
    sortConfig.column = currentSettings.sortColumn || 'name';
    sortConfig.direction = currentSettings.sortDirection || 'asc';

    document.getElementById('toggleGlobalGraph').checked = !currentSettings.hideGraphs;
    document.getElementById('toggleAutoSave').checked = currentSettings.autoSave;
    document.getElementById('globalGraphContainer').style.display = currentSettings.hideGraphs ? 'none' : 'flex';
    document.getElementById('saveGlobalBtn').style.display = currentSettings.autoSave ? 'none' : 'flex';
    document.getElementById('refreshIntervalSelect').value = currentSettings.refreshInterval;
    document.getElementById('themeSelect').value = currentSettings.theme;
    document.getElementById('fontSizeSelect').value = currentSettings.fontSize;
    
    showLoading("Initializing System...");
    await loadInterfaces(); 
    await loadProcesses(); 
    setupLiveSpeedInterval();
    hideLoading();
    
    document.querySelectorAll('th[data-sort]').forEach(th => {
        th.classList.remove('sort-asc', 'sort-desc');
        if (th.dataset.sort === sortConfig.column) th.classList.add(sortConfig.direction === 'asc' ? 'sort-asc' : 'sort-desc');
        th.addEventListener('click', () => handleSort(th.dataset.sort));
    });

    document.getElementById('searchInput').addEventListener('input', (e) => { searchQuery = e.target.value.toLowerCase(); renderTable(); });
    document.getElementById('refreshBtn').addEventListener('click', async () => { await loadProcesses(); });

    document.getElementById('saveGlobalBtn').addEventListener('click', async () => { 
        window.api.saveSettings(currentSettings); 
        if (pendingUfwCommands.length > 0) {
            let deletes = pendingUfwCommands.filter(c => c.includes('delete')).map(c => parseInt(c.match(/delete (\d+)/)[1])).sort((a,b) => b-a);
            let others = pendingUfwCommands.filter(c => !c.includes('delete'));
            let sortedCmds = [];
            deletes.forEach(id => sortedCmds.push(`ufw --force delete ${id}`));
            sortedCmds = sortedCmds.concat(others);

            const batchCmd = sortedCmds.join(" ; ");
            showToast("Applying Firewall...", "Committing staged firewall rules.");
            const res = await window.api.execPrivileged(batchCmd);
            if(res.success) {
                pendingUfwCommands = [];
                document.getElementById('saveGlobalBtn').classList.remove('animate-pulse');
                showToast("Success", "Firewall Configuration Saved!"); 
                loadUfwRules();
            } else {
                showToast("Firewall Error", res.stderr, true);
            }
        } else {
            showToast("Success", "Configuration Saved!"); 
        }
    });

    document.getElementById('resetAllBtn').addEventListener('click', () => {
        showConfirm("Reset All Limits?", "Would you like to completely reset all PROCESS speed limits and firewall blocks?\n\n(Note: This does not wipe System Firewall rules.)", "background-color: var(--c-reset); color: var(--c-reset-text); border: none;", "Yes, Reset All",
            async () => {
                showToast("Resetting Process Limits...", "Removing active process rules.");
                const iface = document.getElementById('interfaceSelect').value || 'any';
                const pidsToReset = Object.keys(currentSettings).filter(pid => currentSettings[pid].enabled || currentSettings[pid].blocked).join(" ");
                if (pidsToReset.trim() !== "") {
                    try { await window.api.applyLimit({ interface: iface, pid: pidsToReset, action: 'reset_all' }); } catch (e) { console.error(e); }
                }
                const pSets = { theme: currentSettings.theme, fontSize: currentSettings.fontSize, hideGraphs: currentSettings.hideGraphs, refreshInterval: currentSettings.refreshInterval, autoSave: currentSettings.autoSave, lastInterface: currentSettings.lastInterface, sortColumn: currentSettings.sortColumn, sortDirection: currentSettings.sortDirection };
                currentSettings = pSets; window.api.saveSettings(currentSettings); renderTable(); updateDashboardStats();
                showToast("Success", `Wiped all process configurations.`);
            }
        );
    });

    document.getElementById('reapplyBtn').addEventListener('click', async () => {
        const iface = document.getElementById('interfaceSelect').value;
        if (!iface) return showToast("Error", "Select Adapter!", true);
        showToast("Re-Applying...", "Enforcing limits.");
        for (const proc of processesData) {
            const set = currentSettings[proc.pid];
            if (set && set.enabled && !set.blocked) {
                try { await window.api.applyLimit({ interface: iface, pid: proc.pid, downLimit: set.dl||0, upLimit: set.ul||0, dlUnit: set.dlUnit, ulUnit: set.ulUnit, action: 'enable' }); } catch(e){}
            }
        }
        showToast("Success", "All limits re-applied.");
    });

    document.getElementById('interfaceSelect').addEventListener('change', (e) => {
        currentSettings.lastInterface = e.target.value;
        if(currentSettings.autoSave) window.api.saveSettings(currentSettings);
        const nameEl = document.getElementById('globalAdapterName');
        if(nameEl) nameEl.innerText = `(${e.target.value})`;
        lastNetworkStats = { rx: 0, tx: 0, timestamp: 0 };
    });

    // Setup Firewall Interactions
    setupFirewallModule();

    requestAnimationFrame(renderGlobalGraph);
});

// ------------- FULL SCREEN LOADER -------------
function showLoading(text = 'Loading...') {
    const overlay = document.getElementById('loadingOverlay');
    document.getElementById('loadingText').innerText = text;
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
    setTimeout(() => overlay.classList.remove('opacity-0'), 10);
}

function hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    overlay.classList.add('opacity-0');
    setTimeout(() => {
        overlay.classList.remove('flex');
        overlay.classList.add('hidden');
    }, 300);
}

// ------------- TAB NAVIGATION -------------
function setupTabs() {
    const btnLimits = document.getElementById('tabLimitsBtn');
    const btnFirewall = document.getElementById('tabFirewallBtn');
    const viewLimits = document.getElementById('viewLimits');
    const viewFirewall = document.getElementById('viewFirewall');

    const setActive = (btnActive, btnInactive, viewActive, viewInactive) => {
        viewActive.classList.remove('hidden'); viewInactive.classList.add('hidden');
        btnActive.classList.replace('text-thememuted', 'text-themeprimary');
        btnActive.classList.replace('border-transparent', 'border-themeprimary');
        btnInactive.classList.replace('text-themeprimary', 'text-thememuted');
        btnInactive.classList.replace('border-themeprimary', 'border-transparent');
    };

    btnLimits.addEventListener('click', () => setActive(btnLimits, btnFirewall, viewLimits, viewFirewall));
    
    btnFirewall.addEventListener('click', async () => {
        if (!viewFirewall.classList.contains('hidden')) return; // prevent redundant clicks
        
        setActive(btnFirewall, btnLimits, viewFirewall, viewLimits);
        
        showLoading("Authenticating & Fetching Firewall State...");
        const hasUfw = await window.api.checkUfw();
        if (!hasUfw) {
            hideLoading();
            document.getElementById('ufwMissingOverlay').classList.remove('hidden');
            document.getElementById('ufwMissingOverlay').classList.add('flex');
            document.getElementById('ufwGlobalBox').style.borderColor = 'var(--c-amber)';
            return;
        } else {
            document.getElementById('ufwMissingOverlay').classList.add('hidden');
            document.getElementById('ufwMissingOverlay').classList.remove('flex');
        }
        await loadUfwRules();
        hideLoading();
    });

    document.getElementById('recheckUfwBtn').addEventListener('click', async () => {
        showLoading("Checking System...");
        const hasUfw = await window.api.checkUfw();
        if (hasUfw) {
            document.getElementById('ufwMissingOverlay').classList.add('hidden');
            document.getElementById('ufwMissingOverlay').classList.remove('flex');
            await loadUfwRules();
        } else {
            showToast("Still Missing", "UFW is not installed yet.", true);
        }
        hideLoading();
    });
}

// ------------- FIREWALL MODULE -------------
async function queueOrExecuteUfw(cmdString, successMsg) {
    if (currentSettings.autoSave) {
        showToast("Modifying Firewall...", "Authentication required.");
        const res = await window.api.execPrivileged(cmdString);
        if (res.success) { showToast("Success", successMsg); await loadUfwRules(); return true; } 
        else { showToast("Firewall Error", res.stderr, true); return false; }
    } else {
        pendingUfwCommands.push(cmdString);
        showToast("Rule Queued", "Click 'Save Config' to commit firewall changes.", false);
        document.getElementById('saveGlobalBtn').classList.add('animate-pulse');
        return true; 
    }
}

const checkIcon = `<svg class="w-8 h-8 inline-block ml-1.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path></svg>`;
const crossIcon = `<svg class="w-8 h-8 inline-block ml-1.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"></path></svg>`;

function updateDefaultIcon(id, val) {
    const el = document.getElementById(id);
    if(!el) return;
    if(val === 'allow') {
        el.innerHTML = checkIcon;
        el.className = 'text-[var(--c-green)] ml-1 flex items-center justify-center';
    } else {
        el.innerHTML = crossIcon;
        el.className = 'text-[var(--c-red)] ml-1 flex items-center justify-center';
    }
}

async function loadUfwRules() {
    const res = await window.api.execPrivileged("ufw status numbered && echo '---SPLIT---' && ufw status verbose");
    if (!res.success && !res.stdout.includes('Status: inactive')) { 
        showToast("Error reading UFW state", res.stderr, true); 
        return; 
    }

    const stdout = res.stdout;
    const tbody = document.getElementById('ufwRulesList');
    tbody.innerHTML = '';
    
    const parts = stdout.split('---SPLIT---');
    const numbered = parts[0] || '';
    const verbose = parts[1] || '';

    // Global Status
    const isInactive = stdout.includes('Status: inactive');
    document.getElementById('ufwGlobalToggle').checked = !isInactive;
    document.getElementById('ufwStatusText').innerText = isInactive ? 'INACTIVE' : 'ACTIVE';
    document.getElementById('ufwStatusText').className = isInactive ? 'font-extrabold text-sm text-gray-500' : 'font-extrabold text-sm text-[var(--c-green)]';
    
    const ufwBox = document.getElementById('ufwGlobalBox');
    ufwBox.style.borderColor = isInactive ? 'var(--c-amber)' : 'var(--c-green)';

    // Defaults
    const defaultMatch = verbose.match(/Default:\s+(allow|deny|reject)\s+\(incoming\),\s+(allow|deny|reject)\s+\(outgoing\)/);
    if (defaultMatch) {
        document.getElementById('ufwDefaultIn').value = defaultMatch[1];
        document.getElementById('ufwDefaultOut').value = defaultMatch[2];
        updateDefaultIcon('iconDefaultIn', defaultMatch[1]);
        updateDefaultIcon('iconDefaultOut', defaultMatch[2]);
    }

    if (isInactive) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-10 text-thememuted font-bold italic">Firewall is Inactive. Enable it to view rules.</td></tr>';
        ufwRulesCount = 0;
        updateDashboardStats();
        return;
    }

    // Rules Table Parsing
    const lines = numbered.split('\n');
    let parsingRules = false;
    let rulesCount = 0;
    
    window.currentUfwRuleIds = [];
    let sshAllowed = false; let sshDenied = false;
    let smbAllowed = false; let smbDenied = false;
    let lanAllowed = false; let lanDenied = false;

    for (let line of lines) {
        if (line.includes('----')) { parsingRules = true; continue; }
        if (!parsingRules) continue;
        
        const match = line.match(/\[\s*(\d+)\]\s+(.*?)\s{2,}(ALLOW IN|DENY IN|REJECT IN|ALLOW OUT|DENY OUT|REJECT OUT|ALLOW|DENY|REJECT|LIMIT IN|LIMIT OUT|LIMIT)\s{2,}(.*)/);
        if (match) {
            rulesCount++;
            const id = match[1];
            window.currentUfwRuleIds.push(parseInt(id));
            
            const to = match[2].trim();
            const action = match[3].trim();
            const from = match[4].trim();
            
            // Check for explicit quick-rules to disable UI buttons
            if (line.includes('22/tcp')) { if(action.includes('ALLOW')) sshAllowed = true; if(action.includes('DENY') || action.includes('REJECT')) sshDenied = true; }
            if (line.includes('137') || line.includes('445')) { if(action.includes('ALLOW')) smbAllowed = true; if(action.includes('DENY') || action.includes('REJECT')) smbDenied = true; }
            if (line.includes('192.168.') || line.includes('10.') || line.includes('172.16.')) { if(action.includes('ALLOW')) lanAllowed = true; if(action.includes('DENY') || action.includes('REJECT')) lanDenied = true; }

            let actionColor = 'text-gray-500';
            if(action.includes('ALLOW')) actionColor = 'text-[var(--c-green)]';
            if(action.includes('DENY')) actionColor = 'text-[var(--c-red)]';
            if(action.includes('REJECT')) actionColor = 'text-[var(--c-amber)]';

            const tr = document.createElement('tr');
            tr.className = 'border-b border-themeborder hover:bg-black/5 dark:hover:bg-white/5 transition-colors';
            tr.innerHTML = `
                <td class="px-6 py-4 font-mono font-bold text-thememuted">[${id}]</td>
                <td class="px-6 py-4 font-bold text-themetext">${to}</td>
                <td class="px-6 py-4 font-extrabold ${actionColor}">${action}</td>
                <td class="px-6 py-4 font-medium text-thememuted">${from}</td>
                <td class="px-6 py-4 text-right">
                    <button onclick="deleteUfwRule('${id}')" class="bg-themebg hover:bg-[var(--c-red)] text-[var(--c-red)] hover:text-[var(--c-red-text)] border border-[color-mix(in_srgb,var(--c-red)_50%,transparent)] hover:border-transparent font-bold py-1.5 px-3 rounded-lg transition text-xs">Delete</button>
                </td>
            `;
            tbody.appendChild(tr);
        }
    }
    
    if(rulesCount === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-10 text-thememuted font-bold italic">No rules configured.</td></tr>';
    }
    
    // Apply UI Locks based on found rules
    const setBtn = (id, state, isAllow, defaultText) => {
        const btn = document.getElementById(id);
        if(!btn) return;
        if(state) {
            btn.innerHTML = (isAllow ? checkIcon : crossIcon) + (isAllow ? ' Allowed' : ' Blocked');
            btn.disabled = true;
            btn.classList.add('cursor-not-allowed', 'opacity-50', 'ring-2', isAllow ? 'ring-[var(--c-green)]' : 'ring-[var(--c-red)]');
        } else {
            btn.innerHTML = defaultText;
            btn.disabled = false;
            btn.classList.remove('cursor-not-allowed', 'opacity-50', 'ring-2', 'ring-[var(--c-green)]', 'ring-[var(--c-red)]');
        }
    };
    
    setBtn('btnSshAllow', sshAllowed, true, 'Allow');
    setBtn('btnSshDeny', sshDenied, false, 'Block');
    setBtn('btnSmbAllow', smbAllowed, true, 'Allow (LAN)');
    setBtn('btnSmbDeny', smbDenied, false, 'Block');
    setBtn('btnLanAllow', lanAllowed, true, 'Allow All');
    setBtn('btnLanDeny', lanDenied, false, 'Block All');

    // Sync Dashboard with actual kernel firewall rules
    ufwRulesCount = rulesCount;
    updateDashboardStats();
}

window.deleteUfwRule = function(id) {
    showConfirm("Delete Rule?", `Are you sure you want to delete firewall rule [${id}]?`, "bg-themecard border-[3px] border-[var(--c-red)] text-[var(--c-red)] hover:bg-[var(--c-red)] hover:text-[var(--c-red-text)]", "Yes, Delete", () => {
        queueOrExecuteUfw(`ufw --force delete ${id}`, `Rule [${id}] deleted.`);
    });
};

window.quickRule = function(type, action) {
    let cmds = [];
    if (type === 'lan') {
        const subnets = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'];
        if (action === 'allow') {
            subnets.forEach(sub => {
                cmds.push(`ufw delete deny from ${sub} || true`);
                cmds.push(`ufw delete deny to ${sub} || true`);
                cmds.push(`ufw delete reject from ${sub} || true`);
                cmds.push(`ufw delete reject to ${sub} || true`);
                cmds.push(`ufw allow from ${sub}`);
                cmds.push(`ufw allow to ${sub}`);
            });
        } else {
            subnets.forEach(sub => {
                cmds.push(`ufw delete allow from ${sub} || true`);
                cmds.push(`ufw delete allow to ${sub} || true`);
                cmds.push(`ufw deny from ${sub}`);
                cmds.push(`ufw deny to ${sub}`);
            });
        }
    } else if (type === 'smb') {
        const subnets = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'];
        const protos = ['tcp', 'udp'];
        if (action === 'allow') {
            cmds.push(`ufw delete deny 137,138,139,445/tcp || true`);
            cmds.push(`ufw delete deny 137,138,139,445/udp || true`);
            subnets.forEach(sub => {
                protos.forEach(pro => {
                    cmds.push(`ufw delete deny from ${sub} to any port 137,138,139,445 proto ${pro} || true`);
                    cmds.push(`ufw allow from ${sub} to any port 137,138,139,445 proto ${pro}`);
                });
            });
        } else {
            subnets.forEach(sub => {
                protos.forEach(pro => {
                    cmds.push(`ufw delete allow from ${sub} to any port 137,138,139,445 proto ${pro} || true`);
                });
            });
            cmds.push(`ufw delete allow 137,138,139,445/tcp || true`);
            cmds.push(`ufw delete allow 137,138,139,445/udp || true`);
            cmds.push(`ufw deny 137,138,139,445/tcp`);
            cmds.push(`ufw deny 137,138,139,445/udp`);
        }
    } else if (type === 'ssh') {
        if (action === 'allow') {
            cmds.push(`ufw delete deny 22/tcp || true`);
            cmds.push(`ufw delete reject 22/tcp || true`);
            cmds.push(`ufw allow 22/tcp`);
        } else {
            cmds.push(`ufw delete allow 22/tcp || true`);
            cmds.push(`ufw deny 22/tcp`);
        }
    }
    const batchCmd = cmds.join(" ; ");
    queueOrExecuteUfw(batchCmd, `${action.toUpperCase()} rule safely applied for ${type.toUpperCase()}`);
};

function setupFirewallModule() {
    document.getElementById('ufwRefreshRulesBtn').addEventListener('click', async () => {
        showLoading("Authenticating & Fetching Firewall State...");
        await loadUfwRules();
        hideLoading();
    });

    document.getElementById('ufwGlobalToggle').addEventListener('click', (e) => {
        e.preventDefault(); 
        const intendedState = !document.getElementById('ufwGlobalToggle').checked;
        const act = intendedState ? 'enable' : 'disable';
        
        showConfirm(`Firewall ${intendedState ? 'Enable' : 'Disable'}`, `Are you sure you want to ${act} the global firewall?`, `bg-themecard border-[3px] border-[${intendedState ? 'var(--c-green)' : 'var(--c-amber)'}] text-[${intendedState ? 'var(--c-green)' : 'var(--c-amber)'}]`, "Yes", async () => {
            const success = await queueOrExecuteUfw(`echo "y" | ufw ${act}`, `Firewall ${act.toUpperCase()}`);
            if(success) {
                document.getElementById('ufwGlobalToggle').checked = intendedState;
                const ufwBox = document.getElementById('ufwGlobalBox');
                ufwBox.style.borderColor = intendedState ? 'var(--c-green)' : 'var(--c-amber)';
                document.getElementById('ufwStatusText').innerText = intendedState ? 'ACTIVE' : 'INACTIVE';
                document.getElementById('ufwStatusText').className = intendedState ? 'font-extrabold text-sm text-[var(--c-green)]' : 'font-extrabold text-sm text-gray-500';
            }
        });
    });

    document.getElementById('ufwApplyDefaultsBtn').addEventListener('click', () => {
        const inc = document.getElementById('ufwDefaultIn').value;
        const out = document.getElementById('ufwDefaultOut').value;
        queueOrExecuteUfw(`ufw default ${inc} incoming ; ufw default ${out} outgoing`, `Default policies updated: IN=${inc.toUpperCase()}, OUT=${out.toUpperCase()}`);
    });

    document.getElementById('ufwDeleteAllBtn').addEventListener('click', () => {
        if (!window.currentUfwRuleIds || window.currentUfwRuleIds.length === 0) return showToast("Info", "No rules to delete.");
        showConfirm("Delete All Rules?", "This will meticulously delete all custom firewall rules while keeping the firewall active.", "bg-themecard border-[3px] border-[var(--c-red)] text-[var(--c-red)] hover:bg-[var(--c-red)] hover:text-[var(--c-red-text)]", "Delete All", () => {
            const sortedIds = window.currentUfwRuleIds.sort((a,b) => b - a);
            const cmds = sortedIds.map(id => `ufw --force delete ${id}`);
            queueOrExecuteUfw(cmds.join(' ; '), "All rules securely deleted.");
        });
    });

    document.getElementById('ufwResetBtn').addEventListener('click', () => {
        showConfirm("Factory Reset Firewall?", "This will completely reset UFW, wipe all rules, set strict defaults (Deny In / Allow Out), and re-enable it.", "bg-themecard border-[3px] border-[var(--c-red)] text-[var(--c-red)] hover:bg-[var(--c-red)] hover:text-[var(--c-red-text)]", "Factory Reset", () => {
            const cmd = `ufw --force reset ; ufw default deny incoming ; ufw default allow outgoing ; ufw --force enable`;
            queueOrExecuteUfw(cmd, "Firewall factory reset to secure defaults.");
        });
    });

    document.getElementById('ufwAdvActionBtn').addEventListener('click', () => {
        const action = document.getElementById('advAction').value;
        const dir = document.getElementById('advDir').value;
        const iface = document.getElementById('advIface').value;
        const proto = document.getElementById('advProto').value;
        const ip = document.getElementById('advIp').value.trim();
        const port = document.getElementById('advPort').value.trim();

        let cmd = `ufw ${action} ${dir}`;
        if (iface !== 'any') cmd += ` on ${iface}`;
        if (proto !== 'any') cmd += ` proto ${proto}`;
        if (ip) cmd += ` from ${ip}`;
        if (port) cmd += ` to any port ${port}`;

        queueOrExecuteUfw(cmd, `Applied custom rule: ${cmd}`);
    });
}
// -------------------------------------------

function applyTheme(themeName) {
    const t = THEMES[themeName] || THEMES['dark'];
    const r = document.documentElement;
    if (t.mode === 'dark') r.classList.add('dark'); else r.classList.remove('dark');
    r.style.setProperty('--bg-main', t.bg);
    r.style.setProperty('--bg-card', t.card);
    r.style.setProperty('--bg-border', t.border);
    r.style.setProperty('--text-main', t.text);
    r.style.setProperty('--text-muted', t.muted);
    r.style.setProperty('--primary', t.primary);
    r.style.setProperty('--primary-hover', t.hover);
    r.style.setProperty('--primary-text', t.ptext);
    r.style.setProperty('--c-red', t.cred);
    r.style.setProperty('--c-amber', t.camber);
    r.style.setProperty('--c-green', t.cgreen);
    r.style.setProperty('--c-blue', t.cblue);
    r.style.setProperty('--c-purple', t.cpurple);
    r.style.setProperty('--c-red-text', t.credtext);
    r.style.setProperty('--c-green-text', t.cgreentext);
    r.style.setProperty('--c-blue-text', t.cbluetext);
    r.style.setProperty('--text-settings', t.stext);
    r.style.setProperty('--text-settings-muted', t.smuted);
    r.style.setProperty('--toggle-off', t.toff);
    r.style.setProperty('--c-reset', t.creset);
    r.style.setProperty('--c-reset-text', t.cresettext);
}

function setupSupportModal() {
    const m = document.getElementById('supportModal'); const b = document.getElementById('supportBox');
    const open = () => { m.classList.remove('hidden'); m.classList.add('flex'); setTimeout(() => { m.classList.remove('opacity-0'); b.classList.remove('scale-95'); }, 10); };
    window.api.onOpenSupportModal(open);
    document.getElementById('supportBtn').addEventListener('click', open);
    const close = () => { m.classList.add('opacity-0'); b.classList.add('scale-95'); setTimeout(() => { m.classList.add('hidden'); m.classList.remove('flex'); }, 300); };
    document.getElementById('closeSupportBtn').addEventListener('click', close); m.addEventListener('click', (e) => { if(e.target===m) close(); });
    document.getElementById('bmcImage').addEventListener('click', () => { window.api.openUrl('https://buymeacoffee.com/SinZZzz'); });
}

function updateDashboardStats() {
    let blocked = 0; let limited = 0;
    Object.keys(currentSettings).forEach(key => {
        if (!isNaN(key)) {
            const s = currentSettings[key];
            if (s.blocked) blocked++; else if (s.enabled) limited++;
        }
    });
    document.getElementById('statBlocked').innerText = blocked;
    document.getElementById('statLimited').innerText = limited;
    document.getElementById('statRules').innerText = ufwRulesCount;
}

function setupLiveSpeedInterval() {
    if(liveSpeedIntervalHandler) clearInterval(liveSpeedIntervalHandler);
    liveSpeedIntervalHandler = setInterval(updateRealGlobalSpeeds, parseInt(currentSettings.refreshInterval) * 1000);
}

function showConfirm(title, message, btnStyle, btnText, onConfirm, onCancel) {
    const modal = document.getElementById('confirmModal'); const box = document.getElementById('confirmBox');
    document.getElementById('confirmTitle').innerText = title; document.getElementById('confirmMessage').innerText = message;
    const btn = document.getElementById('confirmProceedBtn'); 
    
    // Fallback classes if style is overwritten
    if(!btnStyle.includes('border:')) {
        btn.className = `px-6 py-3 rounded-xl font-bold text-white text-base shadow-md hover:opacity-90 transition ${btnStyle}`;
        btn.removeAttribute("style");
    } else {
        btn.className = `px-6 py-3 rounded-xl font-bold text-white text-base shadow-md hover:opacity-90 transition`;
        btn.setAttribute("style", btnStyle);
    }
    
    btn.innerText = btnText;
    
    modal.classList.remove('hidden'); modal.classList.add('flex'); setTimeout(() => { modal.classList.remove('opacity-0'); box.classList.remove('scale-95'); }, 10);
    const clean = () => { modal.classList.add('opacity-0'); box.classList.add('scale-95'); setTimeout(() => { modal.classList.add('hidden'); modal.classList.remove('flex'); }, 200); btn.removeEventListener('click', confirmHandler); document.getElementById('confirmCancelBtn').removeEventListener('click', cancelHandler); };
    const confirmHandler = () => { clean(); onConfirm(); }; const cancelHandler = () => { clean(); if(onCancel) onCancel(); };
    btn.addEventListener('click', confirmHandler); document.getElementById('confirmCancelBtn').addEventListener('click', cancelHandler);
}

function showToast(title, details = null, isError = false) {
    if (toastTimeout) clearTimeout(toastTimeout);
    const toast = document.getElementById('toast'); const sub = document.getElementById('toastSubMsg');
    document.getElementById('toastMsg').innerText = title;
    if(details) { sub.innerText = details; sub.classList.remove('hidden'); } else { sub.classList.add('hidden'); }
    toast.classList.remove('translate-y-16', 'opacity-0'); toast.classList.add('translate-y-0', 'opacity-100');
    
    if (isError) {
        toast.style.borderColor = 'var(--c-red)';
        document.getElementById('toastIcon').innerHTML = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>';
        document.getElementById('toastIcon').style.color = 'var(--c-red)';
    } else {
        toast.style.borderColor = 'var(--c-green)';
        document.getElementById('toastIcon').innerHTML = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path>';
        document.getElementById('toastIcon').style.color = 'var(--c-green)';
    }
    
    toastTimeout = setTimeout(() => { toast.classList.replace('translate-y-0', 'translate-y-16'); toast.classList.replace('opacity-100', 'opacity-0'); }, 4000);
}

function formatSpeed(kbps) { return kbps >= 1024 ? (kbps/1024).toFixed(2)+' MB/s' : Math.max(0, kbps).toFixed(1)+' KB/s'; }

async function updateRealGlobalSpeeds() {
    const adp = document.getElementById('interfaceSelect').value;
    if (!adp) return;
    const stats = await window.api.getNetworkStats(adp);
    if (!stats) return;

    const now = Date.now();
    if (lastNetworkStats.timestamp !== 0) {
        const timeDiff = (now - lastNetworkStats.timestamp) / 1000; 
        if (timeDiff > 0) {
            const rxDiff = stats.rx - lastNetworkStats.rx;
            const txDiff = stats.tx - lastNetworkStats.tx;
            const rxKbps = Math.max(0, (rxDiff / timeDiff) / 1024);
            const txKbps = Math.max(0, (txDiff / timeDiff) / 1024);

            const dlt = document.getElementById('globalDlText');
            const ult = document.getElementById('globalUlText');
            if(dlt) dlt.innerText = `↓ ${formatSpeed(rxKbps)}`;
            if(ult) ult.innerText = `↑ ${formatSpeed(txKbps)}`;

            speedHistory.global.push({ dl: rxKbps, ul: txKbps });
            if (speedHistory.global.length > 50) speedHistory.global.shift();
        }
    }
    lastNetworkStats = { rx: stats.rx, tx: stats.tx, timestamp: now };
}

function renderGlobalGraph() {
    if(!currentSettings.hideGraphs) {
        const cvs = document.getElementById('globalGraph');
        if (cvs) {
            const rect = cvs.parentNode.getBoundingClientRect();
            if(cvs.width !== rect.width || cvs.height !== rect.height) { cvs.width = rect.width; cvs.height = rect.height; }
            const ctx = cvs.getContext('2d'); const d = speedHistory.global; const w = cvs.width; const h = cvs.height;
            ctx.clearRect(0,0,w,h);
            if (d.length >= 2) {
                let m = 10; d.forEach(x => m = Math.max(m, x.dl, x.ul)); const st = w/(50-1);
                const draw = (k, col, fa, fb) => {
                    ctx.beginPath(); ctx.moveTo(0, h-(d[0][k]/m)*h);
                    for (let i=1; i<d.length; i++) ctx.lineTo(i*st, h-(d[i][k]/m)*h);
                    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
                    ctx.lineTo((d.length-1)*st, h); ctx.lineTo(0,h);
                    const grad = ctx.createLinearGradient(0,0,0,h); grad.addColorStop(0,fa); grad.addColorStop(1,fb);
                    ctx.fillStyle = grad; ctx.fill();
                };
                
                const blueColor = getComputedStyle(document.documentElement).getPropertyValue('--c-blue').trim() || '#3b82f6';
                const greenColor = getComputedStyle(document.documentElement).getPropertyValue('--c-green').trim() || '#10b981';
                draw('ul', blueColor, blueColor+'4d', 'transparent'); 
                draw('dl', greenColor, greenColor+'4d', 'transparent');
            }
        }
    }
    requestAnimationFrame(renderGlobalGraph);
}

function handleSort(col) {
    if (sortConfig.column === col) sortConfig.direction = sortConfig.direction === 'asc' ? 'desc' : 'asc'; else { sortConfig.column = col; sortConfig.direction = 'asc'; }
    currentSettings.sortColumn = sortConfig.column; currentSettings.sortDirection = sortConfig.direction;
    if(currentSettings.autoSave) window.api.saveSettings(currentSettings);
    
    document.querySelectorAll('th[data-sort]').forEach(th => { th.classList.remove('sort-asc', 'sort-desc'); if (th.dataset.sort === col) th.classList.add(sortConfig.direction === 'asc' ? 'sort-asc' : 'sort-desc'); });
    renderTable();
}

function renderTable() {
    updateDashboardStats();
    const tbody = document.getElementById('processList'); tbody.innerHTML = ''; 
    let filteredData = processesData;
    if (searchQuery.trim() !== "") filteredData = processesData.filter(p => p.name.toLowerCase().includes(searchQuery) || p.pid.toString().includes(searchQuery));
    
    let sorted = [...filteredData];
    if (sortConfig.column) {
        sorted.sort((a,b) => { 
            let va, vb;
            if (sortConfig.column === 'enabled') {
                va = (currentSettings[a.pid] && currentSettings[a.pid].enabled === true) ? 0 : 1;
                vb = (currentSettings[b.pid] && currentSettings[b.pid].enabled === true) ? 0 : 1;
            } else if (sortConfig.column === 'blocked') {
                va = (currentSettings[a.pid] && currentSettings[a.pid].blocked === true) ? 0 : 1;
                vb = (currentSettings[b.pid] && currentSettings[b.pid].blocked === true) ? 0 : 1;
            } else if (sortConfig.column === 'pid') {
                va = parseInt(a.pid); vb = parseInt(b.pid);
            } else {
                va = String(a[sortConfig.column] || '').toLowerCase(); 
                vb = String(b[sortConfig.column] || '').toLowerCase();
            }
            if (va === vb) { let nameA = String(a.name || '').toLowerCase(); let nameB = String(b.name || '').toLowerCase(); return nameA < nameB ? -1 : (nameA > nameB ? 1 : 0); }
            return va < vb ? (sortConfig.direction === 'asc' ? -1 : 1) : (sortConfig.direction === 'asc' ? 1 : -1); 
        });
    }

    if (sorted.length === 0) { tbody.innerHTML = `<tr><td colspan="5" class="px-5 py-8 text-center text-[var(--text-muted)] font-bold text-base">No processes found.</td></tr>`; return; }

    sorted.forEach(proc => {
        const s = currentSettings[proc.pid] || { dl:'', ul:'', dlUnit:'KB/s', ulUnit:'KB/s', enabled:false, blocked:false };
        
        let trStyle = `
            --local-toggle: var(--toggle-off);
            --local-toggle-checked: var(--c-amber);
            border-left: 4px solid transparent;
            transition: background-color 0.2s;
        `;
        let iconStyle = `color: var(--text-muted); background-color: color-mix(in srgb, var(--text-muted) 10%, transparent);`;
        let toggleTextStyle = `color: var(--text-muted);`;
        let inputOpacity = ``;
        let toggleText = s.enabled ? 'ACTIVE' : 'OFF';

        if (s.blocked) {
            trStyle = `
                --local-toggle: color-mix(in srgb, var(--c-red) 40%, transparent);
                --local-toggle-checked: var(--c-red);
                background-color: color-mix(in srgb, var(--c-red) 10%, transparent); 
                border-bottom: 1px solid color-mix(in srgb, var(--c-red) 30%, transparent); 
                border-left: 4px solid var(--c-red); 
                transition: background-color 0.2s;
            `;
            iconStyle = `color: var(--c-red); background-color: color-mix(in srgb, var(--c-red) 20%, transparent);`;
            inputOpacity = `opacity: 0.5;`;
            toggleTextStyle = `color: var(--c-red); font-weight: 800;`;
            toggleText = 'BLOCKED';
        } else if (s.enabled) {
            trStyle = `
                --local-toggle: var(--toggle-off);
                --local-toggle-checked: var(--c-active);
                background-color: color-mix(in srgb, var(--c-active) 10%, transparent); 
                border-bottom: 1px solid color-mix(in srgb, var(--c-active) 30%, transparent); 
                border-left: 4px solid var(--c-active); 
                transition: background-color 0.2s;
            `;
            iconStyle = `color: var(--c-active); background-color: color-mix(in srgb, var(--c-active) 20%, transparent);`;
            toggleTextStyle = `color: var(--c-active);`;
        }

        const tr = document.createElement('tr'); 
        tr.className = `hover:bg-black/5 dark:hover:bg-white/5 transition-colors`;
        tr.setAttribute('style', trStyle);
        
        tr.innerHTML = `
            <td class="px-5 py-4"><div class="flex items-center space-x-3"><div style="${iconStyle}" class="p-2 rounded-lg shadow-sm"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg></div><span class="text-base font-bold text-themetext">${proc.name}</span></div></td>
            <td class="px-5 py-4 text-thememuted font-mono text-sm font-bold">${proc.pid}</td>
            <td class="px-5 py-4">
                <div class="flex flex-col space-y-2">
                    <div class="flex items-center space-x-3">
                        <div style="${inputOpacity}" class="flex items-center bg-black/5 border border-themeborder rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-[var(--c-green)] transition-all h-10">
                            <div class="flex items-center justify-center bg-black/5 px-2.5 border-r border-themeborder h-full"><span style="color: var(--c-green)" class="font-extrabold text-xs">DL</span></div>
                            <input type="number" id="dl_${proc.pid}" value="${s.dl}" placeholder="∞" class="w-16 bg-transparent text-themetext px-2 text-lg font-bold text-center outline-none h-full" ${s.blocked ? 'disabled' : ''}>
                            <div class="flex items-center justify-center bg-black/5 border-l border-themeborder h-full relative">
                                <select id="dl_unit_${proc.pid}" class="appearance-none bg-transparent pl-2 pr-6 outline-none text-xs font-bold cursor-pointer text-themetext w-full h-full z-10" ${s.blocked ? 'disabled' : ''}><option value="KB/s" class="bg-themecard text-themetext" ${s.dlUnit==='KB/s'?'selected':''}>KB/s</option><option value="MB/s" class="bg-themecard text-themetext" ${s.dlUnit==='MB/s'?'selected':''}>MB/s</option></select>
                                <div class="pointer-events-none absolute right-1.5 text-thememuted"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"></path></svg></div>
                            </div>
                        </div>
                        <div style="${inputOpacity}" class="flex items-center bg-black/5 border border-themeborder rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-[var(--c-blue)] transition-all h-10">
                            <div class="flex items-center justify-center bg-black/5 px-2.5 border-r border-themeborder h-full"><span style="color: var(--c-blue)" class="font-extrabold text-xs">UL</span></div>
                            <input type="number" id="ul_${proc.pid}" value="${s.ul}" placeholder="∞" class="w-16 bg-transparent text-themetext px-2 text-lg font-bold text-center outline-none h-full" ${s.blocked ? 'disabled' : ''}>
                            <div class="flex items-center justify-center bg-black/5 border-l border-themeborder h-full relative">
                                <select id="ul_unit_${proc.pid}" class="appearance-none bg-transparent pl-2 pr-6 outline-none text-xs font-bold cursor-pointer text-themetext w-full h-full z-10" ${s.blocked ? 'disabled' : ''}><option value="KB/s" class="bg-themecard text-themetext" ${s.ulUnit==='KB/s'?'selected':''}>KB/s</option><option value="MB/s" class="bg-themecard text-themetext" ${s.ulUnit==='MB/s'?'selected':''}>MB/s</option></select>
                                <div class="pointer-events-none absolute right-1.5 text-thememuted"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"></path></svg></div>
                            </div>
                        </div>
                    </div>
                </div>
            </td>
            <td class="px-5 py-4 text-center">
                <div class="flex flex-col items-center space-y-1.5">
                    <label class="relative inline-flex items-center cursor-pointer">
                      <input type="checkbox" id="toggle_${proc.pid}" class="sr-only peer" ${s.enabled?'checked':''} ${s.blocked?'disabled':''}>
                      <div class="w-10 h-5 bg-[var(--local-toggle)] rounded-full peer peer-checked:after:translate-x-[1.25rem] peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-themeborder after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[var(--local-toggle-checked)] border border-transparent"></div>
                    </label>
                    <span id="toggle_lbl_${proc.pid}" class="text-[10px] font-extrabold uppercase tracking-wider" style="${toggleTextStyle}">${toggleText}</span>
                </div>
            </td>
            <td class="px-5 py-4 text-center">
                <button id="block_${proc.pid}" style="background-color: var(--bg-main); color: var(--text-settings); border: 3px solid ${s.blocked?'var(--c-green)':'var(--c-red)'};" class="font-extrabold py-2.5 px-4 rounded-lg shadow-md transition-transform transform hover:scale-105 active:scale-95 text-xs w-28 flex justify-center items-center">
                    ${s.blocked?'<svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path></svg> Unblock':'<svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"></path></svg> Block'}
                </button>
            </td>
        `; tbody.appendChild(tr);

        const updateSet = () => {
            currentSettings[proc.pid] = { dl: document.getElementById(`dl_${proc.pid}`).value, ul: document.getElementById(`ul_${proc.pid}`).value, dlUnit: document.getElementById(`dl_unit_${proc.pid}`).value, ulUnit: document.getElementById(`ul_unit_${proc.pid}`).value, enabled: document.getElementById(`toggle_${proc.pid}`).checked, blocked: s.blocked };
        };
        ['dl_','ul_','dl_unit_','ul_unit_'].forEach(p => { document.getElementById(`${p}${proc.pid}`).addEventListener('input', updateSet); document.getElementById(`${p}${proc.pid}`).addEventListener('change', updateSet); });

        document.getElementById(`toggle_${proc.pid}`).addEventListener('change', (e) => {
            const isEnabled = e.target.checked; const iface = document.getElementById('interfaceSelect').value;
            if (isEnabled) {
                if (!iface) { e.target.checked = false; return showToast("Error", "Select Network Adapter!", true); }
                showConfirm("Apply Limit?", `Limiting Process: ${proc.name}\nDL: ${document.getElementById(`dl_${proc.pid}`).value||'∞'} ${document.getElementById(`dl_unit_${proc.pid}`).value}\nUL: ${document.getElementById(`ul_${proc.pid}`).value||'∞'} ${document.getElementById(`ul_unit_${proc.pid}`).value}\nAdapter: ${iface}`, "bg-[var(--c-active)] text-white border-none", "Enable Limit",
                    async () => {
                        updateSet(); showToast("Applying Limiter...");
                        try {
                            await window.api.applyLimit({ interface: iface, pid: proc.pid, downLimit: currentSettings[proc.pid].dl||0, upLimit: currentSettings[proc.pid].ul||0, dlUnit: currentSettings[proc.pid].dlUnit, ulUnit: currentSettings[proc.pid].ulUnit, action: 'enable' });
                            showToast("Success", `Limiter ON for ${proc.name}`);
                            if(currentSettings.autoSave) window.api.saveSettings(currentSettings);
                            renderTable(); 
                        } catch (err) { e.target.checked = false; showToast(`Failed`, err, true); }
                    }, () => { e.target.checked = false; }
                );
            } else {
                if(iface) {
                    showConfirm("Remove Limit?", `Are you sure you want to remove the speed limit for ${proc.name}?`, "bg-[var(--c-reset)] text-[var(--c-reset-text)] border-none", "Yes, Remove",
                        async () => {
                            showToast("Removing Limiter...");
                            window.api.applyLimit({ interface: iface, pid: proc.pid, action: 'disable' }).then(() => {
                                showToast("Removed", `Limiter OFF for ${proc.name}`);
                                renderTable();
                            });
                            updateSet(); if(currentSettings.autoSave) window.api.saveSettings(currentSettings);
                            renderTable();
                        },
                        () => { e.target.checked = true; } 
                    );
                } else {
                    updateSet(); if(currentSettings.autoSave) window.api.saveSettings(currentSettings);
                    renderTable(); 
                }
            }
        });

        document.getElementById(`block_${proc.pid}`).addEventListener('click', () => {
            const isBlk = !s.blocked;
            showConfirm(`${isBlk?'Block':'Unblock'} Connection?`, `Are you sure you want to ${isBlk?'block':'unblock'} all internet access for ${proc.name}?`, `bg-[${isBlk?'var(--c-red)':'var(--c-green)'}] text-white border-none`, `${isBlk?'Yes, Block It':'Yes, Unblock'}`,
                async () => {
                    currentSettings[proc.pid] = { ...currentSettings[proc.pid], blocked: isBlk };
                    if(currentSettings.autoSave) window.api.saveSettings(currentSettings);
                    showToast(`${isBlk?'Blocking':'Unblocking'}...`);
                    try {
                        await window.api.applyLimit({ interface: 'any', pid: proc.pid, action: isBlk?'block':'unblock' });
                        showToast("Success", `${proc.name} ${isBlk?'Blocked':'Unblocked'}`); renderTable(); 
                    } catch (err) { currentSettings[proc.pid].blocked = !isBlk; if(currentSettings.autoSave) window.api.saveSettings(currentSettings); showToast(`Failed`, err, true); }
                }
            );
        });
    });
}

async function loadProcesses() { processesData = await window.api.getProcesses(); renderTable(); }
async function loadInterfaces() {
    const sel = document.getElementById('interfaceSelect');
    const fwSel = document.getElementById('advIface'); 
    const ifaces = await window.api.getInterfaces();
    
    sel.innerHTML = '<option value="" class="bg-themecard text-themetext" disabled>Select Adapter</option>';
    if (fwSel) fwSel.innerHTML = '<option value="any" class="bg-themebg text-themetext">Any Interface</option>';
    
    ifaces.forEach(i => { 
        const o = document.createElement('option'); o.value = i.name; o.text = `${i.name} (${i.ip})`; o.className = "bg-themecard text-themetext"; 
        sel.appendChild(o);
        if (fwSel) {
            const o2 = document.createElement('option'); o2.value = i.name; o2.text = i.name; o2.className = "bg-themebg text-themetext"; 
            fwSel.appendChild(o2);
        }
    });
    
    if (currentSettings.lastInterface && ifaces.find(i => i.name === currentSettings.lastInterface)) {
        sel.value = currentSettings.lastInterface;
    } else if (ifaces.length > 0) {
        sel.value = ifaces[0].name;
    }
    const adpName = document.getElementById('globalAdapterName');
    if(adpName) adpName.innerText = `(${sel.value})`;
}

function setupSettingsModal() {
    const m = document.getElementById('settingsModal'); const b = document.getElementById('settingsBox');
    document.getElementById('settingsBtn').addEventListener('click', () => { m.classList.remove('hidden'); m.classList.add('flex'); setTimeout(() => { m.classList.remove('opacity-0'); b.classList.remove('scale-95'); }, 10); });
    const cls = () => { m.classList.add('opacity-0'); b.classList.add('scale-95'); setTimeout(() => { m.classList.add('hidden'); m.classList.remove('flex'); }, 200); };
    document.getElementById('closeSettingsBtn').addEventListener('click', cls); m.addEventListener('click', (e) => { if(e.target===m) cls(); });

    document.getElementById('themeSelect').addEventListener('change', (e) => { 
        const newTheme = e.target.value;
        showConfirm("Reload Required", "The theme has been changed. The application must reload to fully apply the new theme.", "bg-themecard border-[3px] border-[var(--c-red)] text-[var(--c-red)] hover:bg-[var(--c-red)] hover:text-[var(--c-red-text)]", "Reload Now", 
            () => { 
                currentSettings.theme = newTheme; 
                localStorage.setItem('du-limiter-theme', newTheme);
                window.api.saveSettings(currentSettings); 
                location.reload(); 
            }, 
            () => { 
                e.target.value = currentSettings.theme;
            }
        );
    });
    document.getElementById('fontSizeSelect').addEventListener('change', (e) => { 
        currentSettings.fontSize = e.target.value; 
        document.documentElement.style.fontSize = FONT_SIZES[e.target.value] || '16px'; 
        window.api.saveSettings(currentSettings); 
    });
    document.getElementById('toggleGlobalGraph').addEventListener('change', (e) => { currentSettings.hideGraphs = !e.target.checked; document.getElementById('globalGraphContainer').style.display = currentSettings.hideGraphs ? 'none' : 'flex'; window.api.saveSettings(currentSettings); });
    document.getElementById('toggleAutoSave').addEventListener('change', (e) => { currentSettings.autoSave = e.target.checked; document.getElementById('saveGlobalBtn').style.display = currentSettings.autoSave ? 'none' : 'flex'; window.api.saveSettings(currentSettings); });
    document.getElementById('refreshIntervalSelect').addEventListener('change', (e) => { currentSettings.refreshInterval = e.target.value; window.api.saveSettings(currentSettings); setupLiveSpeedInterval(); });

    document.getElementById('purgeSettingsBtn').addEventListener('click', () => {
        cls(); 
        showConfirm("Purge All Settings?", "WARNING: This will permanently remove all injected speed limits, blocks, and permanently delete your config file.\n\n(Note: System UFW Firewall state will remain completely unaffected)\n\nThe app will restart after purging.", "bg-themecard border-[3px] border-[var(--c-red)] text-[var(--c-red)] hover:bg-[var(--c-red)] hover:text-[var(--c-red-text)]", "Purge Everything",
            async () => {
                showToast("Purging...", "Cleaning system rules and wiping config.");
                const iface = document.getElementById('interfaceSelect').value || 'eth0';
                const pidsToReset = Object.keys(currentSettings).filter(pid => currentSettings[pid].enabled || currentSettings[pid].blocked).join(" ");
                
                if (pidsToReset.trim() !== "") {
                    try { await window.api.applyLimit({ interface: iface, pid: pidsToReset, action: 'reset_all' }); } catch(e){}
                }
                
                await window.api.purgeSettings(); 
                localStorage.removeItem('du-limiter-theme');
                location.reload(); 
            }
        );
    });
}

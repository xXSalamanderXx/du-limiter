'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// Re-registering after a page reload must not stack duplicate listeners.
function listen(channel, callback) {
    ipcRenderer.removeAllListeners(channel);
    ipcRenderer.on(channel, (_e, ...args) => callback(...args));
}

async function applyLimits(jobs) {
    const res = await ipcRenderer.invoke('apply-limits', jobs);
    if (!res.success) throw res.stderr || 'Unknown error';
    return res;
}

contextBridge.exposeInMainWorld('api', {
    getAppInfo: () => ipcRenderer.invoke('app-info'),
    getInterfaces: () => ipcRenderer.invoke('get-interfaces'),
    getNetworkStats: (iface) => ipcRenderer.invoke('get-network-stats', iface),
    getProcesses: () => ipcRenderer.invoke('get-processes'),
    checkUfw: () => ipcRenderer.invoke('check-ufw'),
    loadSettings: () => ipcRenderer.invoke('load-settings'),
    saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
    purgeSettings: () => ipcRenderer.invoke('purge-settings'),
    applyLimit: (job) => applyLimits([job]),
    applyLimits,
    runUfw: (commands) => ipcRenderer.invoke('run-ufw', commands),
    reorderUfw: (before, after) => ipcRenderer.invoke('reorder-ufw', before, after),
    ufwStatus: () => ipcRenderer.invoke('ufw-status'),
    startFirewallLog: () => ipcRenderer.invoke('start-fw-log'),
    stopFirewallLog: () => ipcRenderer.invoke('stop-fw-log'),
    onFirewallLog: (callback) => listen('fw-log', callback),
    onFirewallLogEnded: (callback) => listen('fw-log-ended', callback),
    openLink: (key) => ipcRenderer.invoke('open-link', key),
    checkDependencies: () => ipcRenderer.invoke('check-dependencies'),
    copyText: (text) => ipcRenderer.invoke('copy-text', text),
    restartApp: () => ipcRenderer.invoke('restart-app'),
    setCloseBehavior: (value) => ipcRenderer.invoke('set-close-behavior', value),
    exportFirewall: (fromLoaded) => ipcRenderer.invoke('export-firewall', fromLoaded),
    checkUpdates: () => ipcRenderer.invoke('check-updates'),
    getReleaseNotes: (since) => ipcRenderer.invoke('release-notes', since),
    onOpenUpdateCheck: (callback) => listen('open-update-check', callback),
    onOpenWhatsNew: (callback) => listen('open-whats-new', callback),
    exportConfig: () => ipcRenderer.invoke('export-config'),
    importConfig: () => ipcRenderer.invoke('import-config'),
    onCloseBehaviorChanged: (callback) => listen('close-behavior-changed', callback),
    onConfigImported: (callback) => listen('config-imported', callback),
    onOpenSupportModal: (callback) => listen('open-support-modal', callback)
});

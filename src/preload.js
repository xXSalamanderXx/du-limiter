'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// Re-registering after a page reload must not stack duplicate listeners.
function listen(channel, callback) {
    ipcRenderer.removeAllListeners(channel);
    ipcRenderer.on(channel, () => callback());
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
    ufwStatus: () => ipcRenderer.invoke('ufw-status'),
    openLink: (key) => ipcRenderer.invoke('open-link', key),
    onConfigImported: (callback) => listen('config-imported', callback),
    onOpenSupportModal: (callback) => listen('open-support-modal', callback)
});

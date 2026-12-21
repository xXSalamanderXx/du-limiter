const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
    getInterfaces: () => ipcRenderer.invoke('get-interfaces'),
    getNetworkStats: (iface) => ipcRenderer.invoke('get-network-stats', iface),
    getProcesses: () => ipcRenderer.invoke('get-processes'),
    checkUfw: () => ipcRenderer.invoke('check-ufw'),
    loadSettings: () => ipcRenderer.invoke('load-settings'),
    saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
    purgeSettings: () => ipcRenderer.invoke('purge-settings'),
    applyLimit: (data) => ipcRenderer.invoke('apply-limit', data),
    execPrivileged: (cmd) => ipcRenderer.invoke('exec-privileged', cmd),
    openUrl: (url) => ipcRenderer.invoke('open-url', url),
    onConfigImported: (callback) => ipcRenderer.on('config-imported', callback),
    onOpenSupportModal: (callback) => ipcRenderer.on('open-support-modal', callback)
});

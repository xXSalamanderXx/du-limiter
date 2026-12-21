const { app, BrowserWindow, ipcMain, Menu, dialog, shell } = require('electron');
const path = require('path');
const os = require('os');
const fs = require('fs');
const { exec } = require('child_process');

let mainWindow;
const configDir = path.join(app.getPath('home'), '.config', 'du-limiter');
const configFile = path.join(configDir, 'config.json');
const backendDest = path.join(configDir, 'backend.sh'); 

if (!fs.existsSync(configDir)) fs.mkdirSync(configDir, { recursive: true });

function extractBackendScript() {
    const backendSource = path.join(__dirname, 'backend.sh');
    try {
        fs.copyFileSync(backendSource, backendDest);
        fs.chmodSync(backendDest, '755'); 
    } catch (err) { console.error("Failed to extract backend.sh:", err); }
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1350, height: 950, title: 'DU Speed Limiter & Firewall',
        icon: path.join(__dirname, 'DULimiter.png'),
        show: false, 
        backgroundColor: '#18181b', 
        webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true }
    });
    
    mainWindow.loadFile('index.html');

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    const template = [
        {
            label: '📁 File',
            submenu: [
                { 
                    label: '📤 Export Settings', 
                    click: async () => {
                        const { filePath } = await dialog.showSaveDialog(mainWindow, {
                            title: 'Export DU Limiter Settings',
                            defaultPath: path.join(app.getPath('downloads'), 'du-limiter-config.json'),
                            filters: [{ name: 'JSON Files', extensions: ['json'] }]
                        });
                        if (filePath && fs.existsSync(configFile)) {
                            fs.copyFileSync(configFile, filePath);
                            dialog.showMessageBox(mainWindow, { type: 'info', title: 'Success', message: 'Settings exported successfully.' });
                        }
                    } 
                },
                { 
                    label: '📥 Import Settings', 
                    click: async () => {
                        const { filePaths } = await dialog.showOpenDialog(mainWindow, {
                            title: 'Import DU Limiter Settings',
                            filters: [{ name: 'JSON Files', extensions: ['json'] }],
                            properties: ['openFile']
                        });
                        if (filePaths && filePaths.length > 0) {
                            fs.copyFileSync(filePaths[0], configFile);
                            mainWindow.webContents.send('config-imported');
                        }
                    } 
                },
                { type: 'separator' },
                { label: '❌ Quit', role: 'quit' }
            ]
        },
        {
            label: 'ℹ️ Help',
            submenu: [
                { 
                    label: '❤️ Support', 
                    click: () => mainWindow.webContents.send('open-support-modal')
                },
                { type: 'separator' },
                { 
                    label: '📖 How to Use', 
                    click: () => {
                        dialog.showMessageBox(mainWindow, {
                            type: 'info', title: 'How to Use',
                            message: "LIMITS TAB:\nSelect an adapter, set up/down limits, and toggle active.\n\nFIREWALL TAB:\nManage global UFW rules, default routing policies, and quickly block complete adapters or local subnets.\n\nNOTE: System firewall modifications natively require root authentication via pkexec."
                        });
                    } 
                },
                { 
                    label: '💡 About', 
                    click: () => dialog.showMessageBox(mainWindow, { 
                        type: 'info', 
                        title: 'About DU Speed Limiter', 
                        message: `DU Speed Limiter\nVersion: ${app.getVersion()}\n\nAdvanced, visual network shaping & firewall management for Linux.\nCreated By xXSalamanderXx 👨‍💻\n\n⚠️ DISCLAIMER:\nThis application integrates directly with kernel routing (tc, cgroups, ufw). The creator is not liable for unintended network disruptions.` 
                    }) 
                }
            ]
        }
    ];
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
    extractBackendScript(); createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

ipcMain.handle('get-interfaces', () => {
    const interfaces = os.networkInterfaces(); const result = [];
    for (const name of Object.keys(interfaces)) {
        if (name !== 'lo') result.push({ name: name, ip: interfaces[name].find(i => i.family === 'IPv4')?.address || 'No IPv4' });
    }
    return result;
});

ipcMain.handle('get-network-stats', async (event, iface) => {
    try {
        const rx = fs.readFileSync(path.join('/sys/class/net', iface, 'statistics', 'rx_bytes'), 'utf8');
        const tx = fs.readFileSync(path.join('/sys/class/net', iface, 'statistics', 'tx_bytes'), 'utf8');
        return { rx: parseInt(rx.trim()), tx: parseInt(tx.trim()) };
    } catch (e) { return null; }
});

ipcMain.handle('get-processes', async () => {
    return new Promise((resolve) => {
        exec('ps -eo pid,comm,%mem --sort=-%mem | head -n 50', (error, stdout) => {
            if (error) { resolve([]); return; }
            resolve(stdout.trim().split('\n').slice(1).map(line => {
                const parts = line.trim().split(/\s+/);
                return { pid: parts[0], name: parts.slice(1, -1).join(' ') || parts[1] };
            }).filter(p => p.name && p.name !== 'COMMAND'));
        });
    });
});

ipcMain.handle('check-ufw', async () => {
    return new Promise((resolve) => {
        exec('export PATH=$PATH:/usr/sbin:/sbin:/usr/local/sbin && command -v ufw', (error, stdout) => {
            resolve(!error && stdout.trim().length > 0);
        });
    });
});

ipcMain.handle('load-settings', () => fs.existsSync(configFile) ? JSON.parse(fs.readFileSync(configFile, 'utf8')) : {});
ipcMain.handle('save-settings', (e, s) => { fs.writeFileSync(configFile, JSON.stringify(s, null, 2)); return true; });
ipcMain.handle('purge-settings', () => { if (fs.existsSync(configFile)) fs.unlinkSync(configFile); return true; });

ipcMain.handle('apply-limit', async (event, data) => {
    return new Promise((resolve, reject) => {
        const down = data.downLimit || "0";
        const up = data.upLimit || "0";
        const dlUnit = data.dlUnit || "KB/s";
        const ulUnit = data.ulUnit || "KB/s";
        
        const command = `pkexec bash "${backendDest}" "${data.interface}" "${data.pid}" "${down}" "${up}" "${dlUnit}" "${ulUnit}" "${data.action}"`;
        exec(command, (error, stdout, stderr) => {
            if (error) { reject(stderr || error.message); return; }
            resolve({ success: true, stdout });
        });
    });
});

ipcMain.handle('exec-privileged', async (event, commandStr) => {
    return new Promise((resolve) => {
        exec(`pkexec bash -c "export PATH=\\$PATH:/usr/sbin:/sbin:/usr/local/sbin && ${commandStr}"`, (error, stdout, stderr) => {
            resolve({ success: !error, stdout, stderr: stderr || (error ? error.message : '') });
        });
    });
});

ipcMain.handle('open-url', async (event, url) => { shell.openExternal(url); });

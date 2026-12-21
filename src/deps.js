'use strict';

// Startup check for the system tools and kernel features DU Limiter needs, with the
// commands to install whatever is missing on the user's distribution.

const fs = require('fs');
const os = require('os');
const path = require('path');

const BIN_DIRS = ['/usr/local/sbin', '/usr/local/bin', '/usr/sbin', '/usr/bin', '/sbin', '/bin'];

// Package names per package manager.
const TOOLS = [
    { id: 'pkexec', bin: 'pkexec', name: 'pkexec (polkit)', purpose: 'Asks for your password before changing system settings', required: true,
        pkg: { apt: 'pkexec', dnf: 'polkit', pacman: 'polkit', zypper: 'polkit' } },
    { id: 'tc', bin: 'tc', name: 'tc (iproute2)', purpose: 'Applies the speed limits', required: true,
        pkg: { apt: 'iproute2', dnf: 'iproute-tc', pacman: 'iproute2', zypper: 'iproute2' } },
    { id: 'iptables', bin: 'iptables', name: 'iptables', purpose: 'Marks and blocks the traffic of limited processes', required: true,
        pkg: { apt: 'iptables', dnf: 'iptables-nft', pacman: 'iptables', zypper: 'iptables' } },
    { id: 'ps', bin: 'ps', name: 'ps (procps)', purpose: 'Lists running processes', required: true,
        pkg: { apt: 'procps', dnf: 'procps-ng', pacman: 'procps-ng', zypper: 'procps' } },
    { id: 'ufw', bin: 'ufw', name: 'UFW firewall', purpose: 'Needed for the System Firewall tab only', required: false,
        pkg: { apt: 'ufw', dnf: 'ufw', pacman: 'ufw', zypper: 'ufw' } }
];

const KERNEL_MODULES = ['ifb', 'sch_htb', 'sch_ingress', 'cls_fw', 'cls_matchall', 'act_mirred', 'act_connmark', 'xt_cgroup', 'xt_connmark', 'xt_mark'];

const INSTALL = {
    apt: (pkgs) => `sudo apt update && sudo apt install -y ${pkgs.join(' ')}`,
    dnf: (pkgs) => `sudo dnf install -y ${pkgs.join(' ')}`,
    pacman: (pkgs) => `sudo pacman -S --needed ${pkgs.join(' ')}`,
    zypper: (pkgs) => `sudo zypper install -y ${pkgs.join(' ')}`
};

function findBinary(name) {
    return BIN_DIRS.some((dir) => {
        try { fs.accessSync(path.join(dir, name), fs.constants.X_OK); return true; } catch (_) { return false; }
    });
}

function readOsRelease() {
    for (const file of ['/etc/os-release', '/usr/lib/os-release']) {
        try {
            const info = {};
            for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
                const m = line.match(/^([A-Z_]+)=(.*)$/);
                if (m) info[m[1]] = m[2].replace(/^["']|["']$/g, '');
            }
            return info;
        } catch (_) { /* try next */ }
    }
    return {};
}

function detectDistro() {
    const info = readOsRelease();
    const ids = `${info.ID || ''} ${info.ID_LIKE || ''}`.toLowerCase().split(/\s+/).filter(Boolean);
    let pm = null;
    if (ids.some(i => ['debian', 'ubuntu', 'linuxmint', 'pop', 'elementary', 'zorin', 'kali', 'raspbian'].includes(i))) pm = 'apt';
    else if (ids.some(i => ['fedora', 'rhel', 'centos', 'rocky', 'almalinux', 'nobara'].includes(i))) pm = 'dnf';
    else if (ids.some(i => ['arch', 'manjaro', 'endeavouros', 'garuda', 'cachyos'].includes(i))) pm = 'pacman';
    else if (ids.some(i => i.startsWith('opensuse') || i === 'suse' || i === 'sles')) pm = 'zypper';
    // Unknown distribution: go by the package manager that is installed.
    if (!pm) pm = ['apt', 'dnf', 'pacman', 'zypper'].find(findBinary) || null;
    const isUbuntu = ids.includes('ubuntu');
    return { id: info.ID || 'linux', name: info.PRETTY_NAME || info.NAME || 'Linux', pm, isUbuntu };
}

/** Kernel modules that are neither loaded, built in, nor installed. Unknown (unreadable) = none. */
function missingKernelModules() {
    const release = os.release();
    let index = '';
    try {
        index = fs.readFileSync(`/lib/modules/${release}/modules.dep`, 'utf8');
        try { index += fs.readFileSync(`/lib/modules/${release}/modules.builtin`, 'utf8'); } catch (_) { /* optional */ }
    } catch (_) {
        return [];
    }
    return KERNEL_MODULES.filter((mod) => {
        if (fs.existsSync(`/sys/module/${mod}`)) return false;
        return !new RegExp(`/${mod}\\.ko(\\.[a-z]+)?(:|\\s|$)`, 'm').test(index);
    });
}

function checkDependencies() {
    const distro = detectDistro();
    const items = TOOLS.map(t => ({
        id: t.id, name: t.name, purpose: t.purpose, required: t.required,
        ok: findBinary(t.bin),
        pkg: distro.pm ? t.pkg[distro.pm] : null
    }));

    const steps = [];
    const missingPkgs = items.filter(i => !i.ok);
    if (missingPkgs.length) {
        if (distro.pm) {
            steps.push({
                title: `Install the missing packages (${distro.name})`,
                command: INSTALL[distro.pm]([...new Set(missingPkgs.map(i => i.pkg))])
            });
        } else {
            steps.push({
                title: 'Install these packages with your package manager',
                text: missingPkgs.map(i => `${i.name}: ${TOOLS.find(t => t.id === i.id).pkg.apt} (Debian/Ubuntu name)`).join('\n')
            });
        }
    }

    const cgroupV2 = fs.existsSync('/sys/fs/cgroup/cgroup.controllers');
    items.push({ id: 'cgroup2', name: 'cgroup v2', purpose: 'Groups each limited process so its traffic can be found', required: true, ok: cgroupV2 });
    if (!cgroupV2) {
        steps.push({
            title: 'Enable cgroup v2: add this to GRUB_CMDLINE_LINUX in /etc/default/grub, update GRUB, then reboot',
            command: 'systemd.unified_cgroup_hierarchy=1'
        });
        steps.push({
            title: 'Update GRUB (then reboot instead of only restarting DU Limiter)',
            command: distro.pm === 'dnf' || distro.pm === 'zypper' ? 'sudo grub2-mkconfig -o /boot/grub2/grub.cfg' : 'sudo update-grub'
        });
    }

    const missingMods = missingKernelModules();
    items.push({ id: 'kernel', name: 'Kernel traffic-shaping modules', purpose: missingMods.length ? `Missing: ${missingMods.join(', ')}` : 'ifb, htb, xt_cgroup and friends', required: true, ok: missingMods.length === 0 });
    if (missingMods.length) {
        let command = null;
        if (distro.isUbuntu) command = 'sudo apt install -y linux-modules-extra-$(uname -r)';
        else if (distro.pm === 'dnf') command = 'sudo dnf install -y kernel-modules-extra';
        steps.push(command
            ? { title: 'Install the extra kernel modules', command }
            : { title: 'Your kernel is missing traffic-shaping modules', text: `Install your distribution's standard kernel (missing: ${missingMods.join(', ')}). A reboot may be needed.` });
    }

    return {
        distro,
        items,
        steps,
        missingRequired: items.filter(i => i.required && !i.ok).map(i => i.id),
        missingOptional: items.filter(i => !i.required && !i.ok).map(i => i.id)
    };
}

module.exports = { checkDependencies, findBinary };

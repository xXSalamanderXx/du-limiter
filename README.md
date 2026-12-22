<div align="center">

<img src="src/assets/icon.png" width="128" alt="DU Limiter icon">

# DU Limiter

**A modern, visual network speed limiter and firewall manager for Linux.**

Limit the download/upload speed of individual programs, cut a program off from the internet
with one click, and manage your UFW firewall without touching the terminal.

[![Build & Release](https://github.com/xXSalamanderXx/du-limiter/actions/workflows/build.yml/badge.svg)](https://github.com/xXSalamanderXx/du-limiter/actions/workflows/build.yml)
[![Latest release](https://img.shields.io/github/v/release/xXSalamanderXx/du-limiter)](https://github.com/xXSalamanderXx/du-limiter/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[Download](https://github.com/xXSalamanderXx/du-limiter/releases/latest) ·
[Report a bug](https://github.com/xXSalamanderXx/du-limiter/issues) ·
[Made by xXSalamanderXx](https://github.com/xXSalamanderXx) ·
[Support ❤️](https://buymeacoffee.com/SinZZzz)

</div>

---

## Features

- **Per-process speed limits**: set download and upload limits (KB/s or MB/s) for any running program.
- **Per-process blocking**: block all internet access (IPv4 and IPv6) for a program with one click.
- **UFW firewall manager**: turn the firewall on/off, set default policies, add custom rules, and use
  one-click **Allow / Block** cards for LAN, SMB file sharing, SSH, Plex/Jellyfin, Docker, remote desktop,
  printer sharing, Steam Remote Play, web servers and KDE Connect.
- **Rule order tools**: drag rules or use the arrows to reorder them, see which quick card added a rule, and let
  **Fix Rules** repair block rules that are bypassed and remove rules that aren't needed.
- **Live firewall log**: watch blocked and allowed connections as they happen, with search and filters.
- **Built-in help**: click any **i** button for a plain-English explanation and the recommended setting.
- **Live traffic graph** for the selected network adapter.
- **System tray**: closing the window can minimise DU Limiter to the system tray (asks once, with a
  *Don't ask again* box; change it any time in **Settings → When Closing the Window**). The tray menu has
  *Open DU Limiter*, *Check for Updates*, *About*, *Support Me ❤️* and *Quit*.
- **Dependency check**: on startup DU Limiter checks for the tools it needs and, if any are missing, shows
  copy & paste install commands for your distro (apt, dnf, pacman, zypper) and a **Restart DU Limiter** button.
- **Backup & restore**: export/import everything (app settings, themes, process limits **and** UFW
  firewall rules, default policies and on/off state) from **Settings → Backup & Restore** or the **File** menu.
- **Firewall-only backup**: export just your firewall (rules, order, labels, defaults, on/off) and restore it later.
- **Firewall shield**: see at a glance whether you are exposed, protected or in full lockdown.
- **Update check and Changelog**: read what changed in the last 10 versions inside the app, or see the notes of a new version before downloading it.
- 18 colour themes, each with distinct colours for every stat and graph line; adjustable font size.
- Works fully offline: no CDN, no telemetry.

## Install (users)

1. Download `DU-Limiter-<version>-x86_64.AppImage` from the
   [latest release](https://github.com/xXSalamanderXx/du-limiter/releases/latest).
2. Make it executable and run it:
   ```bash
   chmod +x DU-Limiter-*-x86_64.AppImage
   ./DU-Limiter-*-x86_64.AppImage
   ```

### System requirements

| Needed for | Package (Debian/Ubuntu name) |
|---|---|
| Running the AppImage | `libfuse2` (Ubuntu 24.04+: `libfuse2t64`) |
| Admin password prompt | `polkit` / `pkexec` (installed on almost every desktop) |
| Speed limits & blocking | `iproute2` (`tc`, `ip`), `iptables`, a kernel with **cgroup v2** (default on all current distros) |
| Firewall tab | `ufw` |

```bash
sudo apt install ufw iproute2 iptables libfuse2t64   # Debian 13 / Ubuntu 24.04+
```

Every change to the system (limits, blocks, firewall rules) asks for your password through `pkexec`.
Limits and blocks are kernel state, so they are cleared on reboot, and they belong to one running
program: set them again after restarting the program or the computer. **Re-Apply** sends all active limits to the
system again, e.g. after editing the numbers, switching adapter or reconnecting Wi-Fi/VPN.

## Build it yourself

You need **git** and **Node.js 20 or newer** (`node -v`).

```bash
git clone https://github.com/xXSalamanderXx/du-limiter.git
cd du-limiter
npm ci              # install the exact dependency versions from package-lock.json
npm start           # run the app from source (for development)
npm run dist        # build the AppImage → dist/DU-Limiter-<version>-x86_64.AppImage
```

That's it: `npm run dist` compiles the CSS, bundles the font, and packages the AppImage.

## Releasing a new version

Repo owner? Releasing is one command. See [more-info.md](more-info.md) for the full steps. What changed in each version is in [CHANGELOG.md](CHANGELOG.md).

## Troubleshooting

**Blank/white window.** DU Limiter no longer loads anything from the internet at startup, which was
the cause of the blank window on first launch in older versions. If your graphics driver still
causes trouble, the app switches to software rendering by itself after a GPU crash. You can also
force it:
```bash
DU_LIMITER_DISABLE_GPU=1 ./DU-Limiter-*-x86_64.AppImage
```
To turn hardware acceleration back on after an automatic fallback, delete `~/.config/du-limiter/disable-gpu`.

**"Authentication was cancelled" / nothing happens.** A polkit authentication agent must be running
(every desktop environment ships one).

**Download limits don't work.** The kernel needs the `ifb` module (`sudo modprobe ifb`). It's included
in all standard distro kernels.

**No tray icon (GNOME).** GNOME only shows tray icons with the *AppIndicator and KStatusNotifierItem
Support* extension (Ubuntu ships it enabled). Without it, a minimised DU Limiter is still running:
launch it again from your app menu and the window comes back.

**Firewall rules skipped on export.** Rules whose comment contains an apostrophe can't be restored automatically and
are listed when you export.

**AppImage won't start.** Install `libfuse2` (see the requirements above), or run it with `--appimage-extract-and-run`.

## How it works

- The chosen process (and its child processes) is moved into its own **cgroup v2** group.
- `iptables`/`ip6tables` mark that cgroup's packets and save the mark on the connection (`CONNMARK`).
- **Upload** is shaped with an `tc` HTB class on the network adapter.
- **Download** is shaped by redirecting the adapter's incoming traffic through an IFB device
  (`duifb0`), where the connection mark picks the right HTB class.
- **Blocking** drops the cgroup's outgoing traffic in a dedicated `DU_LIMITER_BLOCK` chain.
- When the last limit is removed, the adapter's original queueing setup is restored.

All privileged work happens in [`src/backend.sh`](src/backend.sh), which the app runs through `pkexec`.
Firewall commands from the UI are checked against a strict allow-list before they run as root.

## Project layout

```
src/
  main.js         Electron main process: window, tray, menu, IPC, pkexec calls, export/import
  deps.js         Startup dependency check + per-distro install commands
  rules.js        Firewall rule parser, order checks and fixes
  markdown.js     Shows release notes
  fwlog.js        Live firewall log stream (journalctl / ufw.log through pkexec)
  preload.js      Safe bridge between the UI and the main process
  renderer.js     UI logic (process table, firewall tab, settings)
  themes.js       Colour themes
  guide.js        Help texts for the "i" buttons + the one-click firewall cards
  index.html      UI markup
  backend.sh      Root helper: cgroups, iptables, tc
  styles/input.css  Tailwind source (compiled to styles/app.css at build time)
  assets/         Icons and images
scripts/build-assets.js   Builds CSS + copies the font (runs automatically)
.github/workflows/        CI build + automated releases
```

## License

[MIT](LICENSE) © [xXSalamanderXx](https://github.com/xXSalamanderXx). See the [Disclaimer](#️-disclaimer) below.

## ⚠️ Disclaimer

DU Limiter makes **system-level changes with root privileges**. Among other things it:

- adds, changes and deletes **iptables / ip6tables / nftables** rules and chains
  (on modern distributions `iptables` is a front end to **nftables**, so these rules live in your nftables ruleset);
- enables, disables, resets and edits the **UFW** firewall and its rules and default policies;
- replaces the **traffic-control (tc) queueing disciplines** on your network adapters and creates an IFB network device;
- moves processes between **cgroups**;
- loads kernel modules when needed (for example `ifb`).

These changes can interact with other firewalls, VPNs, container tools (Docker, Podman, Kubernetes),
network managers or your own custom rules. They can block network access, including **remote access such as SSH**,
change how traffic is routed or shaped, or otherwise change how your system behaves.

**This software is provided "as is", without warranty of any kind** (see the [MIT License](LICENSE)).
By using DU Limiter you accept full responsibility for any changes it makes to your system.
The author, xXSalamanderXx, and any contributors are **not responsible or liable for any damage, data loss,
loss of connectivity, security issues, or other unexpected system changes or consequences** resulting from its use or misuse.

Review what an action will do before confirming it, keep a backup of your firewall configuration
(for example `sudo nft list ruleset > nft-backup.conf` and `sudo ufw status numbered`), and avoid
using it on remote machines where losing network access would lock you out.

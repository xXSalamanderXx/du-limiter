# Changelog

All notable changes to DU Limiter are listed here. Each release on GitHub uses its section from this file
as the release notes.

## [Unreleased]

## [1.1.0] - 2026-12-21

### ✨ Highlights

- 🖥️ **System tray support**: DU Limiter can keep running in the background while its window is closed.
- 🧩 **Dependency checker**: missing system tools are detected on startup, with copy & paste install commands.
- 💾 **Full backup & restore**: export and import *everything*, including your UFW firewall rules.
- 🎨 **Clearer themes**: every stat and graph line now has its own colour in all 18 themes.

### 🆕 New

#### System tray & close behaviour
- Closing the window now asks whether to **Minimise to Tray** or **Quit**, with a **Don't ask again** tick box.
- New setting **Settings → When Closing the Window**: *Ask Every Time*, *Minimise to Tray* or *Quit DU Limiter*.
- New **tray icon menu**:
  - Open DU Limiter
  - Check for Updates
  - About
  - Support Me ❤️
  - Quit DU Limiter
- Launching DU Limiter again while it's in the tray brings the window back (handy on desktops without tray icons).

#### Dependency checker
- On startup DU Limiter checks for `pkexec`, `tc`, `iptables`, `ps`, `ufw`, cgroup v2 and the kernel traffic-shaping modules.
- If something is missing you get a clear ✓ / ✗ list and **copy & paste install commands** for your distro
  (Debian/Ubuntu, Fedora, Arch, openSUSE), each with a **Copy** button.
- A **Restart DU Limiter** button restarts the app once you've installed everything.
- UFW is treated as optional (only the Firewall tab needs it) and can be dismissed for good.
- The Firewall tab's "UFW not installed" panel now shows the right install command for your distro.

#### Backup & restore
- **Settings → Backup & Restore** (and **File → Export/Import Configuration**) now saves:
  - app settings, theme and font size
  - process speed limits and blocks
  - **UFW firewall rules, default policies and on/off state**
- When importing, choose how to handle the firewall:
  - **Replace Firewall**: resets UFW (your old rules are backed up in `/etc/ufw`) and restores the file's setup
  - **Add Missing Rules**: keeps your firewall and only adds rules you don't have yet
  - **App Settings Only**: leaves the firewall untouched
- Configuration files exported from v1.0.0 can still be imported.

#### Updates
- **Check for Updates** now asks GitHub for the latest release and tells you whether a newer version is available.

### 🎨 Improved

- **Themes**: *Blocked*, *Limited*, *Active Rules*, the *Live Traffic* indicator, *download* and *upload* each have
  their own colour in every theme. Themes like **Jedi**, **Dark Side**, **Star Trek**, **Doctor Who**,
  **Pure Black** and **Pure White** no longer reuse one colour for everything.
- Button text automatically switches between black and white so it stays readable on bright colours
  (e.g. neon yellow).
- The **How to Use** guide covers the system tray and backup features.

### 📝 Notes

- Rule comments and rules that use quoted UFW application profiles (e.g. `'Apache Full'`) can't be restored
  automatically. They are listed when you export.
- On GNOME, tray icons need the *AppIndicator and KStatusNotifierItem Support* extension (enabled by default on Ubuntu).

## [1.0.0] - 2026-12-21

### ✨ First open-source release

- 🚀 Fixed the **blank / white window** on first launch: the interface no longer downloads anything at startup.
  It also recovers from a failed load and switches to software rendering after a GPU crash.
- 🔒 Security hardening: root commands are validated, nothing is passed through a shell, and the UI runs sandboxed.
- ⚡ Rewritten speed limiter backend: reliable per-process **download and upload** limits, plus IPv4 + IPv6 blocking.
- 🧠 Fixed memory leaks and high idle CPU use (the graph no longer redraws 60 times a second).
- 🎨 Themes apply instantly without a restart.
- 🔗 Links to GitHub, bug reports and releases inside the app.
- 📦 Automated AppImage builds and releases with GitHub Actions.

[Unreleased]: https://github.com/xXSalamanderXx/du-limiter/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/xXSalamanderXx/du-limiter/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/xXSalamanderXx/du-limiter/releases/tag/v1.0.0

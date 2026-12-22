# Changelog

All notable changes to DU Limiter are listed here. Each release on GitHub uses its section from this file
as the release notes.

## [Unreleased]

## [1.7.1] - 2026-12-22

### 🎨 Improved

- **Fix Rules** is shorter: each fix says whether it will change your connections, and what exactly.
- The adapter dropdowns are wider. Names that still don't fit end in "..." in every dropdown, and hovering shows the full name.

## [1.7.0] - 2026-12-22

### ✨ Highlights

- 🧠 **Smarter quick cards**: the app now sorts out how the cards affect each other, so you don't have to.
- 🌐 **LAN includes the rest**: with the LAN card allowed, cards it already covers turn grey and say *Already enabled with LAN card*.
- ⚠️ **Clear warnings** on *Delete All Rules* and *Factory Reset*.

### 🎨 Improved

#### Quick cards
- Allowing **Local Network (LAN)** already includes File Sharing, Plex / Jellyfin, Remote Desktop, Printer Sharing, Steam Remote Play and KDE Connect. Their own rules are removed when you allow LAN, so you no longer get redundant rules.
  - If you block LAN later, press **Allow** on the services you still want.
- **SSH** and **Web Server** stay separate, because those cards open them to everyone and not only to your local network.
- You can block one service while the rest of your network stays allowed, e.g. LAN on but Remote Desktop blocked.

#### Buttons
- **Fix Rules** has a repair icon. **Delete All Rules** and **Factory Reset** have a warning icon and say that they cannot be undone.
- *Custom Rule* is now called **Create Custom Firewall Rule**.

### 🐛 Fixed

- Blocking a service while LAN was allowed had no effect for local devices, because the LAN rule came first. The block now goes above it.
- Allowing a service while LAN was blocked had no effect either. The service is now really opened.
- Cards with a block that isn't fully working have a **Repair** button.

## [1.6.0] - 2026-12-22

### ✨ Highlights

- 🛡️ **A shield shows how safe you are**: exposed, protected or in full lockdown.
- 👁️ **Live logs have icons**, with a protective shield for everything the firewall stopped.
- 📜 **Changelog** replaces What's New and keeps the last 10 versions.

### 🆕 New

#### Firewall shield
| Shield | Meaning |
|---|---|
| 🔴 Red with a warning | Exposed: the firewall is off, Incoming is set to Allow, or a rule lets everyone in |
| 🔵 Blue with a tick | Protected: others are kept out and your own connections work |
| 🔵 Blue with a padlock | Full lockdown: Incoming and Outgoing are both blocked |

- Full lockdown shows a warning that the internet, file sharing, Plex / Jellyfin and other local network services may stop working. You are also asked to confirm before Outgoing is blocked.

#### Changelog
- Shows the last 10 versions. Click a version to open it.
- Still opens once after an update, with the new versions marked.
- Open it from **Help → Changelog**, **Help → About** or the bottom of Settings.

### 🎨 Improved

- **Live logs** use plain words (*Blocked*, *Allowed*, *Too many tries*) with an icon each and a short explanation of what they mean.
- **Fix Rules** now says for each fix whether it changes your connectivity. Tidying up only removes redundant rules.
- Icons on the **Process Limits** and **System Firewall** tabs.

## [1.5.0] - 2026-12-22

### ✨ Highlights

- 🛠️ **Fix Rules is much easier to understand**: pick one fix, then compare your rules *before* and *after*.
- 💾 **Export just your firewall**, also as a backup right before applying a fix.
- 🎁 **What's New** shows the release notes after an update.
- 🔄 **Check for Updates** now matches the app's look.

### 🆕 New

#### Fix Rules
- Separate fixes instead of tick boxes. Each says in plain words what it does, and one is marked **Recommended**.
- A side-by-side **before and after** comparison with **Removed**, **Added** and **Order changed** labels.
- Rules are described in plain words, e.g. *Block SSH (port 22/tcp) from anyone*, and every fix says **what it means for you**.
- **Save Backup & Apply** saves your current firewall to a file first.
- **Re-check Rules** reads your rules again so you never see old advice. The time of the last check is shown.

#### Firewall-only export
- Saves your rules in order with their labels, the Incoming/Outgoing defaults and the on/off state.
- Find it in **System Firewall → Export**, **Settings → Firewall Only** and the **File** menu.
- Restore it with **Import**. Your app settings are not touched.

#### What's New
- Shown once after an update, with everything that changed since the version you had.
- Open it again from **Help → What's New** or the bottom of Settings.

### 🎨 Improved

- **Check for Updates** opens inside the app with your theme, and shows the new version's release notes before you download.
  It is also available at the bottom of Settings.

## [1.4.0] - 2026-12-22

### ✨ Highlights

- ↕️ **Reorder firewall rules** by dragging them or with up/down arrows.
- 🛠️ **Fix Rules**: finds block rules that are being bypassed and rules that aren't needed, and fixes them for you.
- 🏷️ **Added By** labels show which rules came from a quick card and which are your own.

### 🆕 New

#### Reorder rules
- Firewall rules are checked from top to bottom and the first match wins, so the order matters.
- Drag a rule by its dots or use its arrows, then press **Apply Order** (or **Undo**).

#### Fix Rules
- A warning appears when a block rule isn't fully working because an *allow* rule above it matches first.
- **Fix Rules** shows every change before anything happens:
  - moves bypassed block rules above the rules that bypass them
  - removes rules that make no difference
  - optional: let blocked exceptions work
  - optional: stop allowing *everything* for whole networks, keeping only the services you allowed
- Rules are backed up first. If anything fails, all your rules are put back.

#### Added By labels
- Rules made by quick cards are now tagged with the card's name. Matching rules from earlier versions get a dashed label.

### 🎨 Improved

- Firewall changes need **one password prompt instead of two**.
- IPv4 and IPv6 copies of the same rule are shown as one row and deleted together.
- Backups now include rule comments and rules with quoted application profiles (e.g. `'Apache Full'`).

### 🐞 Fixed

- 🔒 The **LAN** card's *Allow* also added rules that matched connections from **any** address to this computer's
  local address, not only from the LAN. **If you used it before, press Allow again or use Fix Rules → Safer**, and check
  your list for `ALLOW IN` rules *to* `10.0.0.0/8`, `172.16.0.0/12` or `192.168.0.0/16`.
- Cards no longer say *Blocked for everyone* when an earlier rule lets devices through. They now say *Bypassed*.

## [1.3.0] - 2026-12-22

### ✨ Highlights

- 📜 **Live firewall log**: watch what your firewall blocks and allows, as it happens.
- 🖥️ **Full Window** view for custom rules and the rules list.
- 🐳 **Docker Bridge** card.
- 🧭 **Current Firewall State** now says in plain words what the firewall is doing.

### 🆕 New

#### Live firewall log
- **System Firewall → Live Logs** shows time, result, direction, addresses, port, protocol and adapter, newest first.
- Search, show only blocked or allowed connections, **Pause** and **Clear**.
- Choose how much UFW logs (Off to Full) from the same screen.
- Asks for your password once when opened, and stops reading the log when you go back.

#### Full Window rules
- **Full Window** in the Custom Rule box fills the whole window with the rule builder and rules list.
  Return with **Back to Firewall** or Esc.

#### Docker Bridge card
- Allow or block containers on Docker's default network (`docker0`) from reaching programs on this computer.
- Ports published with `docker run -p` normally bypass UFW; the card's **i** button explains how to keep them private.

### 🎨 Improved

- **Current Firewall State** has its own box: Firewall ON/OFF, Incoming and Outgoing, each explained in words.
  The confusing tick and cross are gone. It also shows the defaults while the firewall is off.
- *Apply Defaults* is now just **Apply**, with a *Not applied yet* reminder when you change a dropdown.
- **Show more** button for extra firewall cards. KDE Connect moved there so the grid stays tidy.
- The **i** button on the Process Limits page moved next to **Refresh** and now explains what **Re-Apply** is for:
  use it after changing the numbers while a limiter is on, after switching adapter, or if a limit stopped working.

### 🐞 Fixed

- Numbers edited while a limiter was on are now saved when you press **Re-Apply**.
- The README wrongly said Re-Apply restores limits after a reboot. Programs get new IDs then, so limits must be set again.

## [1.2.0] - 2026-12-22

### ✨ Highlights

- ℹ️ **Built-in help**: "i" buttons explain the important settings in plain English, with a recommended choice.
- 🚦 **Clear Allowed / Blocked buttons**: only the active choice is coloured, in all 18 themes.
- 🧩 **Six new one-click firewall cards** for common home uses.
- 🔽 **Dropdown arrows** on every dropdown.

### 🆕 New

#### Info buttons
- Click an **i** button to open a small popup. It stays open until you press its close button (or Esc).
- Available for the firewall switch, Incoming/Outgoing defaults, every service card, custom rules, the rules list,
  the network adapter, speed limits and Auto-Save.
- Service popups explain **when to allow it**, **when to block it**, what is recommended and which ports are used.
- The recommended defaults are also shown under the dropdowns: **Incoming: Deny**, **Outgoing: Allow**.

#### More one-click firewall cards
Alongside LAN, SMB and SSH you can now allow or block:

| Card | Used for | Allow opens it to |
|---|---|---|
| **Plex / Jellyfin** | Media server on this computer | Local network |
| **Phone (KDE Connect)** | Linking your phone, also GSConnect | Local network |
| **Remote Desktop** | RDP and VNC screen sharing | Local network |
| **Printer Sharing** | Sharing this computer's printer | Local network |
| **Steam Remote Play** | Streaming games to other devices | Local network |
| **Web Server** | Hosting websites (HTTP/HTTPS) | Everyone |

### 🎨 Improved

- **Allowed** is green and **Blocked** is red; the other button is always greyscale. If a service has no rule yet,
  neither is coloured and the card says which default applies.
- Each card shows its state in words, e.g. *Open to local network* or *Partly set, see rules below*.
- Dropdowns use DU Limiter's own arrow image instead of the system one, so spacing is the same on every distro.
- The **live indicator is always red**, in every theme.
- Custom rule fields have labels and example values (`443 or 80,443`, `192.168.1.50 or 192.168.1.0/24`).
- *Apply Routing* is now called **Apply Defaults**.
- The Firewall tab scrolls when the window is too small to show everything.

### 🐞 Fixed

- Allowing SMB no longer makes the LAN card show as allowed too.
- Custom **Out** rules with an IP address now match the *destination*. Before, they matched the source address and
  usually had no effect. **If you made such a rule in an earlier version, delete it and add it again.**
- Firewall rules with long targets were missing from the rules list.
- Adding an empty custom rule now shows a helpful message instead of a UFW error.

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

[Unreleased]: https://github.com/xXSalamanderXx/du-limiter/compare/v1.7.1...HEAD
[1.7.1]: https://github.com/xXSalamanderXx/du-limiter/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/xXSalamanderXx/du-limiter/compare/v1.6.0...v1.7.0
[1.6.0]: https://github.com/xXSalamanderXx/du-limiter/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/xXSalamanderXx/du-limiter/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/xXSalamanderXx/du-limiter/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/xXSalamanderXx/du-limiter/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/xXSalamanderXx/du-limiter/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/xXSalamanderXx/du-limiter/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/xXSalamanderXx/du-limiter/releases/tag/v1.0.0

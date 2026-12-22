// Beginner-friendly help texts for the "i" buttons, and the one-click firewall cards.
// Loaded before renderer.js. Plain data only, so texts are easy to edit.
'use strict';

const LAN_SUBNETS = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'];

// specs:   what the Allow/Block buttons add as UFW rules
// checks:  port/protocol pairs that must all be covered for the card to show "Allowed"/"Blocked"
//          (defaults to every port in `specs`)
// scope:   'lan' = Allow only opens the ports to private home/office addresses, 'any' = to everyone
// iface:   match a network adapter instead of ports
// more:    only shown after pressing "Show more"
// aliases: UFW application profiles that mean the same thing
const FIREWALL_SERVICES = [
    { id: 'lan', name: 'Local Network (LAN)', color: '--c-blue', icon: 'M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9' },
    { id: 'smb', name: 'File Sharing (SMB)', color: '--c-amber', scope: 'lan', aliases: ['Samba'],
        specs: [['137,138,139,445', 'tcp'], ['137,138,139,445', 'udp']], checks: [['139,445', 'tcp'], ['137,138', 'udp']],
        icon: 'M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z' },
    { id: 'ssh', name: 'Remote Access (SSH)', color: '--c-purple', scope: 'any', aliases: ['OpenSSH'], specs: [['22', 'tcp']],
        icon: 'M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
    { id: 'media', name: 'Plex / Jellyfin', color: '--c-green', scope: 'lan', specs: [['8096,32400', 'tcp'], ['7359', 'udp']],
        icon: 'M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
    { id: 'docker', name: 'Docker Bridge', color: '--c-blue', iface: 'docker0',
        icon: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4' },
    { id: 'desktop', name: 'Remote Desktop', color: '--c-purple', scope: 'lan', specs: [['3389,5900', 'tcp']],
        icon: 'M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z' },
    { id: 'printer', name: 'Printer Sharing', color: '--c-amber', scope: 'lan', aliases: ['CUPS'], specs: [['631', 'tcp']],
        icon: 'M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z' },
    { id: 'steam', name: 'Steam Remote Play', color: '--c-green', scope: 'lan', specs: [['27036,27037', 'tcp'], ['27031:27036', 'udp']],
        icon: 'M7 8v4m-2-2h4m6-1h.01M18 11h.01M6 5h12a4 4 0 014 4v5a4 4 0 01-7 2.6L14 15h-4l-1 1.6A4 4 0 012 14V9a4 4 0 014-4z' },
    { id: 'web', name: 'Web Server', color: '--c-blue', scope: 'any', specs: [['80,443', 'tcp']],
        icon: 'M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01' },
    { id: 'phone', name: 'Phone (KDE Connect)', color: '--c-blue', more: true, scope: 'lan', specs: [['1714:1764', 'tcp'], ['1714:1764', 'udp']],
        icon: 'M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z' }
];

// Each entry: title, about, then optional extra ([heading, text]) / allow / block / tip / note / example / ports sections.
const INFO = {
    'ufw-status': {
        title: 'Firewall On / Off',
        about: 'The firewall (UFW) decides which connections may enter or leave this computer. When it is INACTIVE, none of the rules on this page do anything.',
        tip: 'Keep it ACTIVE, especially on laptops that join public Wi-Fi. If you manage this computer over SSH, allow SSH before turning the firewall on or you could lock yourself out.'
    },
    'default-in': {
        title: 'Incoming Connections',
        about: 'What happens when another device tries to connect to this computer and no rule below matches. Browsing, downloads and streaming still work with Deny, because your computer starts those connections itself.\n\nDeny ignores the attempt silently. Reject refuses it and tells the sender. Allow lets everything in.',
        tip: 'Deny. Then allow only the services you really use with the cards below. Avoid Allow: it exposes every program that is listening on your computer.'
    },
    'default-out': {
        title: 'Outgoing Connections',
        about: 'What happens when a program on this computer connects to the internet or your network and no rule below matches.',
        tip: 'Allow. With Deny or Reject, web browsing, updates, email, network shares and even looking up website names stop working until you add a rule for each one.'
    },
    'svc-lan': {
        title: 'Local Network (LAN)',
        about: 'Every device on private home or office addresses, such as your other PCs, phones, TVs and NAS. This covers all ports at once.\n\nAllowing it already includes File Sharing, Plex / Jellyfin, Remote Desktop, Printer Sharing, Steam Remote Play and KDE Connect, so those cards turn grey. You can still press Block on one of them to keep just that service closed.\n\nSSH and Web Server stay separate, because their cards open them to everyone and not only to your local network.',
        allow: 'You trust every device on your network and want sharing, casting, Plex/Jellyfin, printers and LAN games to just work.',
        block: 'You use public, hotel, school or shared Wi-Fi, or have devices you do not trust. Blocking can also stop other devices from reaching anything you share.',
        tip: 'At home, allowing only the services you need (the other cards) is safer than Allow All. Public Wi-Fi uses these addresses too, so remember to switch back when travelling.'
    },
    'svc-smb': {
        title: 'File Sharing (SMB / Samba)',
        about: 'Lets other devices open folders shared from this computer, including Windows PCs, Macs and media boxes.',
        allow: 'You share folders from this computer. The rule only opens it to your local network, not the internet.',
        block: 'You do not share folders from this computer. You can normally still open folders shared by other devices, such as a NAS.',
        tip: 'Block unless you share folders. Never open SMB to the internet: it is a common target for ransomware.',
        ports: '139, 445 TCP and 137, 138 UDP'
    },
    'svc-ssh': {
        title: 'Remote Access (SSH)',
        about: 'Lets someone with a login control this computer from a terminal on another device. It is also used by SFTP file transfers.',
        allow: 'You log in to this computer remotely, or it is a server without a screen.',
        block: 'You never log in remotely, or you do not know what SSH is.',
        tip: 'Block on a normal desktop. If you allow it, use SSH keys or a strong password: this card allows any address. If you are connected over SSH right now, blocking it can lock you out.',
        ports: '22 TCP'
    },
    'svc-media': {
        title: 'Media Server (Plex / Jellyfin)',
        about: 'Lets TVs, phones and streaming boxes on your network watch media from a Plex, Jellyfin or Emby server running on this computer.',
        allow: 'This computer is the media server.',
        block: 'You only watch media here, or the server runs on another device. Watching does not need this.',
        tip: 'Allow only on the computer that runs the server. The rule is limited to your local network.',
        ports: '32400 TCP (Plex), 8096 TCP (Jellyfin/Emby), 7359 UDP (Jellyfin discovery)'
    },
    'svc-phone': {
        title: 'Phone Link (KDE Connect / GSConnect)',
        about: 'Connects your phone and computer to share files, the clipboard, notifications and media controls over your network.',
        allow: 'You use KDE Connect or GSConnect, or your phone cannot find this computer.',
        block: 'You do not use either app, or you are on public Wi-Fi.',
        tip: 'Allow at home if you use it. Devices still need to be paired before they can do anything.',
        ports: '1714 to 1764 TCP and UDP'
    },
    'svc-docker': {
        title: 'Docker Bridge (docker0)',
        about: 'Lets Docker containers connect to programs running directly on this computer, for example a container using a database or web app on the host through host.docker.internal.',
        allow: 'A container needs to reach something on this computer and the connection times out.',
        block: 'You do not use Docker, or your containers only need the internet or each other. Neither needs this.',
        tip: 'Allow only if a container needs it. This card covers the default network (docker0). Docker Compose projects usually get their own "br-..." adapter: pick it under Create Custom Firewall Rule, or allow the whole LAN card.\n\nImportant: ports published with "docker run -p" normally bypass UFW, so Block does not close them. To keep one private, publish it as 127.0.0.1:8080:80.',
        ports: 'All ports, only from the docker0 adapter'
    },
    'svc-desktop': {
        title: 'Remote Desktop (RDP / VNC)',
        about: 'Lets another device see and control the screen, mouse and keyboard of this computer.',
        allow: 'You turned on desktop sharing here and connect from another device at home.',
        block: 'You do not control this computer from elsewhere. Connecting from here to another PC does not need this.',
        tip: 'Block unless you use it. The rule is limited to your local network; from outside, use a VPN instead of opening it to the internet.',
        ports: '3389 TCP (RDP), 5900 TCP (VNC)'
    },
    'svc-printer': {
        title: 'Printer Sharing (CUPS)',
        about: 'Lets other devices print through a printer that is connected to this computer.',
        allow: 'You share a printer plugged into this computer with other devices.',
        block: 'You only print from this computer. Printing to a USB or network printer does not need this.',
        tip: 'Block unless you share a printer.',
        ports: '631 TCP'
    },
    'svc-steam': {
        title: 'Steam Remote Play',
        about: 'Streams games running on this computer to a TV, Steam Deck, phone or another PC on your network.',
        allow: 'You stream games from this computer, or other devices cannot find it in Steam.',
        block: 'You only play on this computer. Playing and downloading games does not need this.',
        tip: 'Allow only if you stream games. The rule is limited to your local network.',
        ports: '27036, 27037 TCP and 27031 to 27036 UDP'
    },
    'svc-web': {
        title: 'Web Server (HTTP / HTTPS)',
        about: 'Lets other devices open websites or web apps hosted on this computer.',
        allow: 'You run a website or a self-hosted app such as Nextcloud or a reverse proxy here.',
        block: 'You only browse the web. Visiting websites does not need this.',
        tip: 'Block on a normal desktop. This card allows any address, so keep the server software up to date if you allow it.',
        ports: '80 TCP (HTTP), 443 TCP (HTTPS)'
    },
    'custom-rule': {
        title: 'Create Custom Firewall Rule',
        about: 'Build a rule for anything the cards above do not cover.\n\n• Action: Allow it, Deny it silently, or Reject it with a reply.\n• Direction: In is other devices connecting to you. Out is this computer connecting to them.\n• Adapter: limit the rule to one network connection, or leave it on Any.\n• Protocol: TCP or UDP. The app or game\'s help page usually says which.\n• Port: one port (443), a list (80,443) or a range (6000:6007). Lists and ranges need TCP or UDP selected.\n• IP or subnet: one device (192.168.1.50) or a whole network (192.168.1.0/24). Leave empty for everyone.',
        example: 'To let only your home network reach a Minecraft server, choose Allow, In, TCP, port 25565 and 192.168.1.0/24 (replace it with your own network).'
    },
    'rules-list': {
        title: 'Firewall Rules',
        about: 'Rules are checked from top to bottom and the first match wins. A "block SSH" rule does nothing for devices that an "allow my network" rule above it already let in. Anything that matches no rule uses the Incoming/Outgoing defaults.\n\nTo change the order, drag the dots or use the arrows, then press Apply Order.\n\nMost rules cover IPv4 and IPv6 together. IPv6-only rules are always listed last.',
        extra: ['What does "Added By" mean?', 'A filled label is a rule made by that quick card. A dashed label is the same rule without a tag: made before version 1.4, or by hand. Custom is everything else, added by you or another program.'],
        note: 'Fix Rules finds and repairs order problems. Delete All Rules removes the rules but keeps the firewall on. Factory Reset also restores the recommended defaults (Incoming: Deny, Outgoing: Allow) and turns the firewall on. Neither can be undone, so use Export first if you want a copy.',
        tip: 'Export a backup in Settings before big changes. If you are connected over SSH, changes here can lock you out.'
    },
    'fix-rules': {
        title: 'Fix Rules',
        about: 'The firewall reads your rules from top to bottom and stops at the first one that matches.\n\nImagine a door list that says "1. Let in everyone from my street. 2. Do not let in Bob." If Bob lives on your street, line 1 lets him in and line 2 is never read. This tool finds rules like that, and rules that make no difference.\n\n1. Pick one fix.\n2. Compare your rules before and after.\n3. Apply it, with a backup if you like.',
        extra: ['Is it safe?', 'Nothing changes until you press an Apply button, and no fix adds new rules. If anything goes wrong while applying, all your old rules are put back. A saved backup can be restored any time with Import in Settings.'],
        note: 'A narrow "allow" above a wider "block" (let in my laptop, block everyone else) is treated as intended and is left alone.'
    },
    'adapter': {
        title: 'Network Adapter',
        about: 'The network connection to measure and limit. Names starting with "en" or "eth" are cables, "wl" is Wi-Fi, and "tun", "wg" or similar is usually a VPN.',
        tip: 'Pick the one you use for the internet. If the graph stays at zero while you download something, try another one.'
    },
    'limits': {
        title: 'Speed Limits, Blocking & Re-Apply',
        about: '1. Type a download (DL) and/or upload (UL) limit and choose KB/s or MB/s. An empty box means unlimited.\n2. Turn on the Limiter switch. The limit works straight away.\n\nBlock cuts that program off from the internet and your network until you press Unblock.\n\nRefresh only updates the list of running programs.',
        extra: ['What does Re-Apply do?', 'It manually sends every active limit and block to the system again. You do not need it after turning on a switch. Use it when:\n• you changed the numbers while the limiter was already on (they are not used until you press it)\n• you picked a different network adapter and want the limits moved to it\n• a limit stopped working, for example after Wi-Fi or a VPN reconnected'],
        note: 'Limits belong to one running program (PID). After you restart that program or the computer, set its limit again. 1 MB/s is about 8 Mbit/s on a speed test.'
    },
    'fw-state': {
        title: 'Current Firewall State',
        about: 'What your firewall is really doing right now, read from the system. The boxes next to it are for changing it; this one only changes once a change has been applied.\n\nThe shield sums it up:\n• Red with ! : exposed. The firewall is off or lets everyone in.\n• Blue with a tick: protected. Others are kept out and your own connections work.\n• Blue with a padlock: full lockdown. Nothing gets in or out unless a rule allows it, so most things stop working.\n\nIncoming and Outgoing describe what happens when no rule matches. The Allow/Block cards and custom rules are exceptions to them.',
        tip: 'Firewall ON, Incoming BLOCKED, Outgoing ALLOWED.'
    },
    'fw-logs': {
        title: 'Live Firewall Log',
        about: 'Connections the firewall reports, newest first, as they happen. It is useful for finding out why an app cannot connect: start it, then look for its port or address here.\n\nA shield with a tick means the firewall stopped it and you are safe from it. Seeing these is normal. Routers, TVs and phones constantly announce themselves on the network.\n\nPause freezes the list. Clear only empties this view, not the system log. Logging stops being read when you go back.',
        extra: ['Why is something missing?', 'With Low, UFW logs connections stopped by the default behaviour, but not those stopped by your own Block rules. It also limits repeated messages. Medium and High add allowed connections and more detail.'],
        tip: 'Keep it on Low. Higher levels write a lot to your disk, so switch back when you are done.'
    },
    'auto-save': {
        title: 'Auto-Save State',
        about: 'On: every change is saved, and firewall changes are applied straight away.\n\nOff: firewall changes wait until you press the Save Config button on the Process Limits tab.',
        tip: 'Leave it on unless you want to queue several firewall changes and apply them together.'
    }
};

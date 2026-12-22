'use strict';

// Understands UFW rules as printed by `ufw show added`: parsing, comparing, finding order problems
// and planning fixes. Pure functions, used by the UI (as globals) and by main.js (as a module).

// ---------- Command text ----------

const PLAIN_TOKEN_RE = /^[A-Za-z0-9_.,:/-]+$/;

/** Split a command into words. Only plain words and 'single quoted' text are accepted, so nothing
 *  that could mean something to a shell gets through. Returns null when it is not acceptable. */
function splitCommand(text) {
    if (typeof text !== 'string' || /[\x00-\x1f\x7f]/.test(text)) return null;
    const words = text.trim().match(/(?:'[^']*'|\\'|[^\s'\\]+)+|\S/g) || [];
    const out = [];
    for (const word of words) {
        let value = '';
        for (const part of word.match(/'[^']*'|\\'|[^\s'\\]+|./g)) {
            if (part === "\\'") value += "'";
            else if (part.length > 1 && part[0] === "'" && part.endsWith("'")) value += part.slice(1, -1);
            else if (PLAIN_TOKEN_RE.test(part)) value += part;
            else return null;
        }
        out.push(value);
    }
    return out;
}

const quoteWord = (w) => (PLAIN_TOKEN_RE.test(w) ? w : `'${w.replace(/'/g, "'\\''")}'`);
const joinCommand = (words) => words.map(quoteWord).join(' ');

// ---------- Parsing ----------

const RANK = { allow: 0, limit: 1, deny: 2, reject: 2 }; // higher = stricter
const KNOWN_APPS = { OpenSSH: { ports: [[22, 22]], proto: 'tcp' } };

function parseAddress(text) {
    const [ip, prefix] = text.split('/');
    const v6 = ip.includes(':');
    const bits = v6 ? 128 : 32;
    let groups;
    if (v6) {
        const v4 = ip.match(/^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
        const plain = v4 ? `${v4[1]}${((+v4[2] << 8) | +v4[3]).toString(16)}:${((+v4[4] << 8) | +v4[5]).toString(16)}` : ip;
        const [head, tail] = plain.split('::');
        const a = head ? head.split(':') : [];
        const b = tail ? tail.split(':') : [];
        groups = (tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b]).map(g => parseInt(g, 16));
    } else groups = ip.split('.').map(Number);
    if (groups.length !== (v6 ? 8 : 4) || groups.some(g => !Number.isInteger(g))) return null;
    const size = BigInt(bits) - BigInt(prefix === undefined ? bits : prefix);
    let value = 0n;
    for (const g of groups) value = (value << (v6 ? 16n : 8n)) | BigInt(g);
    const lo = (value >> size) << size;
    return { family: v6 ? 6 : 4, lo, hi: lo + (1n << size) - 1n, prefix: bits - Number(size), text };
}

const parsePorts = (text) => text.split(',').map(p => { const [lo, hi = lo] = p.split(':').map(Number); return [lo, hi]; });

/** One line of `ufw show added` → rule object, or { opaque: true } if it is not understood. */
function parseRule(line) {
    // UFW prints apostrophes in comments unescaped. Such a rule can be shown, compared and deleted, but
    // not written back exactly, so lists containing it cannot be reordered (`locked`).
    let words = splitCommand(line);
    const locked = !words;
    if (locked) words = splitCommand(line.replace(/ comment '.*'$/, ''));
    const rule = {
        line, words, chain: 'in', action: null, log: false, proto: null, ifaceIn: null, ifaceOut: null,
        from: null, to: null, sport: null, ports: null, app: null, sapp: null, comment: '', families: [4, 6], opaque: false, locked
    };
    if (!words || words[0] !== 'ufw') return { ...rule, opaque: true };
    let i = 1;
    let side = null;
    let sawTarget = false;
    if (words[i] === 'route') { rule.chain = 'fwd'; i++; }
    rule.action = words[i++];
    if (!(rule.action in RANK)) return { ...rule, opaque: true };
    for (; i < words.length; i++) {
        const w = words[i];
        if (w === 'comment') { rule.comment = words.slice(i + 1).join(' '); break; }
        if (w === 'in' || w === 'out') {
            if (rule.chain !== 'fwd') rule.chain = w;
            if (words[i + 1] === 'on') { rule[w === 'in' ? 'ifaceIn' : 'ifaceOut'] = words[i + 2]; i += 2; }
        } else if (w === 'log' || w === 'log-all') rule.log = true;
        else if (w === 'proto') rule.proto = words[++i];
        else if (w === 'from' || w === 'to') {
            side = w; sawTarget = true;
            const text = words[++i];
            if (text !== undefined && text !== 'any') { rule[w] = parseAddress(text); if (!rule[w]) return { ...rule, opaque: true }; }
        } else if (w === 'port' && side) rule[side === 'from' ? 'sport' : 'ports'] = parsePorts(words[++i]);
        else if (w === 'app' && side) rule[side === 'from' ? 'sapp' : 'app'] = words[++i];
        else if (!sawTarget) { // short form: "22/tcp", "443" or an application profile
            sawTarget = true;
            const m = w.match(/^(\d+(?::\d+)?(?:,\d+(?::\d+)?)*)(?:\/(\w+))?$/);
            if (m) { rule.ports = parsePorts(m[1]); rule.proto = m[2] || null; } else rule.app = w;
        } else return { ...rule, opaque: true };
    }
    if (rule.proto === 'any') rule.proto = null;
    if ([rule.sport, rule.ports].some(p => p && p.some(r => r.some(n => !Number.isInteger(n))))) return { ...rule, opaque: true };
    const known = rule.app && KNOWN_APPS[rule.app];
    if (known) { rule.ports = known.ports; rule.proto = known.proto; }
    const families = [rule.from, rule.to].filter(Boolean).map(a => a.family);
    if (families.length) rule.families = [families[0]];
    return rule;
}

/** Identity of a rule without its comment, however it was written. */
function ruleKey(r) {
    const net = (a) => (a ? `${a.family}:${a.lo}-${a.hi}` : '');
    const ports = (p) => (p ? p.map(x => x.join(':')).sort().join(',') : '');
    return r.opaque ? r.line : [r.chain, r.action, r.log, r.proto || '', r.ifaceIn || '', r.ifaceOut || '', net(r.from), net(r.to), ports(r.sport), ports(r.ports), r.app || '', r.sapp || ''].join('|');
}

const withoutComment = (words) => (words.includes('comment') ? words.slice(0, words.indexOf('comment')) : words);

/** `ufw <verb> ...` for a rule; UFW wants the verb after "route" for forwarding rules. */
function ruleCommand(r, verb) {
    const words = verb === 'delete' ? withoutComment(r.words) : r.words;
    const at = words[1] === 'route' ? 2 : 1;
    return joinCommand([...words.slice(0, at), verb, ...words.slice(at)]);
}

// ---------- Comparing ----------

const isV6Only = (r) => r.families.length === 1 && r.families[0] === 6;
const unknownPorts = (r) => (r.app && !KNOWN_APPS[r.app]) || !!r.sapp;
const rangesInside = (inner, outer) => inner.every(([a, b]) => outer.some(([c, d]) => c <= a && d >= b));
const rangesTouch = (x, y) => x.some(([a, b]) => y.some(([c, d]) => a <= d && c <= b));

// Rules in different chains never meet. UFW lists IPv6-only rules last whatever their real position
// is, so their order relative to the other rules is unknown and they are only compared to each other.
const comparable = (a, b) => !a.opaque && !b.opaque && a.chain === b.chain && isV6Only(a) === isV6Only(b);

/** True if everything `b` matches is also matched by `a`. */
function covers(a, b) {
    if (!comparable(a, b)) return false;
    const net = (x, y) => !x || (!!y && x.family === y.family && x.lo <= y.lo && x.hi >= y.hi);
    const iface = (x, y) => !x || x === y;
    const port = (x, y) => !x || (!!y && rangesInside(y, x));
    if (!b.families.every(f => a.families.includes(f))) return false;
    if (!(net(a.from, b.from) && net(a.to, b.to) && iface(a.ifaceIn, b.ifaceIn) && iface(a.ifaceOut, b.ifaceOut))) return false;
    if (unknownPorts(a)) return a.app === b.app && a.sapp === b.sapp;
    return (!a.proto || a.proto === b.proto) && port(a.ports, b.ports) && port(a.sport, b.sport);
}

/** True if some connection could match both rules. Unknown application ports count as "no". */
function overlaps(a, b) {
    if (!comparable(a, b)) return false;
    const net = (x, y) => !x || !y || (x.family === y.family && x.lo <= y.hi && y.lo <= x.hi);
    const iface = (x, y) => !x || !y || x === y;
    const port = (x, y) => !x || !y || rangesTouch(x, y);
    if (!a.families.some(f => b.families.includes(f))) return false;
    if (!(net(a.from, b.from) && net(a.to, b.to) && iface(a.ifaceIn, b.ifaceIn) && iface(a.ifaceOut, b.ifaceOut))) return false;
    if (unknownPorts(a) || unknownPorts(b)) {
        const allPorts = (r) => !unknownPorts(r) && !r.ports && !r.sport && !r.proto;
        return allPorts(a) || allPorts(b) || (a.app === b.app && a.sapp === b.sapp);
    }
    return (!a.proto || !b.proto || a.proto === b.proto) && port(a.ports, b.ports) && port(a.sport, b.sport);
}

const narrower = (a, b) => covers(b, a) && !covers(a, b);

// ---------- Finding problems ----------

// UFW accepts this computer's own (loopback) traffic before any user rule, so such a rule has no effect.
const LOOPBACK = parseAddress('127.0.0.0/8');
const isLoopbackAllow = (r) => !r.opaque && r.chain === 'in' && r.action === 'allow' && !!r.from && r.from.family === 4 && r.from.lo >= LOOPBACK.lo && r.from.hi <= LOOPBACK.hi;

/** An earlier, looser rule lets through what this stricter rule should stop. A narrower earlier rule
 *  is a deliberate exception ("allow my laptop, block the rest"), not a problem. */
const bypasses = (early, late) => RANK[late.action] > RANK[early.action] && overlaps(early, late) && !narrower(early, late) && !isLoopbackAllow(early);

/** An "allow" exception below the wider block that already stops it. */
const deadException = (early, late) => RANK[late.action] < RANK[early.action] && covers(early, late) && !covers(late, early);

/** Why rule `i` can go without changing what the firewall does: { by: rule|null, text } or null. */
function redundancy(rules, i) {
    const r = rules[i];
    if (r.opaque || r.log) return null;
    if (isLoopbackAllow(r)) return { by: null, text: 'UFW always lets this computer talk to itself' };
    const before = rules.slice(0, i).find(a => covers(a, r));
    if (before) return RANK[before.action] === RANK[r.action] ? { by: before, text: 'already covered by' } : null;
    for (let k = i + 1; k < rules.length; k++) {
        const later = rules[k];
        if (later.action === r.action && !later.log && covers(later, r)) return { by: later, text: 'already covered by' };
        if (later.opaque || (later.action !== r.action && overlaps(later, r)) || (later.log && overlaps(later, r))) return null;
    }
    return null;
}

/** Problems per rule, same order as `rules`: { bypassedBy: [rules], dead: rule|null, redundant }. */
function analyseRules(rules) {
    return rules.map((r, i) => {
        const early = rules.slice(0, i);
        const bypassedBy = early.filter((a, k) => bypasses(a, r) && !early.slice(0, k).some(c => covers(c, r) && RANK[c.action] >= RANK[r.action]));
        return { bypassedBy, dead: early.find(a => deadException(a, r)) || null, redundant: bypassedBy.length ? null : redundancy(rules, i) };
    });
}

const PRIVATE_NETS = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'].map(parseAddress);

/** "Allow everything" for a whole network (or everyone), as opposed to one port, adapter or device. */
function isBroadAllow(r) {
    if (r.opaque || r.chain !== 'in' || r.action !== 'allow' || r.ifaceIn || r.proto || r.ports || r.sport || r.app || r.sapp || isV6Only(r)) return false;
    const wide = (a) => !a || (a.family === 4 && a.prefix < 30 && PRIVATE_NETS.some(n => n.lo <= a.lo && n.hi >= a.hi));
    return wide(r.from) && wide(r.to);
}

// ---------- Fixing ----------

/**
 * Plan a better rule list. Options: order (put block rules above the wider allow rules that bypass them),
 * cleanup (drop rules that change nothing), exceptions (let narrow allow rules work by moving them above
 * the block), tighten (drop "allow everything" rules for whole networks).
 * Returns { rules, moved: [{ rule, above: [rules] }], removed: [{ rule, by, text }] }.
 */
function planRuleFix(input, { order = true, cleanup = true, exceptions = false, tighten = false, only = null } = {}) {
    const wanted = (r) => !only || only.has(r); // `only`: move just these rules, leave other problems alone
    const removed = [];
    let rules = input.filter(r => {
        if (!(tighten && isBroadAllow(r))) return true;
        removed.push({ rule: r, by: null, text: 'allows everything for a whole network' });
        return false;
    });

    // Every pair of rules that disagree keeps its order unless it is one of the problems to fix.
    // Visiting "what must come first" before each rule moves as little as possible.
    const first = new Map(rules.map(r => [r, []]));
    const moved = [];
    rules.forEach((late, j) => {
        const above = [];
        rules.slice(0, j).forEach(early => {
            if (isLoopbackAllow(early) || isLoopbackAllow(late)) return; // no effect, so its place does not matter
            if (early.opaque || late.opaque || RANK[early.action] === RANK[late.action] || !overlaps(early, late)) return;
            if (wanted(late) && ((order && bypasses(early, late)) || (exceptions && deadException(early, late)))) { first.get(early).push(late); above.push(early); } else first.get(late).push(early);
        });
        if (above.length) moved.push({ rule: late, above });
    });
    const sortBy = (mustPrecede) => {
        const sorted = [];
        const seen = new Set();
        const visit = (r) => {
            if (seen.has(r)) return;
            seen.add(r);
            mustPrecede(r).forEach(visit);
            sorted.push(r);
        };
        rules.forEach(visit);
        return sorted;
    };
    let sorted = sortBy(r => [...first.get(r)].sort((a, b) => rules.indexOf(a) - rules.indexOf(b)));
    if (order && !only && analyseRules(sorted).some(a => a.bypassedBy.length)) {
        // The rules contradict each other in a circle, so no order respects every exception. Blocking wins:
        // stricter always goes above looser here, which cannot be circular.
        sorted = sortBy(r => rules.filter(o => bypasses(r, o)));
    }
    rules = sorted;

    if (cleanup) {
        // One at a time: removing a rule can make another one necessary.
        for (let i = rules.length - 1; i >= 0; i--) {
            const why = redundancy(rules, i);
            if (why) { removed.push({ rule: rules[i], ...why }); rules = rules.filter((_, k) => k !== i); }
        }
    }
    removed.sort((a, b) => input.indexOf(a.rule) - input.indexOf(b.rule));
    return { rules, moved: moved.filter(m => rules.includes(m.rule)), removed };
}

/**
 * Commands that turn the list `before` into `after` (same rule texts, reordered and/or fewer).
 * `ufw insert` can put the IPv6 half of a rule in the wrong place, `ufw prepend` cannot. So the longest
 * tail that is already in order stays, and everything above it is taken out and put on top, last one first.
 */
function reorderCommands(before, after) {
    const kept = before.filter(l => after.includes(l));
    let tail = after.length;
    let pos = kept.length;
    while (tail > 0) {
        const at = kept.lastIndexOf(after[tail - 1], pos - 1);
        if (pos === 0 || at === -1) break;
        pos = at;
        tail--;
    }
    const commands = [];
    for (let i = tail - 1; i >= 0; i--) {
        const r = parseRule(after[i]);
        commands.push(ruleCommand(r, 'delete'), ruleCommand(r, 'prepend'));
    }
    for (const line of before) if (!after.includes(line)) commands.push(ruleCommand(parseRule(line), 'delete'));
    return commands;
}

/** The rule list UFW would have after running `commands`. Commands that are not about rules are ignored. */
function applyCommands(rules, commands) {
    let list = [...rules];
    const target = (r) => ruleKey(r.opaque ? r : { ...r, action: '', log: '' });
    for (const command of commands) {
        const words = (splitCommand(command.replace(/ \|\| true$/, '')) || []).filter(w => w !== '--force');
        if (words[1] === 'reset') { list = []; continue; }
        const at = words[1] === 'route' ? 2 : 1;
        const verb = ['delete', 'prepend'].includes(words[at]) ? words.splice(at, 1)[0] : 'add';
        if (!['allow', 'deny', 'reject', 'limit'].includes(words[at])) continue;
        const rule = parseRule(joinCommand(words));
        const same = list.findIndex(r => ruleKey(r) === ruleKey(rule));
        if (verb === 'delete') { if (same !== -1) list.splice(same, 1); continue; }
        // UFW changes a rule in place when only its action or comment differs.
        const known = list.findIndex(r => target(r) === target(rule));
        if (known !== -1) { list[known] = rule; continue; }
        // `ufw show added` lists IPv6-only rules last.
        const v6 = list.findIndex(isV6Only);
        const end = isV6Only(rule) || v6 === -1 ? list.length : v6;
        list.splice(verb === 'prepend' ? (isV6Only(rule) ? (v6 === -1 ? list.length : v6) : 0) : end, 0, rule);
    }
    return list;
}

if (typeof module !== 'undefined') {
    module.exports = { splitCommand, joinCommand, parseRule, ruleKey, ruleCommand, covers, overlaps, analyseRules, planRuleFix, reorderCommands, applyCommands, isBroadAllow, isV6Only };
}

#!/bin/bash
# DU Limiter privileged backend. The app runs this as root through pkexec.
#
# Usage:
#   backend.sh <interface> <pid> <down> <up> <down_unit> <up_unit> <action>
#   backend.sh --batch <7 args> [<7 args> ...]      (one password prompt for many jobs)
#
# Actions:
#   enable   Shape the process: <up> on <interface> egress, <down> on ingress (via an IFB device)
#   disable  Remove the speed limit of the process
#   block    Drop all outgoing IPv4/IPv6 traffic of the process
#   unblock  Remove the block
#   reset    disable + unblock
#
# How it works: the process (and its children) is moved into a cgroup v2 group,
# iptables/ip6tables mark its packets by cgroup and save the mark on the connection,
# and tc HTB classes keyed on that mark shape upload (egress) and download (ingress → IFB).

set -u
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin

CG_ROOT=/sys/fs/cgroup
STATE_DIR=/run/du-limiter
IFB=duifb0
MARK_CHAIN=DU_LIMITER_MARK
BLOCK_CHAIN=DU_LIMITER_BLOCK
DEFAULT_MINOR=ffff

err() { echo "Error: $*" >&2; }
have() { command -v "$1" >/dev/null 2>&1; }

# Run a command for iptables and, when present, ip6tables.
ipt_both() {
    iptables "$@" || return 1
    if have ip6tables; then ip6tables "$@" 2>/dev/null || true; fi
    return 0
}

ensure_chain() { # table chain parent position
    local table=$1 chain=$2 parent=$3 pos=$4 cmd
    for cmd in iptables ip6tables; do
        have "$cmd" || continue
        $cmd -t "$table" -N "$chain" 2>/dev/null || true
        if ! $cmd -t "$table" -C "$parent" -j "$chain" 2>/dev/null; then
            if [ "$pos" = "first" ]; then $cmd -t "$table" -I "$parent" 1 -j "$chain"
            else $cmd -t "$table" -A "$parent" -j "$chain"; fi
        fi
    done
}

# Delete every copy of a rule (iptables -D removes one at a time).
del_rule_all() { # table chain rule...
    local table=$1 chain=$2 cmd; shift 2
    for cmd in iptables ip6tables; do
        have "$cmd" || continue
        while $cmd -t "$table" -D "$chain" "$@" 2>/dev/null; do :; done
    done
}

# ---------- cgroup handling ----------

descendants() { # pid -> pid and all descendants
    local root=$1
    ps -e -o pid=,ppid= | awk -v root="$root" '
        { parent[$1] = $2; pids[NR] = $1 }
        END {
            keep[root] = 1; changed = 1
            while (changed) { changed = 0
                for (i in pids) { p = pids[i]; if (!(p in keep) && (parent[p] in keep)) { keep[p] = 1; changed = 1 } } }
            for (p in keep) print p
        }'
}

cgroup_attach() { # pid
    local pid=$1 cg="$CG_ROOT/du_limiter_$1" p orig
    mkdir -p "$cg" || { err "cannot create cgroup $cg"; return 1; }
    if [ ! -f "$STATE_DIR/$pid.cgroup" ]; then
        orig=$(sed -n 's/^0:://p' "/proc/$pid/cgroup" 2>/dev/null)
        case "$orig" in /du_limiter_*) ;; *) echo "${orig:-/}" > "$STATE_DIR/$pid.cgroup" ;; esac
    fi
    for p in $(descendants "$pid"); do
        echo "$p" > "$cg/cgroup.procs" 2>/dev/null || true
    done
    grep -qx "$pid" "$cg/cgroup.procs" 2>/dev/null || { err "could not move PID $pid into its cgroup"; return 1; }
}

cgroup_release() { # pid mark — only when neither a limit nor a block still needs the cgroup
    local pid=$1 mark=$2 cg="$CG_ROOT/du_limiter_$1" path="du_limiter_$1" target p
    [ -d "$cg" ] || return 0
    iptables -t filter -C "$BLOCK_CHAIN" -m cgroup --path "$path" -j DROP 2>/dev/null && return 0
    iptables -t mangle -C "$MARK_CHAIN" -m cgroup --path "$path" -j MARK --set-mark "$mark" 2>/dev/null && return 0
    target=$(cat "$STATE_DIR/$pid.cgroup" 2>/dev/null || echo /)
    [ -d "$CG_ROOT$target" ] || target=/
    for p in $(cat "$cg/cgroup.procs" 2>/dev/null); do
        echo "$p" > "$CG_ROOT$target/cgroup.procs" 2>/dev/null || echo "$p" > "$CG_ROOT/cgroup.procs" 2>/dev/null || true
    done
    rmdir "$cg" 2>/dev/null || true
    rm -f "$STATE_DIR/$pid.cgroup"
}

# ---------- tc handling ----------

ensure_htb_root() { # dev
    local dev=$1
    if ! tc qdisc show dev "$dev" root 2>/dev/null | grep -q '^qdisc htb 1: '; then
        tc qdisc replace dev "$dev" root handle 1: htb default "$DEFAULT_MINOR" || return 1
        tc class replace dev "$dev" parent 1: classid "1:$DEFAULT_MINOR" htb rate 100gbit 2>/dev/null \
            || tc class replace dev "$dev" parent 1: classid "1:$DEFAULT_MINOR" htb rate 10gbit || return 1
        tc qdisc replace dev "$dev" parent "1:$DEFAULT_MINOR" fq_codel 2>/dev/null || true
    fi
}

ensure_ifb() { # source dev
    local dev=$1
    if [ ! -d "/sys/class/net/$IFB" ]; then
        modprobe ifb numifbs=0 2>/dev/null || true
        ip link add "$IFB" type ifb || { err "could not create IFB device (is the 'ifb' kernel module available?)"; return 1; }
    fi
    ip link set dev "$IFB" up || return 1
    ensure_htb_root "$IFB" || return 1
    if ! tc qdisc show dev "$dev" ingress 2>/dev/null | grep -q 'ingress'; then
        tc qdisc add dev "$dev" handle ffff: ingress || return 1
    fi
    if ! tc filter show dev "$dev" parent ffff: 2>/dev/null | grep -q "$IFB"; then
        tc filter add dev "$dev" parent ffff: protocol all prio 10 matchall \
            action connmark action mirred egress redirect dev "$IFB" || return 1
    fi
}

shape_class() { # dev minor mark rate
    local dev=$1 minor=$2 mark=$3 rate=$4
    tc class replace dev "$dev" parent 1: classid "1:$minor" htb rate "$rate" ceil "$rate" 2>/dev/null || return 1
    tc qdisc replace dev "$dev" parent "1:$minor" handle "$minor:" fq_codel 2>/dev/null || true
    if ! tc filter show dev "$dev" parent 1: 2>/dev/null | grep -qE "classid 1:$minor( |$)"; then
        tc filter add dev "$dev" parent 1: protocol all prio 1 handle "$mark" fw classid "1:$minor" || return 1
    fi
}

unshape_class() { # dev minor mark
    local dev=$1 minor=$2 mark=$3
    [ -d "/sys/class/net/$dev" ] || return 0
    # Filters must go first: HTB refuses to delete a class that still has filters bound to it.
    tc filter del dev "$dev" parent 1: protocol all prio 1 handle "$mark" fw 2>/dev/null || true
    tc qdisc del dev "$dev" parent "1:$minor" handle "$minor:" 2>/dev/null || true
    tc class del dev "$dev" classid "1:$minor" 2>/dev/null || true
}

has_limits() { # dev — true when DU Limiter classes other than the default one exist
    tc class show dev "$1" 2>/dev/null | grep -v "class htb 1:$DEFAULT_MINOR " | grep -q 'class htb 1:'
}

# Put an interface back to its default qdiscs once no DU Limiter class is left on it.
# The IFB device itself is kept (idle): other interfaces may still redirect into it.
cleanup_dev() { # dev
    local dev=$1
    [ -d "/sys/class/net/$dev" ] || return 0
    if tc qdisc show dev "$dev" root 2>/dev/null | grep -q '^qdisc htb 1: ' && ! has_limits "$dev"; then
        tc qdisc del dev "$dev" root 2>/dev/null || true
    fi
    if [ "$dev" != "$IFB" ] && ! has_limits "$IFB" \
        && tc filter show dev "$dev" parent ffff: 2>/dev/null | grep -q "$IFB"; then
        tc qdisc del dev "$dev" ingress 2>/dev/null || true
    fi
}

# ---------- actions ----------

do_job() {
    local IFACE=$1 PID=$2 DOWN=$3 UP=$4 DL_UNIT=$5 UL_UNIT=$6 ACTION=$7

    case "$PID" in ''|*[!0-9]*) err "invalid PID '$PID'"; return 1 ;; esac
    case "$ACTION" in enable|disable|block|unblock|reset) ;; *) err "unknown action '$ACTION'"; return 1 ;; esac
    if ! [[ "$IFACE" =~ ^[A-Za-z0-9_.@:-]{1,15}$ ]]; then err "invalid interface name"; return 1; fi

    local minor_dec=$(( (PID % 65500) + 1 ))
    local MINOR; MINOR=$(printf '%x' "$minor_dec")
    local MARK=$(( 0xD1000000 + minor_dec ))
    local CGPATH="du_limiter_$PID"

    case "$ACTION" in
    block)
        [ -d "/proc/$PID" ] || { err "process $PID is not running"; return 1; }
        ensure_chain filter "$BLOCK_CHAIN" OUTPUT first
        cgroup_attach "$PID" || return 1
        if ! iptables -C "$BLOCK_CHAIN" -m cgroup --path "$CGPATH" -j DROP 2>/dev/null; then
            ipt_both -A "$BLOCK_CHAIN" -m cgroup --path "$CGPATH" -j DROP || { err "iptables block rule failed"; return 1; }
        fi
        echo "Blocked process $PID"
        ;;
    unblock)
        del_rule_all filter "$BLOCK_CHAIN" -m cgroup --path "$CGPATH" -j DROP
        cgroup_release "$PID" "$MARK"
        echo "Unblocked process $PID"
        ;;
    disable)
        local dev
        del_rule_all mangle "$MARK_CHAIN" -m cgroup --path "$CGPATH" -j MARK --set-mark "$MARK"
        del_rule_all mangle "$MARK_CHAIN" -m cgroup --path "$CGPATH" -j CONNMARK --save-mark
        unshape_class "$IFB" "$MINOR" "$MARK"
        for dev in $(cat "$STATE_DIR/$PID.iface" 2>/dev/null) "$IFACE"; do
            unshape_class "$dev" "$MINOR" "$MARK"; cleanup_dev "$dev"
        done
        cleanup_dev "$IFB"
        rm -f "$STATE_DIR/$PID.iface"
        cgroup_release "$PID" "$MARK"
        echo "Disabled limits for process $PID"
        ;;
    reset)
        do_job "$IFACE" "$PID" 0 0 x x unblock >/dev/null
        do_job "$IFACE" "$PID" 0 0 x x disable >/dev/null
        echo "Reset process $PID"
        ;;
    enable)
        [ -d "/proc/$PID" ] || { err "process $PID is not running"; return 1; }
        [ -d "/sys/class/net/$IFACE" ] || { err "network adapter '$IFACE' not found"; return 1; }
        local num_re='^[0-9]+(\.[0-9]+)?$' down_rate="" up_rate=""
        [[ "$DOWN" =~ $num_re ]] || DOWN=0
        [[ "$UP" =~ $num_re ]] || UP=0
        # tc: kbps/mbps = kilo/mega BYTES per second, which is what the UI shows (KB/s, MB/s).
        if awk -v v="$DOWN" 'BEGIN{exit !(v > 0)}'; then
            if [ "$DL_UNIT" = "MB/s" ]; then down_rate="${DOWN}mbps"; else down_rate="${DOWN}kbps"; fi
        fi
        if awk -v v="$UP" 'BEGIN{exit !(v > 0)}'; then
            if [ "$UL_UNIT" = "MB/s" ]; then up_rate="${UP}mbps"; else up_rate="${UP}kbps"; fi
        fi

        # Start clean so changed limits/interfaces never leave stale classes behind.
        do_job "$IFACE" "$PID" 0 0 x x disable >/dev/null

        if [ -z "$down_rate" ] && [ -z "$up_rate" ]; then
            echo "No limit set for process $PID (both directions unlimited)"
            return 0
        fi

        cgroup_attach "$PID" || return 1
        ensure_chain mangle "$MARK_CHAIN" POSTROUTING last
        if ! { ipt_both -t mangle -A "$MARK_CHAIN" -m cgroup --path "$CGPATH" -j MARK --set-mark "$MARK" \
               && ipt_both -t mangle -A "$MARK_CHAIN" -m cgroup --path "$CGPATH" -j CONNMARK --save-mark; }; then
            err "iptables mark rule failed (is the xt_cgroup module available?)"; return 1
        fi
        echo "$IFACE" > "$STATE_DIR/$PID.iface"

        if [ -n "$up_rate" ]; then
            { ensure_htb_root "$IFACE" && shape_class "$IFACE" "$MINOR" "$MARK" "$up_rate"; } \
                || { err "failed to apply upload limit on $IFACE"; return 1; }
        fi
        if [ -n "$down_rate" ]; then
            { ensure_ifb "$IFACE" && shape_class "$IFB" "$MINOR" "$MARK" "$down_rate"; } \
                || { err "failed to apply download limit on $IFACE"; return 1; }
        fi
        echo "Limited process $PID: down=${down_rate:-unlimited} up=${up_rate:-unlimited} on $IFACE"
        ;;
    esac
}

main() {
    if [ "$(id -u)" -ne 0 ]; then err "must run as root"; exit 1; fi
    if [ ! -f "$CG_ROOT/cgroup.controllers" ]; then err "cgroup v2 (unified hierarchy) is required"; exit 1; fi
    local tool
    for tool in tc iptables ps awk; do have "$tool" || { err "required tool '$tool' is not installed"; exit 1; }; done
    mkdir -p "$STATE_DIR"

    local status=0
    if [ "${1:-}" = "--batch" ]; then
        shift
        while [ $# -ge 7 ]; do
            do_job "$1" "$2" "$3" "$4" "$5" "$6" "$7" || status=1
            shift 7
        done
    else
        [ $# -eq 7 ] || { err "expected 7 arguments, got $#"; exit 1; }
        do_job "$@" || status=1
    fi
    exit $status
}

main "$@"

#!/bin/bash
INTERFACE=$1
PID=$2
DOWN=$3
UP=$4
DL_UNIT=$5
UL_UNIT=$6
ACTION=$7

TC_DL_UNIT="kbit"
if [ "$DL_UNIT" == "MB/s" ]; then TC_DL_UNIT="mbit"; fi
TC_UL_UNIT="kbit"
if [ "$UL_UNIT" == "MB/s" ]; then TC_UL_UNIT="mbit"; fi

if [ -z "$DOWN" ] || [ "$DOWN" == "0" ]; then DOWN="10000"; TC_DL_UNIT="mbit"; fi
if [ -z "$UP" ] || [ "$UP" == "0" ]; then UP="10000"; TC_UL_UNIT="mbit"; fi

CLASS_MINOR_DEC=$(( (PID % 65500) + 1 ))
CLASS_MINOR=$(printf "%x" $CLASS_MINOR_DEC)
CLASS_ID="1:${CLASS_MINOR}"
# HANDLE_ID specifically fixes the QDISC limit crash
HANDLE_ID="${CLASS_MINOR}:"

CGROUP_DIR="/sys/fs/cgroup/du_limiter_$PID"

if [ -z "$PID" ]; then echo "Missing PID"; exit 1; fi

if [ "$ACTION" == "block" ]; then
    mkdir -p "$CGROUP_DIR"
    echo "$PID" > "$CGROUP_DIR/cgroup.procs" || true
    iptables -I OUTPUT -m cgroup --path "du_limiter_$PID" -j DROP || true
    echo "Blocked process $PID"
    exit 0
fi

if [ "$ACTION" == "unblock" ]; then
    iptables -D OUTPUT -m cgroup --path "du_limiter_$PID" -j DROP 2>/dev/null || true
    echo "Unblocked process $PID"
    exit 0
fi

if [ "$ACTION" == "disable" ]; then
    if [ -d "$CGROUP_DIR" ]; then
        echo $$ > "$CGROUP_DIR/cgroup.procs" 2>/dev/null || true
        rmdir "$CGROUP_DIR" 2>/dev/null || true
    fi
    tc class del dev "$INTERFACE" classid "$CLASS_ID" 2>/dev/null || true
    echo "Disabled limits for process $PID"
    exit 0
fi

if [ "$ACTION" == "enable" ]; then
    mkdir -p "$CGROUP_DIR"
    echo "$PID" > "$CGROUP_DIR/cgroup.procs" || true
    
    tc qdisc add dev "$INTERFACE" root handle 1: htb default 10 2>/dev/null || true
    
    # 2>/dev/null silences the harmless "quantum is small" warning so it doesn't trigger JS errors
    tc class replace dev "$INTERFACE" parent 1: classid "$CLASS_ID" htb rate "${DOWN}${TC_DL_UNIT}" ceil "${DOWN}${TC_DL_UNIT}" 2>/dev/null || exit 1
    tc qdisc replace dev "$INTERFACE" parent "$CLASS_ID" handle "$HANDLE_ID" tbf rate "${DOWN}${TC_DL_UNIT}" burst 32kbit latency 400ms 2>/dev/null || exit 1
    
    iptables -t mangle -D POSTROUTING -m cgroup --path "du_limiter_$PID" -j MARK --set-mark "$PID" 2>/dev/null || true
    iptables -t mangle -A POSTROUTING -m cgroup --path "du_limiter_$PID" -j MARK --set-mark "$PID" || exit 1
    
    tc filter replace dev "$INTERFACE" parent 1: protocol ip prio 1 handle "$PID" fw classid "$CLASS_ID" || exit 1
    
    echo "Successfully enabled limit for process $PID"
    exit 0
fi

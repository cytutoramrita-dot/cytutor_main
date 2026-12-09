#!/bin/sh
set -eu

: "${FLAG:?FLAG environment variable is required}"

printf '%s\n' "$FLAG" > /root/flag.txt
chown root:root /root/flag.txt
chmod 600 /root/flag.txt

exec /usr/sbin/sshd -D
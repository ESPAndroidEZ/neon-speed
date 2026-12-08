#!/usr/bin/env bash
# Prints the latest player feedback stored on the server (needs `tsh login`). Usage: scripts/read-feedback.sh [count]
set -euo pipefail
HOST=${HOST:-notcarlos.mosidealus.nl}
N=${1:-20}
[[ "$N" =~ ^[0-9]+$ ]] || { echo "count must be a number"; exit 1; }
tsh ssh "root@$HOST" "mysql --defaults-file=/etc/neonspeed-mysql/root.cnf -e \"SELECT f.id, f.created, f.kind, f.mailed, f.contact, f.meta, IFNULL(r.bytes, 0) AS replay_bytes, f.message FROM neonspeed.feedback f LEFT JOIN neonspeed.feedback_replay r ON r.feedback_id = f.id ORDER BY f.id DESC LIMIT $N\\G\""

#!/usr/bin/env bash
# Downloads the replay attached to a feedback message and re-runs it in Node (needs `tsh login`).
# Usage: scripts/fetch-replay.sh <feedback id> [replay-run options, e.g. --every 2 --at 42.5]
set -euo pipefail
HOST=${HOST:-notcarlos.mosidealus.nl}
ID=${1:-}
[[ "$ID" =~ ^[0-9]+$ ]] || { echo "usage: scripts/fetch-replay.sh <feedback id> [--every s] [--at s]"; exit 1; }
shift
cd "$(dirname "$0")/.."
mkdir -p logs/replays
tsh ssh "root@$HOST" "mysql --defaults-file=/etc/neonspeed-mysql/root.cnf -N -B -e \"SELECT data FROM neonspeed.feedback_replay WHERE feedback_id = $ID\"" | base64 -d > "logs/replays/$ID.json.gz"
[ -s "logs/replays/$ID.json.gz" ] || { echo "no replay attached to feedback #$ID"; rm -f "logs/replays/$ID.json.gz"; exit 1; }
echo "saved logs/replays/$ID.json.gz"
npx tsx scripts/replay-run.mts "logs/replays/$ID.json.gz" "$@"

#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

if [[ ! -f .local/codespaces/setup-complete ]]; then
  echo "Setup has not finished. Run: bash .devcontainer/setup.sh"
  exit 1
fi
mkdir -p .local/codespaces
# Prevent simultaneous lifecycle/manual startup from creating duplicate processes.
exec 9>.local/codespaces/start.lock
flock -n 9 || { echo "Startup is already in progress."; exit 0; }

export NODE_ENV=production HOST=0.0.0.0 PORT=3000
export MONGODB_URI='mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true'
export MONGODB_DB=friends_fridge RECOGNITION_URL=http://127.0.0.1:8001
export YOLO_DEVICE=cpu OMP_NUM_THREADS=2 MKL_NUM_THREADS=2

start_service() {
  local name="$1"; shift
  local pidfile=".local/codespaces/$name.pid"
  # /proc start-time protects against PID reuse after a container restart.
  if [[ -f "$pidfile" ]]; then
    read -r saved_pid saved_start < "$pidfile" || true
    if [[ "${saved_pid:-}" =~ ^[0-9]+$ && -r "/proc/$saved_pid/stat" ]] &&
       [[ "$(awk '{print $22}' "/proc/$saved_pid/stat")" == "${saved_start:-}" ]]; then
      echo "$name is already running."
      return
    fi
  fi
  nohup "$@" </dev/null >".local/codespaces/$name.log" 2>&1 9>&- &
  local child=$!
  printf '%s %s\n' "$child" "$(awk '{print $22}' "/proc/$child/stat")" > "$pidfile"
}

start_service mongo node database/local.js
ready=0
for attempt in $(seq 1 90); do
  if grep -q 'Local MongoDB ready' .local/codespaces/mongo.log; then ready=1; break; fi
  sleep 2
done
if [[ "$ready" != 1 ]]; then
  echo "Database did not become ready. Check .local/codespaces/mongo.log."
  exit 1
fi

start_service recognition .venv/bin/python -m uvicorn app:app --app-dir services/recognition --host 127.0.0.1 --port 8001 --workers 1
start_service web node server.js
for attempt in $(seq 1 90); do
  if curl -fsS http://127.0.0.1:3000/api/health >/dev/null &&
     curl -fsS http://127.0.0.1:8001/health >/dev/null; then
    echo "Website, MongoDB and real recognition service are ready."
    if [[ -n "${CODESPACE_NAME:-}" ]]; then
      echo "Website: https://${CODESPACE_NAME}-3000.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"
      echo "Only publish port 3000 after validation; keep MongoDB and YOLO private."
    fi
    exit 0
  fi
  sleep 2
done
echo "Services are still unavailable. Check .local/codespaces/*.log."
exit 1

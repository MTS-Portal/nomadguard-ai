#!/usr/bin/env bash
set -euo pipefail

# Probe if the dev server is already healthy
if curl -sf http://127.0.0.1:8080/ >/dev/null 2>&1; then
  exit 0
fi

# Start the dev server in the background
node scripts/with-app-env.mjs vite dev --host 0.0.0.0 --port 8080 > /tmp/app-startup.log 2>&1 &

# Wait briefly for the server to start
for i in $(seq 1 30); do
  if curl -sf http://127.0.0.1:8080/ >/dev/null 2>&1; then
    exit 0
  fi
  sleep 1
done

echo "Dev server failed to start. Check /tmp/app-startup.log" >&2
exit 1
#!/usr/bin/env bash
set -euo pipefail
if ! command -v gflow >/dev/null 2>&1; then
  echo 'gflow command not found. Run ./setup-linux.sh first.'
  exit 1
fi
echo 'Starting gflow local API on 127.0.0.1:8000. Keep this terminal open; Ctrl+C stops it.'
exec gflow serve --host 127.0.0.1 --port 8000

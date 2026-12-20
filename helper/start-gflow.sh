#!/usr/bin/env bash
set -euo pipefail
if ! command -v gflow >/dev/null 2>&1; then
  echo 'gflow command not found. Run ./setup-linux.sh first.'
  exit 1
fi
TOKEN_FILE="$HOME/.config/ryan-flow-automator/daemon.env"
if [ ! -f "$TOKEN_FILE" ]; then
  echo "Local daemon token is missing. Run ./setup-linux.sh first."
  exit 1
fi
set -a
. "$TOKEN_FILE"
set +a
export GFLOW_CLI_BROWSER_VISIBILITY=headless
echo 'Starting gflow local API on 127.0.0.1:8000 in forced headless mode. Unsupported UI-only shapes will fail instead of opening a visible Flow window.'
echo 'Keep this terminal open; Ctrl+C stops it.'
exec gflow serve --host 127.0.0.1 --port 8000

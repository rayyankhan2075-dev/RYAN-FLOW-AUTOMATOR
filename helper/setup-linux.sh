#!/usr/bin/env bash
set -euo pipefail

echo 'RYAN FLOW AUTOMATOR — Linux helper setup'
echo 'This installs third-party gflow-cli. It uses your own Google Flow account and image quota.'

if ! command -v uv >/dev/null 2>&1; then
  echo 'uv is not installed. Follow the official guide: https://docs.astral.sh/uv/getting-started/installation/'
  echo 'Then reopen the Linux terminal and run this script again.'
  exit 1
fi

uv tool install gflow-cli

echo 'Starting Google Flow sign-in. Complete the browser login if prompted.'
gflow auth login --browser chrome

CONFIG_DIR="$HOME/.config/ryan-flow-automator"
mkdir -p "$CONFIG_DIR"
chmod 700 "$CONFIG_DIR"
umask 077
TOKEN="$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))')"
printf 'GFLOW_DAEMON_TOKEN=%s\\n' "$TOKEN" > "$CONFIG_DIR/daemon.env"

echo
echo 'Local API security token (copy this into the extension Bearer token field):'
echo "$TOKEN"
echo
echo 'Setup complete. Start the service with ./start-gflow.sh and keep that terminal open.'

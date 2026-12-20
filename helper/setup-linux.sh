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

echo 'Setup complete. Start the service with ./start-gflow.sh and keep that terminal open.'

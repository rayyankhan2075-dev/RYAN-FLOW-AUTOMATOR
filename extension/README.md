# RYAN FLOW AUTOMATOR 2.0 — Images

This build is an extension client for the third-party **gflow-cli** local HTTP service. It does not automate the visible Flow prompt composer.

## Requirements
- Chrome/Chromium with Manifest V3 side panel support.
- A separate Linux/Windows/macOS environment with Python 3.11+ and the gflow-cli project installed.
- A Google Flow account and available credits. gflow-cli is third-party, beta software; its reverse-engineered integration can change.

## Start the local service
Follow the current install instructions at https://github.com/ffroliva/gflow-cli. Install the pinned dependencies required by that project's current release, authenticate using its documented profile/login flow, then start its HTTP server on port 8765. Configure a daemon bearer token using the documented `GFLOW_DAEMON_TOKEN` environment variable. The exact CLI flags can change between gflow-cli releases; use that repository's current `gflow serve --help` and README rather than copying stale commands.

The extension expects:
- `GET /v1/models`
- `POST /v1/images/generations`
- `POST /v1/images/edits`

## Install extension
1. Extract this repository ZIP.
2. Open `chrome://extensions`.
3. Enable Developer mode.
4. Select **Load unpacked** and choose the `extension` folder.
5. Open the extension side panel, set the local API URL/token, and test the connection.

## Important limitations
- The extension cannot launch the local gflow-cli process. It must already be running and reachable from the browser.
- ChromeOS requires a supported Linux environment for the helper; ChromeOS itself is not assumed to provide Python 3.11+.
- Some gflow-cli model/reference combinations may open a visible Flow browser session rather than run headlessly. Background-only operation is therefore not guaranteed for every model/reference combination.
- Reference uploads are sent as multipart image-edit requests. gflow-cli's own documented reference limits and model behavior apply.
- This integration has not been live-tested against the user's Google account or Chromebook. Do not treat a successful API connection test as proof that every model/reference combination works.
- Do not share account cookies, passwords, or session tokens with anyone.


## Local helper included in this branch

See [`../helper/README.md`](../helper/README.md) for ChromeOS Linux setup. The helper scripts install gflow-cli with uv, run the documented `gflow auth login --browser chrome` sign-in command, and launch `gflow serve --host 127.0.0.1 --port 8000`.

The extension now stores uploaded reference image bytes in IndexedDB rather than Chrome's small local-storage quota. References can be enabled or disabled per prompt card. Regenerate marks a prompt pending; press Start queue to submit it again. Stop waits for the current generation request to return. Generated image previews are session-only; downloads and the last ten run summaries remain available as described in the helper README.


**Important:** the included helper creates a private daemon token during setup and prints it in the Linux terminal. Paste that value into the extension's Bearer token field. Do not leave it blank: the server checks browser-extension requests using this token.

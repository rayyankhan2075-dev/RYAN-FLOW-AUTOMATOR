# RYAN FLOW AUTOMATOR — Local helper

## Chromebook / ChromeOS Linux setup

1. Enable the Linux development environment in ChromeOS Settings if it is not already enabled.
2. Open the Linux Terminal and open the extracted project folder in Linux files.
3. Run:

```bash
cd helper
chmod +x setup-linux.sh start-gflow.sh
./setup-linux.sh
```

4. The script installs the third-party PyPI package `gflow-cli` using `uv`, runs its documented Google authentication command, creates a private local API token, and prints that token. Complete sign-in in the browser if prompted. Copy the printed token.
5. Start the service whenever you want to use the extension:

```bash
./start-gflow.sh
```

Keep that terminal running. The service listens on port `8000` on the Linux container interfaces. The extension first tries `http://penguin.linux.test:8000`, ChromeOS's Linux-container hostname, then localhost fallbacks. The launcher sets `GFLOW_CLI_BROWSER_VISIBILITY=headless`: unsupported UI-only generation shapes fail instead of opening a visible Flow window. The one-time `gflow auth login` sign-in may still open a browser window.

If `uv` is not installed, follow the official installation guide: https://docs.astral.sh/uv/getting-started/installation/ . Reopen Terminal and run `./setup-linux.sh` again.

## Extension setup

1. In Chrome, open `chrome://extensions`.
2. Enable Developer mode.
3. Choose **Load unpacked** and select the project's `extension` folder.
4. Open the RYAN FLOW AUTOMATOR side panel.
5. Keep the API address `http://penguin.linux.test:8000`.
6. Paste the private token printed by `setup-linux.sh` into the Bearer token field. The daemon requires it for browser-extension requests.
7. Select **Test connection**.

## Important facts and limitations

- gflow-cli is third-party, not an official Google API. It automates Google Flow using your account; quotas and usage limits apply.
- gflow-cli documents a headless route only for specific measured combinations. Nano Banana 2.1 (`nano2`) supports the five classic aspect ratios and 1–4 outputs in its measured text-to-image path. Nano Banana 2 Lite (`nano2-lite`) and Nano Banana 3 (`nano3`) are documented as headless for 9:16, one output, without references. Other combinations are unsupported for headless generation.
- Nano Banana 2.1 (`nano2`) is the default because its measured headless text-to-image path supports all five classic aspect ratios and 1–4 outputs. If Nano Banana 2 Lite or Nano Banana 3 is selected with settings that their headless path does not support, the extension automatically switches the queue to Nano Banana 2.1 when the queued reference count is compatible (at most one per prompt). If more than one reference is selected for a prompt, the queue stops with a clear compatibility message. The launcher forces headless mode, so unsupported UI-only shapes should fail rather than open a visible Flow generation window.
- Per-prompt references can be selected in each queue card. They are sent as image-edit inputs, not registered as native Flow Characters. Native `@Character` mentions are not implemented by this extension.
- The queue is sequential. Stop takes effect after the current API request returns; it cannot safely cancel a generation already submitted to Flow.
- Generated images use sequence-based `001_v1`, `001_v2` naming. If automatic download is off, use each image's Download button.
- Large reference images are stored in extension IndexedDB. Queue metadata and the last ten run summaries are stored in Chrome extension storage. Large base64 previews do not persist across popup reloads.
- Source-level JavaScript syntax checks have passed. It has not been live-tested on the user's Chromebook or Google account. Verify the connection and one small image generation before a full queue.

# RYAN FLOW AUTOMATOR

## Character-reference upload workflow

The required per-prompt RYAN.png attachment sequence, ChromeOS picker behavior, verification rules, and known automation limitation are documented in [extension/CHARACTER-UPLOAD-WORKFLOW.md](extension/CHARACTER-UPLOAD-WORKFLOW.md).

**Do not treat the character upload as complete merely because Upload Media opened.** The queue must pause unless RYAN.png is attached to the prompt and verified before generation.

## Mandatory generation-settings priority

**The extension is the source of truth for Model, Aspect Ratio and Images per Prompt.** Google Flow's previously selected website settings must not override these three extension selections.

Before the Test 1 Prompt action sends a prompt, the extension attempts to:
1. Read the selected Model, Aspect Ratio and Images per Prompt from the extension.
2. Apply those exact values to the active Google Flow project.
3. Verify the visible Flow controls match the extension selections.
4. Only after successful verification, enter the prompt and click Generate.
5. Stop without sending the prompt if a control cannot be found, selected or verified.

**Important:** Settings synchronization and the character upload workflow require live Flow-session verification. Do not claim a feature is working based only on code or documentation.

## Flow settings not currently available

The inspected Flow settings menu did not expose Image Quality (Standard / 2K upscale) or Generation Speed (Slow / Balanced / Fast / Custom) controls. Those two extension preferences cannot currently be applied or verified in Flow.

## Current implementation status

- Extension settings UI and local saving: implemented.
- Model, aspect ratio and image-count synchronization: code added; live verification required.
- Character-reference upload: the current implementation still fails to detect an accessible file input after Upload Media in the user's live ChromeOS Flow session. Full automatic RYAN.png attachment is **not yet verified or complete**.
- Prompt queue: generation must stop if the character-reference attachment cannot be verified.
- Image-quality and generation-speed synchronization: unavailable in the inspected Flow UI.
- Per-prompt file naming such as 001_v1, 001_v2: not fully implemented or verified.

Never silently fall back to Flow's previous website settings or generate without a required character reference.

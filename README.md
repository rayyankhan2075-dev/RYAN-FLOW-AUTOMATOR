# RYAN FLOW AUTOMATOR

## Character-reference automation

The extension must use the one saved RYAN character image for every queued prompt. The user must not manually open Flow Gallery, select a local file, or click Add to prompt during normal queue operation.

The previous `+ → Upload Media → input[type=file]` implementation failed in the user's live ChromeOS Flow session because no accessible file input appeared. It is not the intended solution.

Google Flow help documents referencing uploaded project assets by typing `@` followed by the asset name. A third-party runtime investigation also reports an internal image-upload endpoint, but this endpoint is undocumented and must be verified in the user's active session before implementation. See [the character-reference workflow](extension/CHARACTER-UPLOAD-WORKFLOW.md).

**Do not claim automatic attachment is complete until the extension has uploaded the saved image into the active project, Flow has resolved it as an actual prompt reference, and a live generation test confirms it.** Stop the queue if reference attachment cannot be verified.

## Mandatory generation-settings priority

**The extension is the source of truth for Model, Aspect Ratio and Images per Prompt.** Google Flow's previously selected website settings must not override these three extension selections.

Before the Test 1 Prompt action sends a prompt, the extension attempts to:
1. Read the selected Model, Aspect Ratio and Images per Prompt from the extension.
2. Apply those exact values to the active Google Flow project.
3. Verify the visible Flow controls match the extension selections.
4. Only after successful verification, enter the prompt and click Generate.
5. Stop without sending the prompt if a control cannot be found, selected or verified.

## Flow settings not currently available

The inspected Flow settings menu did not expose Image Quality (Standard / 2K upscale) or Generation Speed (Slow / Balanced / Fast / Custom) controls. Those two extension preferences cannot currently be applied or verified in Flow.

## Current implementation status

- Extension settings UI and local saving: implemented.
- Model, aspect ratio and image-count synchronization: code added; live verification required.
- Character-reference upload and per-prompt attachment: not yet implemented/verified. The internal project-asset route is under investigation.
- Prompt queue: generation must stop if the character-reference attachment cannot be verified.
- Image-quality and generation-speed synchronization: unavailable in the inspected Flow UI.
- Per-prompt file naming such as 001_v1, 001_v2: not fully implemented or verified.

Never silently fall back to Flow's previous website settings or generate without a required character reference.

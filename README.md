# RYAN FLOW AUTOMATOR

## Mandatory generation-settings priority

**The extension is the source of truth for Model, Aspect Ratio and Images per Prompt.** Google Flow's previously selected website settings must not override these three extension selections.

Before the Test 1 Prompt action sends a prompt, the extension now attempts to:
1. Read the selected Model, Aspect Ratio and Images per Prompt from the extension.
2. Apply those exact values to the active Google Flow project.
3. Verify the visible Flow controls match the extension selections.
4. Only after successful verification, enter the prompt and click Generate.
5. Stop without sending the prompt if a control cannot be found, selected or verified.

Example: if the extension is set to Nano Banana 3, 16:9 and ×1, it must first apply and verify those settings in Flow, even if Flow was previously set to another model, aspect ratio or ×4.

**Important:** The new settings synchronization code has been committed but has not yet been verified against a live Flow session. Its selectors and menu interactions must be tested by the user before treating it as working.

## Flow settings not currently available

The inspected Flow settings menu did not expose Image Quality (Standard / 2K upscale) or Generation Speed (Slow / Balanced / Fast / Custom) controls. Those two extension preferences cannot currently be applied or verified in Flow. Do not claim they control the generated image until Flow exposes matching controls or a separate supported implementation is added.

## Current implementation status

- Extension settings UI and local saving: implemented.
- Model, aspect ratio and image-count synchronization: code added; live verification pending.
- Character-reference upload: the queue now opens Flow's Add ingredients control, passes the saved reference image to the image input, and checks for a visible attachment before allowing generation. This needs a live Flow-session test; Flow may change its UI or reject synthetic file-input events.
- Prompt queue: prompts are processed in order; each prompt with a saved character reference must pass the attachment check before Generate is clicked.
- Image-quality and generation-speed synchronization: unavailable in the inspected Flow UI.
- Per-prompt file naming such as 001_v1, 001_v2: not fully implemented or verified.

Never silently fall back to Flow's previous website settings when an extension-selected setting cannot be applied or verified.

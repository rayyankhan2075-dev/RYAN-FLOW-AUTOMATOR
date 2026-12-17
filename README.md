# RYAN FLOW AUTOMATOR

## Mandatory generation-settings priority

**The extension is the single source of truth for image-generation settings.** Google Flow's currently selected website settings must never override the values selected inside RYAN FLOW AUTOMATOR.

Before generating each prompt, the extension must:
1. Read the selected Model, Aspect Ratio, Images per Prompt, Image Quality, and Generation Speed from the extension.
2. Apply those exact values to the active Google Flow project.
3. Verify that Flow accepted each supported setting.
4. Only then submit the prompt and start generation.
5. Stop and report a clear error if a requested setting is unavailable or cannot be verified. Never silently fall back to Flow's previous website selection.

Example: if the extension is set to Nano Banana 3, 16:9, and ×1, it must generate one 16:9 image using Nano Banana 3 even if Flow was previously set to another model, aspect ratio, or ×4.

The same rule applies to every prompt in the queue. The extension's selected settings must be reapplied whenever needed so a website-side setting change cannot silently alter output.

## Current implementation status

The extension currently saves these settings in its UI, but it does **not yet** synchronize all of them with Flow. Therefore, the Test 1 Prompt action is intentionally blocked until the settings synchronization is implemented and verified. Do not remove this safety block by simply clicking Flow's Generate button; first implement and test the actual setting controls.

Character-reference uploading, full queue automation, image-quality/speed controls, and per-prompt file naming also require implementation and verification.

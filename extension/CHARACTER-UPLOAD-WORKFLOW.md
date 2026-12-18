# RYAN.png automatic attachment — required workflow

This document is the source of truth for the RYAN character-reference upload flow. Do not stop after opening **Upload Media**.

## Saved reference
- The extension already stores the user's selected character image as `characterReference.dataUrl`, with its original filename and MIME type.
- Use that saved image for every queued prompt. Do not ask the user to reselect it for every prompt.
- Do not attach a different character, use a generated substitute, or omit the reference silently.

## Exact Google Flow sequence

For EACH prompt, the extension must complete and verify this sequence before entering/clicking Generate:

1. Find the Google Flow prompt composer.
2. Click the **+** control beside the composer.
3. Click **Upload Media**.
4. The ChromeOS native file picker opens. The intended file is the saved `RYAN.png` in Downloads. The user has confirmed the Gallery interaction: select `RYAN.png`, then click **Open**.
5. After the native picker closes, Flow displays its Library/upload selection view. Find and select the newly uploaded `RYAN.png` (the preview must match the saved reference).
6. Complete the Library confirmation action. The user has described this as selecting `RYAN.png` and clicking the lower **Open** button; inspect the live UI because the supplied screenshot labels the visible bottom action **Add to prompt**. Never click a guessed button or assume these labels are interchangeable.
7. Click **Add to prompt** when that action is displayed.
8. Wait for the Library view to close and verify that the RYAN reference is visibly attached to the prompt composer.
9. Only after successful verification, enter the queued prompt and start generation.
10. Repeat the attachment process for every queued prompt.

## Non-negotiable safety behavior
- Never report success merely because the Upload Media menu opened or a file picker appeared.
- Never send a generation prompt until the reference is attached and verified.
- If any stage is missing, ambiguous, or cannot be automated, pause the queue with a stage-specific error. Do not skip the reference and do not continue to the next prompt.
- Avoid duplicate attachments if the same prompt is retried; inspect the composer first.
- Preserve all unrelated extension features and settings.

## ChromeOS native picker limitation — implementation warning

The Chromebook Gallery/file picker is browser/OS chrome UI, not ordinary page DOM. A content script cannot click inside that native dialog or choose a file from it. The previous implementation's attempt to find `input[type=file]` after clicking **Upload Media** failed in the user's live Flow session with: `Upload Media opened, but its image file input did not appear.`

Therefore:
- Do not implement an endless wait for a page input that is not present.
- Do not claim the complete flow is automated until the extension has a tested, supported way to provide the saved image to Flow.
- Investigate the actual Flow upload mechanism (including frames/shadow roots and any supported page-owned file input or upload API) before changing selectors.
- If Flow exposes a page-owned file input, use a supported extension/CDP file-input mechanism and verify the resulting Library asset. If Flow invokes only a native picker with no accessible page-owned input/API, normal content-script automation cannot silently choose the local file; explain the limitation rather than pretending it works.
- The user does not want to manually use Flow's attachment UI during normal queue runs. Any manual step used during diagnosis is temporary only.

## User-provided visual evidence
The user showed:
- ChromeOS file picker with `RYAN.png` in Downloads.
- After choosing the file and clicking **Open**, Google Flow shows a Library view containing `RYAN.png`, its character preview, and a bottom **Add to prompt** action.
Use these observations as the UI reference, but re-check the live UI because Flow can change.

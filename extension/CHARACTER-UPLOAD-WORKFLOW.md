# RYAN.png automatic reference attachment

## User requirement

The user selects and saves the RYAN character image once in the extension. After prompts are loaded, the extension must automatically make that saved image available to every queued prompt in the active Google Flow project.

Normal queue operation must NOT ask the user to open Flow's Gallery, choose a local file, click Open, or manually click Add to prompt. The extension sends the prompt and reference together. Generation must stop if the reference cannot be confirmed.

## Important distinction

The extension stores the image as `characterReference.dataUrl`. That is only local extension storage; it does not mean Flow has received the image. The old implementation tried to click **+ → Upload Media** and then find a page `input[type=file]`. In the user's live ChromeOS session, no accessible file input appeared. That approach is failed and must not be reused as the normal workflow.

## Investigated automatic route

Google's published Flow help says project assets can be referenced by typing `@` followed by the uploaded asset's name in the prompt box, and that uploaded images can be used as visual references/ingredients:
- https://support.google.com/flow/answer/16729550
- https://support.google.com/labs/answer/17093911

Public reverse-engineering projects report an internal Flow image-upload endpoint:
- `POST https://aisandbox-pa.googleapis.com/v1/flow/uploadImage`
- JSON body includes `clientContext: { projectId, tool: "PINHOLE" }` and `imageBytes` (raw Base64 without the data URL prefix).
- A successful response includes `media.name` and `workflow.metadata.displayName`.

This is an undocumented internal endpoint, not a supported public API. It can change, and its authentication/session requirements must be verified in the user's actual Flow session before relying on it. Do not hardcode tokens, cookies, project IDs, or media IDs. Do not bypass reCAPTCHA, quotas, billing, or access controls.

## Intended implementation sequence

1. Read the saved image from extension storage.
2. Identify the active Flow project's real project ID and the authenticated session using the active browser session.
3. Upload the saved image to that project using Flow's own authenticated session, only if the current endpoint and response are verified.
4. Confirm the uploaded project asset exists and identify its exact display name/media ID from the response.
5. For each queued prompt, attach/select that exact project asset using Flow's supported `@asset-name` reference mechanism or another verified UI state transition.
6. Verify the composer actually contains the reference asset before submitting the prompt.
7. Generate only after verification; otherwise pause the queue with a stage-specific error.
8. Reuse the uploaded asset for later prompts in the same project; re-upload only if the project changes or Flow confirms the asset is unavailable.

## Verification requirements

- Do not infer successful upload from an HTTP request being sent; require a successful response with a media ID.
- Do not infer successful attachment from merely inserting the text `@RYAN.png`; confirm Flow resolves/selects the actual asset in the prompt.
- Do not claim success from code inspection alone. Test in the user's live Flow session.
- Do not generate if the reference is missing, ambiguous, or unverified.
- Preserve the existing model/aspect-ratio/image-count settings, prompt queue, and auto-download behavior.

## Current status

The native-picker implementation is known to fail and is not the intended solution. The project-asset upload plus `@asset-name` route is a promising investigation based on public Flow help and third-party runtime research, but it is NOT yet implemented or verified in the user's account. No code should be changed to assume this route works until upload authentication, active project identification, and prompt-reference selection are confirmed.

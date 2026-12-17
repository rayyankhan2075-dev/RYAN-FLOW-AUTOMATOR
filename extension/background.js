// Open RYAN FLOW AUTOMATOR in Chrome Side Panel
chrome.sidePanel.setPanelBehavior({
  openPanelOnActionClick: true
});

// Keep the intended filename for each extension-initiated image download.
// Chrome's filename suggestion event is used as a second, explicit safeguard.
const pendingImageNames = new Map();

chrome.downloads.onDeterminingFilename.addListener((downloadItem, suggest) => {
  const intended = pendingImageNames.get(downloadItem.url);
  if (intended) {
    pendingImageNames.delete(downloadItem.url);
    suggest({
      filename: intended,
      conflictAction: "uniquify"
    });
    return;
  }
  suggest();
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.action !== "RYAN_DOWNLOAD_IMAGE") return;

  (async () => {
    try {
      if (!message.url || !/^https?:/i.test(message.url)) {
        throw new Error("Image URL is not a direct HTTP(S) URL.");
      }

      const clean = value => String(value || "")
        .replace(/[\\\\/:*?"<>|]/g, "-")
        .trim();

      const folder = clean(message.folder) || "RYAN FLOW OUTPUT";
      const filename = clean(message.filename) || "image.webp";
      const relativePath = folder + "/" + filename;

      pendingImageNames.set(message.url, relativePath);
      const downloadId = await chrome.downloads.download({
        url: message.url,
        filename: relativePath,
        conflictAction: "uniquify",
        saveAs: false
      });

      sendResponse({ ok: true, downloadId, filename: relativePath });
    } catch (error) {
      sendResponse({
        ok: false,
        error: error?.message || String(error)
      });
    }
  })();

  return true;
});

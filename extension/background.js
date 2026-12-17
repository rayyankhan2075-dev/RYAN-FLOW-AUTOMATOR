// Open RYAN FLOW AUTOMATOR in Chrome Side Panel
chrome.sidePanel.setPanelBehavior({
  openPanelOnActionClick: true
});

// Automatic sequential download numbering
let downloadQueue = Promise.resolve();

chrome.downloads.onDeterminingFilename.addListener((downloadItem, suggest) => {
  downloadQueue = downloadQueue.then(async () => {
    try {
      const saved = await chrome.storage.local.get("nextDownloadNumber");
      const number = saved.nextDownloadNumber || 1;

      const originalName = downloadItem.filename.split(/[\\\\/]/).pop();
      const extension = originalName.includes(".")
        ? originalName.split(".").pop()
        : "file";

      const paddedNumber = String(number).padStart(3, "0");

      await chrome.storage.local.set({
        nextDownloadNumber: number + 1
      });

      suggest({
        filename: `RYAN FLOW OUTPUT/${paddedNumber}.${extension}`,
        conflictAction: "uniquify"
      });
    } catch (error) {
      console.error("Download naming error:", error);
      suggest();
    }
  });
});

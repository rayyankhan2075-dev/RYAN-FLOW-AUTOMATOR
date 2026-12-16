
document.addEventListener("DOMContentLoaded", async () => {
  const fields = [
    "mode", "speed", "model", "thinking",
    "ratio", "count", "quality", "prompts"
  ];

  const status = document.getElementById("status");
  let saveTimer;

  async function loadSettings() {
    const saved = await chrome.storage.local.get(fields);

    fields.forEach(id => {
      const element = document.getElementById(id);
      if (element && saved[id] !== undefined) {
        element.value = saved[id];
      }
    });
  }

  async function saveSettings() {
    const settings = {};

    fields.forEach(id => {
      const element = document.getElementById(id);
      if (element) settings[id] = element.value;
    });

    await chrome.storage.local.set(settings);
    status.textContent = "All settings saved.";
  }

  await loadSettings();

  fields.forEach(id => {
    const element = document.getElementById(id);
    if (!element) return;

    element.addEventListener("input", () => {
      clearTimeout(saveTimer);
      status.textContent = "Saving...";
      saveTimer = setTimeout(saveSettings, 400);
    });

    element.addEventListener("change", saveSettings);
  });

  document.getElementById("save").addEventListener("click", saveSettings);

  document.getElementById("promptFile").addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;

    document.getElementById("prompts").value = await file.text();
    await saveSettings();
    status.textContent = "Prompts loaded and saved.";
  });

  async function testFlowConnection(tabId) {
    for (let attempt = 0; attempt < 12; attempt++) {
      try {
        const result = await chrome.tabs.sendMessage(tabId, {
          action: "RYAN_FLOW_TEST"
        });

        if (result && result.connected) {
          const promptStatus = result.promptBoxFound
            ? "Prompt box detected"
            : "Prompt box not detected";

          const buttonStatus = result.generateButtonFound
            ? "Generate button detected"
            : "Generate button not detected";

          status.textContent = `${promptStatus}. ${buttonStatus}.`;
          return;
        }
      } catch (error) {
        // The Flow page may still be loading.
      }

      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    status.textContent =
      "Connection test failed. Make sure Google Flow is fully loaded.";
  }

  document.getElementById("openFlow").addEventListener("click", async () => {
    status.textContent = "Opening Google Flow...";

    const tabs = await chrome.tabs.query({
      url: "https://labs.google/fx/tools/flow*"
    });

    let tab;

    if (tabs.length > 0) {
      tab = tabs[0];
      await chrome.tabs.update(tab.id, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
    } else {
      tab = await chrome.tabs.create({
        url: "https://labs.google/fx/tools/flow"
      });
    }

    status.textContent = "Checking Google Flow connection...";
    await testFlowConnection(tab.id);
  });

  document.getElementById("start").addEventListener("click", async () => {
    await saveSettings();

    const prompts = document.getElementById("prompts").value
      .split("\n")
      .map(p => p.trim())
      .filter(Boolean);

    status.textContent = prompts.length
      ? `${prompts.length} prompts ready. Automatic generation is not active yet.`
      : "Please enter prompts first.";
  });

  document.getElementById("stop").addEventListener("click", () => {
    status.textContent = "Queue stopped.";
  });
});


document.addEventListener("DOMContentLoaded", async () => {
  const fields = [
    "mode", "speed", "model", "thinking",
    "ratio", "count", "quality", "prompts"
  ];

  const status = document.getElementById("status");
  let saveTimer;

  // Load saved settings
  async function loadSettings() {
    const saved = await chrome.storage.local.get(fields);

    fields.forEach(id => {
      const element = document.getElementById(id);
      if (element && saved[id] !== undefined) {
        element.value = saved[id];
      }
    });
  }

  // Save settings automatically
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

  // Manual save
  document.getElementById("save").addEventListener("click", saveSettings);

  // Prompt file upload
  document.getElementById("promptFile").addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;

    document.getElementById("prompts").value = await file.text();
    await saveSettings();
    status.textContent = "Prompts loaded and saved.";
  });

  // Open Google Flow
  document.getElementById("openFlow").addEventListener("click", async () => {
    await chrome.tabs.create({
      url: "https://labs.google/fx/tools/flow"
    });
  });

  // Queue preparation
  document.getElementById("start").addEventListener("click", async () => {
    await saveSettings();

    const prompts = document.getElementById("prompts").value
      .split("\n")
      .map(p => p.trim())
      .filter(Boolean);

    status.textContent = prompts.length
      ? `${prompts.length} prompts ready.`
      : "Please enter prompts first.";
  });

  document.getElementById("stop").addEventListener("click", () => {
    status.textContent = "Queue stopped.";
  });
});

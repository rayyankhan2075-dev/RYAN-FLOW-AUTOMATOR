
document.addEventListener("DOMContentLoaded", async () => {
  const fields = [
    "mode",
    "speed",
    "model",
    "thinking",
    "ratio",
    "count",
    "quality",
    "prompts"
  ];

  const status = document.getElementById("status");

  // Load saved settings
  const saved = await chrome.storage.local.get(fields);

  fields.forEach((id) => {
    const element = document.getElementById(id);
    if (element && saved[id] !== undefined) {
      element.value = saved[id];
    }
  });

  // Save settings
  document.getElementById("save").addEventListener("click", async () => {
    const settings = {};

    fields.forEach((id) => {
      const element = document.getElementById(id);
      if (element) settings[id] = element.value;
    });

    await chrome.storage.local.set(settings);
    status.textContent = "Settings saved successfully!";
  });

  // Upload prompt text file
  document.getElementById("promptFile").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const text = await file.text();
    document.getElementById("prompts").value = text;
    status.textContent = "Prompt file loaded successfully.";
  });

  // Open Google Flow
  document.getElementById("openFlow").addEventListener("click", async () => {
    await chrome.tabs.create({
      url: "https://labs.google/fx/tools/flow"
    });

    status.textContent = "Google Flow opened.";
  });

  // Queue controls — interface only for now
  document.getElementById("start").addEventListener("click", () => {
    const prompts = document.getElementById("prompts").value
      .split("\n")
      .map(prompt => prompt.trim())
      .filter(Boolean);

    if (prompts.length === 0) {
      status.textContent = "Please enter or upload prompts first.";
      return;
    }

    status.textContent =
      `${prompts.length} prompts ready. Actual Flow automation is not connected yet.`;
  });

  document.getElementById("stop").addEventListener("click", () => {
    status.textContent = "Queue stopped.";
  });
});

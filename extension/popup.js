
document.addEventListener("DOMContentLoaded", async () => {
  const fields = ["mode", "model", "ratio", "count", "prompts"];
  const status = document.getElementById("status");

  // Load previously saved settings
  const saved = await chrome.storage.local.get(fields);

  fields.forEach((id) => {
    const element = document.getElementById(id);
    if (saved[id] !== undefined) {
      element.value = saved[id];
    }
  });

  // Save settings
  document.getElementById("save").addEventListener("click", async () => {
    const settings = {};

    fields.forEach((id) => {
      settings[id] = document.getElementById(id).value;
    });

    await chrome.storage.local.set(settings);
    status.textContent = "Settings saved successfully!";
  });

  // Open Google Flow
  document.getElementById("openFlow").addEventListener("click", async () => {
    await chrome.tabs.create({
      url: "https://labs.google/fx/tools/flow"
    });

    status.textContent = "Google Flow opened.";
  });
});

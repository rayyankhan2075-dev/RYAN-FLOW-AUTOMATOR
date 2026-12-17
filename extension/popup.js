document.addEventListener("DOMContentLoaded", async () => {
  const $ = id => document.getElementById(id);
  const status = $("status");
  let queue = [];
  let characterReferenceName = "";
  let autoDownload = true;
  let refreshEvery = "off";

  function setStatus(message) { status.textContent = message; }

  function setSegmentButtons(selector, activeValue, dataKey) {
    document.querySelectorAll(selector).forEach(button => {
      button.classList.toggle("active", button.dataset[dataKey] === String(activeValue));
    });
  }

  async function saveSettings() {
    const settings = {
      destinationFolder: $("folderName").value.trim(),
      autoDownload,
      refreshEvery,
      promptDraft: $("prompts").value
    };
    await chrome.storage.local.set(settings);
    setStatus("Settings saved.");
  }

  async function loadSettings() {
    const saved = await chrome.storage.local.get([
      "destinationFolder", "autoDownload", "refreshEvery", "promptDraft"
    ]);
    $("folderName").value = saved.destinationFolder || "";
    $("prompts").value = saved.promptDraft || "";
    autoDownload = saved.autoDownload !== false;
    refreshEvery = saved.refreshEvery || "off";
    setSegmentButtons("#autoOn, #autoOff", autoDownload ? "on" : "off", "id");
    $("autoOn").classList.toggle("active", autoDownload);
    $("autoOff").classList.toggle("active", !autoDownload);
    setSegmentButtons(".refresh-choice", refreshEvery, "value");
  }

  function renderQueue() {
    const list = $("queueList");
    $("queueCount").textContent = "(" + queue.length + ")";
    list.replaceChildren();

    if (!queue.length) {
      const empty = document.createElement("p");
      empty.className = "note";
      empty.textContent = "Your prompts will appear here after you click Load Prompts.";
      list.appendChild(empty);
      return;
    }

    queue.forEach((item, index) => {
      const card = document.createElement("article");
      card.className = "queue-item";

      const top = document.createElement("div");
      top.className = "queue-top";
      const number = document.createElement("span");
      number.className = "queue-number";
      number.textContent = "Prompt " + String(index + 1).padStart(3, "0");
      const remove = document.createElement("button");
      remove.className = "secondary small-button";
      remove.type = "button";
      remove.textContent = "Remove";
      remove.addEventListener("click", () => {
        queue.splice(index, 1);
        renderQueue();
        setStatus("Prompt removed from queue.");
      });
      top.append(number, remove);

      const prompt = document.createElement("div");
      prompt.className = "queue-prompt";
      prompt.textContent = item.prompt;

      const ref = document.createElement("div");
      ref.className = "queue-ref";
      ref.textContent = characterReferenceName
        ? "Character reference: " + characterReferenceName + " (shared)"
        : "Character reference: none selected";

      card.append(top, prompt, ref);
      list.appendChild(card);
    });
  }

  await loadSettings();

  $("settingsToggle").addEventListener("click", () => {
    const panel = $("settingsPanel");
    panel.hidden = !panel.hidden;
    $("settingsToggle").setAttribute("aria-expanded", String(!panel.hidden));
  });

  $("autoOn").addEventListener("click", () => {
    autoDownload = true;
    $("autoOn").classList.add("active");
    $("autoOff").classList.remove("active");
  });
  $("autoOff").addEventListener("click", () => {
    autoDownload = false;
    $("autoOff").classList.add("active");
    $("autoOn").classList.remove("active");
  });

  document.querySelectorAll(".refresh-choice").forEach(button => {
    button.addEventListener("click", () => {
      refreshEvery = button.dataset.value;
      setSegmentButtons(".refresh-choice", refreshEvery, "value");
    });
  });

  $("saveSettings").addEventListener("click", saveSettings);
  $("folderName").addEventListener("input", () => setStatus("Folder name changed. Save settings to keep it."));
  $("prompts").addEventListener("input", () => {
    chrome.storage.local.set({ promptDraft: $("prompts").value });
  });

  $("characterRef").addEventListener("change", event => {
    const file = event.target.files && event.target.files[0];
    characterReferenceName = file ? file.name : "";
    $("referenceStatus").textContent = file
      ? "Selected: " + file.name + ". This reference is shown for every queued prompt."
      : "No character reference selected.";
    renderQueue();
    setStatus(file ? "Character reference selected for this session." : "Character reference cleared.");
  });

  $("loadPrompts").addEventListener("click", () => {
    const prompts = $("prompts").value
      .split(/\r?\n/)
      .map(prompt => prompt.trim())
      .filter(Boolean);
    queue = prompts.map(prompt => ({ prompt }));
    renderQueue();
    setStatus(queue.length + " prompts loaded into the queue.");
  });

  $("openFlow").addEventListener("click", async () => {
    setStatus("Opening Google Flow...");
    try {
      const tabs = await chrome.tabs.query({ url: "https://labs.google/fx/tools/flow*" });
      if (tabs.length) {
        const tab = tabs[0];
        await chrome.tabs.update(tab.id, { active: true });
        await chrome.windows.update(tab.windowId, { focused: true });
      } else {
        await chrome.tabs.create({ url: "https://labs.google/fx/tools/flow" });
      }
      setStatus("Google Flow tab opened. Page connection can be tested next.");
    } catch (error) {
      setStatus("Could not open Flow: " + error.message);
    }
  });

  $("startQueue").addEventListener("click", async () => {
    await saveSettings();
    if (!queue.length) {
      setStatus("Please enter prompts and click Load Prompts first.");
      return;
    }
    setStatus(queue.length + " prompts are queued. Automatic Flow generation is not implemented yet.");
  });

  $("stopQueue").addEventListener("click", () => {
    setStatus("Queue stopped. No generation is running in this UI build.");
  });

  renderQueue();
});
document.addEventListener("DOMContentLoaded", async () => {
  const $ = id => document.getElementById(id);
  const status = $("status");
  let queue = [];
  let characterReference = null;
  let autoDownload = true;
  let refreshEvery = "off";
  const settingDefaults = {
    model: "nano-banana-3",
    aspectRatio: "16:9",
    imagesPerPrompt: "1",
    imageQuality: "standard",
    generationSpeed: "balanced"
  };
  const generationSettings = { ...settingDefaults };

  function setStatus(message) { status.textContent = message; }

  function setChoice(group, value) {
    generationSettings[group] = String(value);
    const container = document.querySelector('[data-setting="' + group + '"]');
    if (!container) return;
    container.querySelectorAll("button[data-value]").forEach(button => {
      button.classList.toggle("active", button.dataset.value === String(value));
    });
  }

  function setSegmentButtons(selector, activeValue, dataKey) {
    document.querySelectorAll(selector).forEach(button => {
      button.classList.toggle("active", button.dataset[dataKey] === String(activeValue));
    });
  }

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Could not read the selected image."));
      reader.readAsDataURL(file);
    });
  }

  async function saveSettings() {
    await chrome.storage.local.set({
      ...generationSettings,
      destinationFolder: $("folderName").value.trim(),
      autoDownload,
      refreshEvery,
      promptDraft: $("prompts").value,
      promptQueue: queue,
      characterReference
    });
    setStatus("Settings and current queue saved.");
  }

  async function loadSettings() {
    const saved = await chrome.storage.local.get([
      ...Object.keys(settingDefaults), "destinationFolder", "autoDownload",
      "refreshEvery", "promptDraft", "promptQueue", "characterReference"
    ]);
    $("folderName").value = saved.destinationFolder || "";
    $("prompts").value = saved.promptDraft || "";
    autoDownload = saved.autoDownload !== false;
    refreshEvery = saved.refreshEvery || "off";
    characterReference = saved.characterReference || null;
    queue = Array.isArray(saved.promptQueue) ? saved.promptQueue : [];

    Object.keys(settingDefaults).forEach(key => {
      setChoice(key, saved[key] !== undefined ? saved[key] : settingDefaults[key]);
    });
    $("autoOn").classList.toggle("active", autoDownload);
    $("autoOff").classList.toggle("active", !autoDownload);
    setSegmentButtons(".refresh-choice", refreshEvery, "value");

    if (characterReference) {
      $("referenceStatus").textContent =
        "Saved character reference: " + characterReference.name + ". It will be associated with every loaded prompt.";
    }
    renderQueue();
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
      remove.addEventListener("click", async () => {
        queue.splice(index, 1);
        renderQueue();
        await chrome.storage.local.set({ promptQueue: queue });
        setStatus("Prompt removed from queue.");
      });
      top.append(number, remove);
      const prompt = document.createElement("div");
      prompt.className = "queue-prompt";
      prompt.textContent = item.prompt;
      const ref = document.createElement("div");
      ref.className = "queue-ref";
      ref.textContent = item.characterReference
        ? "Character reference attached: " + item.characterReference.name
        : "Character reference: none";
      card.append(top, prompt, ref);
      list.appendChild(card);
    });
  }

  await loadSettings();

  document.querySelectorAll("[data-setting] button[data-value]").forEach(button => {
    button.addEventListener("click", () => {
      const group = button.closest("[data-setting]").dataset.setting;
      setChoice(group, button.dataset.value);
      setStatus(group + " selected: " + button.textContent.trim() + ". Save settings to keep it.");
    });
  });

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

  $("characterRef").addEventListener("change", async event => {
    const file = event.target.files && event.target.files[0];
    if (!file) {
      characterReference = null;
      $("referenceStatus").textContent = "No character reference selected.";
      return;
    }
    if (!file.type.startsWith("image/")) {
      setStatus("Please select an image file.");
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setStatus("Please choose a character image smaller than 5 MB.");
      event.target.value = "";
      return;
    }
    try {
      const dataUrl = await readFileAsDataURL(file);
      characterReference = { name: file.name, type: file.type, dataUrl };
      await chrome.storage.local.set({ characterReference });
      $("referenceStatus").textContent =
        "Selected and saved: " + file.name + ". This image will be attached to every prompt when you load the queue.";
      setStatus("Character reference saved.");
      if (queue.length) {
        queue = queue.map(item => ({ ...item, characterReference }));
        await chrome.storage.local.set({ promptQueue: queue });
        renderQueue();
      }
    } catch (error) {
      setStatus(error.message);
    }
  });

  $("loadPrompts").addEventListener("click", async () => {
    const prompts = $("prompts").value.split(/\r?\n/).map(prompt => prompt.trim()).filter(Boolean);
    queue = prompts.map(prompt => ({
      prompt,
      characterReference: characterReference
        ? { name: characterReference.name, type: characterReference.type, dataUrl: characterReference.dataUrl }
        : null
    }));
    await chrome.storage.local.set({ promptQueue: queue });
    renderQueue();
    setStatus(queue.length + " prompts loaded. " +
      (characterReference ? "Character reference attached to every prompt." : "No character reference selected."));
  });

  $("openFlow").addEventListener("click", async () => {
    setStatus("Opening Google Flow...");
    try {
      const tabs = await chrome.tabs.query({ url: "https://flow.google.com/*" });
      if (tabs.length) {
        const tab = tabs[0];
        await chrome.tabs.update(tab.id, { active: true });
        await chrome.windows.update(tab.windowId, { focused: true });
      } else {
        await chrome.tabs.create({ url: "https://flow.google.com/" });
      }
      setStatus("Google Flow tab opened. Automatic page control is not active yet.");
    } catch (error) {
      setStatus("Could not open Flow: " + error.message);
    }
  });

  $("testFlow").addEventListener("click", async () => {
    const button = $("testFlow");
    const connectionStatus = $("connectionStatus");
    const showResult = message => {
      setStatus(message);
      if (connectionStatus) connectionStatus.textContent = message;
    };
    button.disabled = true;
    button.textContent = "Testing...";
    showResult("Checking Google Flow connection...");
    try {
      const tabs = await chrome.tabs.query({});
      const tab = tabs.find(item =>
        typeof item.url === "string" &&
        item.url.startsWith("https://flow.google.com/")
      );
      if (!tab) {
        showResult("Flow tab not found. Open Google Flow first, then test again.");
        return;
      }
      const injected = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const visible = element => {
            const rect = element.getBoundingClientRect();
            const style = getComputedStyle(element);
            return rect.width > 0 && rect.height > 0 &&
              style.display !== "none" && style.visibility !== "hidden";
          };
          // Read the menu only if the user has opened it manually.
          // This diagnostic never clicks or changes Flow controls.
          const settingsMenuOptions = [...document.querySelectorAll(
            'button, [role="menuitem"], [role="option"], [role="radio"], [role="menu"], [role="listbox"], mat-option, [role="dialog"]'
          )].filter(visible).map(element => ({
            tag: element.tagName.toLowerCase(),
            role: element.getAttribute("role") || "",
            aria: element.getAttribute("aria-label") || "",
            text: (element.innerText || element.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 140),
            selected: element.getAttribute("aria-selected") || element.getAttribute("aria-checked") || "",
            cls: String(element.className || "").slice(0, 100)
          })).filter(item =>
            item.text || item.aria
          ).filter(item =>
            /nano|banana|aspect|ratio|\\bx[1-4]\\b|standard|2k|upscale|slow|balanced|fast|custom|model|image/i.test(
              item.text + " " + item.aria + " " + item.cls
            )
          ).slice(-60);
          const modelControl = document.querySelector('button[aria-label="Select model family"]');
          const ratioControl = document.querySelector('button[aria-label^="Aspect ratio:"]');
          let settingsRoot = modelControl;
          while (settingsRoot && ratioControl && !settingsRoot.contains(ratioControl)) {
            settingsRoot = settingsRoot.parentElement;
          }
          const settingsPanelControls = settingsRoot ? [...settingsRoot.querySelectorAll(
            'button, [role="button"], [role="radio"], [role="option"], [role="switch"], [aria-pressed], [class*="toggle"]'
          )].filter(visible).map(element => ({
            tag: element.tagName.toLowerCase(),
            role: element.getAttribute("role") || "",
            aria: element.getAttribute("aria-label") || "",
            text: (element.innerText || element.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 100),
            selected: element.getAttribute("aria-pressed") || element.getAttribute("aria-selected") || element.getAttribute("aria-checked") || "",
            cls: String(element.className || "").slice(0, 140),
            html: element.outerHTML.slice(0, 260)
          })).slice(0, 100) : [];
          const fields = [...document.querySelectorAll(
            'textarea, input:not([type="file"]), [contenteditable="true"], [role="textbox"]'
          )].filter(visible);
          const buttons = [...document.querySelectorAll(
            'button, [role="button"]'
          )].filter(visible);
          const namedGenerateButton = buttons.find(button => {
            const label = [
              button.innerText,
              button.getAttribute("aria-label"),
              button.getAttribute("title"),
              button.getAttribute("data-tooltip")
            ].filter(Boolean).join(" ").toLowerCase().trim();
            return /\b(generate|generate image|start generation|submit|send)\b/i.test(label);
          });
          const focusable = [...document.querySelectorAll(
            'button, [role="button"], input:not([type="hidden"]):not([type="file"]), textarea, [contenteditable="true"], select, a[href], [tabindex]:not([tabindex="-1"])'
          )].filter(element => visible(element) && !element.disabled);
          const promptIndex = fields.length ? focusable.indexOf(fields[0]) : -1;
          const nextTabStops = promptIndex >= 0
            ? focusable.slice(promptIndex + 1, promptIndex + 8).map((element, index) => {
                const label = [
                  element.innerText,
                  element.getAttribute("aria-label"),
                  element.getAttribute("title"),
                  element.getAttribute("data-tooltip")
                ].filter(Boolean).join(" ").trim();
                return (index + 1) + ": " + (label || element.tagName.toLowerCase() + (element.querySelector("svg") ? " (icon)" : ""));
              })
            : [];
          let arrowActionButton = null;
          if (fields.length) {
            const fieldRect = fields[0].getBoundingClientRect();
            arrowActionButton = buttons.find(button => {
              const rect = button.getBoundingClientRect();
              const hasIcon = !!button.querySelector("svg");
              const nearPrompt = rect.left >= fieldRect.left - 40 &&
                rect.right <= fieldRect.right + 80 &&
                rect.top >= fieldRect.top - 100 &&
                rect.bottom <= fieldRect.bottom + 120;
              return hasIcon && nearPrompt;
            }) || null;
          }
          const actionButton = namedGenerateButton || arrowActionButton;
          const nearbyControls = fields.length ? buttons
            .map(button => {
              const rect = button.getBoundingClientRect();
              const fieldRect = fields[0].getBoundingClientRect();
              const label = [
                button.innerText,
                button.getAttribute("aria-label"),
                button.getAttribute("title"),
                button.getAttribute("data-tooltip")
              ].filter(Boolean).join(" ").replace(/\\s+/g, " ").trim();
              const nearPrompt = rect.bottom >= fieldRect.top - 180 &&
                rect.top <= fieldRect.bottom + 180 &&
                rect.left >= fieldRect.left - 100 &&
                rect.left <= fieldRect.right + 100;
              return nearPrompt && label ? label.slice(0, 90) : null;
            }).filter(Boolean).slice(0, 25) : [];
          const nearbyElements = fields.length ? [...document.querySelectorAll(
            'button, [role], [aria-label], [title], [tabindex], [class*="select"], [class*="option"], [class*="menu"], [class*="trigger"]'
          )].filter(element => {
            if (!visible(element)) return false;
            const rect = element.getBoundingClientRect();
            const fieldRect = fields[0].getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 &&
              rect.bottom >= fieldRect.top - 260 &&
              rect.top <= fieldRect.bottom + 260 &&
              rect.left >= fieldRect.left - 180 &&
              rect.left <= fieldRect.right + 180;
          }).map(element => {
            const rect = element.getBoundingClientRect();
            return {
              tag: element.tagName.toLowerCase(),
              role: element.getAttribute("role") || "",
              aria: element.getAttribute("aria-label") || "",
              title: element.getAttribute("title") || "",
              text: (element.innerText || element.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 100),
              className: String(element.className || "").slice(0, 100),
              x: Math.round(rect.left), y: Math.round(rect.top),
              w: Math.round(rect.width), h: Math.round(rect.height)
            };
          }).slice(0, 50) : [];
          const composerText = fields.length
            ? ((fields[0].parentElement && fields[0].parentElement.parentElement &&
                fields[0].parentElement.parentElement.innerText) || "").replace(/\\s+/g, " ").trim().slice(0, 700)
            : "";
          const active = document.activeElement;
          const activeElementInfo = active ? {
            tag: active.tagName,
            role: active.getAttribute("role") || "",
            ariaLabel: active.getAttribute("aria-label") || "",
            title: active.getAttribute("title") || "",
            text: (active.innerText || active.textContent || "").trim().slice(0, 60),
            html: active.outerHTML.slice(0, 350)
          } : null;
          return {
            pageTitle: document.title,
            settingsTriggerFound: false,
            settingsMenuOptions,
            settingsPanelControls,
            activeElementInfo,
            promptBoxFound: fields.length > 0,
            generateButtonFound: !!actionButton,
            buttonDetection: namedGenerateButton ? "label" : arrowActionButton ? "near-prompt-arrow-icon" : "not-found",
            buttonLabel: actionButton
              ? (actionButton.getAttribute("aria-label") || actionButton.getAttribute("title") || actionButton.innerText.trim() || "icon-only button")
              : "",
            nearbyControls,
            nearbyElements,
            composerText,
            nextTabStops
          };
        }
      });
      const result = injected && injected[0] && injected[0].result;
      if (!result) {
        showResult("Flow tab found, but page check returned no result. Reload Flow and test again.");
        return;
      }
      showResult("Connection successful. Prompt box: " +
        (result.promptBoxFound ? "FOUND" : "NOT FOUND") +
        " | Generate/action button: " + (result.generateButtonFound ? "FOUND (" + result.buttonDetection + (result.buttonLabel ? ": " + result.buttonLabel : "") + ")" : "NOT FOUND") +
        (result.settingsMenuOptions && result.settingsMenuOptions.length ? " | Flow settings/menu candidates: " + result.settingsMenuOptions.map(item => item.tag + "[role=" + item.role + ",aria=" + item.aria + ",text=" + item.text + ",selected=" + item.selected + ",class=" + item.cls + "]").join(" || ") : " | No visible Flow settings menu options detected") +
        (result.settingsPanelControls && result.settingsPanelControls.length ? " | Settings panel controls: " + result.settingsPanelControls.map(item => item.tag + "[role=" + item.role + ",aria=" + item.aria + ",text=" + item.text + ",selected=" + item.selected + ",class=" + item.cls + ",html=" + item.html + "]").join(" || ") : " | Settings panel controls: NOT FOUND") +
        (result.nextTabStops && result.nextTabStops.length ? " | Next keyboard controls: " + result.nextTabStops.join(" | ") : "") +
        (result.nearbyControls && result.nearbyControls.length ? " | Nearby Flow controls: " + result.nearbyControls.join(" || ") : "") +
        (result.composerText ? " | Composer text: " + result.composerText : "") +
        (result.nearbyElements && result.nearbyElements.length ? " | Nearby interactive elements: " + result.nearbyElements.map(element => element.tag + "[role=" + element.role + ",aria=" + element.aria + ",title=" + element.title + ",text=" + element.text + ",class=" + element.className + ",rect=" + [element.x,element.y,element.w,element.h].join(",") + "]").join(" || ") : "") +
        (result.activeElementInfo ? " | Focused element: " + result.activeElementInfo.tag +
          " | role: " + result.activeElementInfo.role +
          " | aria-label: " + result.activeElementInfo.ariaLabel +
          " | title: " + result.activeElementInfo.title +
          " | text: " + result.activeElementInfo.text +
          " | HTML: " + result.activeElementInfo.html : " | Focused element: unavailable") + ".");
    } catch (error) {
      showResult("Connection test error: " + (error && error.message ? error.message : String(error)));
    } finally {
      button.disabled = false;
      button.textContent = "Test Flow Connection";
    }
  });

  async function applyFlowSettings(tabId) {
    const modelLabels = {
      "nano-banana-3": "Nano Banana 3",
      "nano-banana-2.1": "Nano Banana 2.1",
      "nano-banana-lite": "Nano Banana 2 Lite"
    };
    const modelLabel = modelLabels[generationSettings.model];
    const desiredRatio = generationSettings.aspectRatio;
    const desiredCount = String(generationSettings.imagesPerPrompt);

    const injected = await chrome.scripting.executeScript({
      target: { tabId },
      func: async ({ modelLabel, desiredRatio, desiredCount }) => {
        const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
        const visible = element => {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return rect.width > 0 && rect.height > 0 &&
            style.display !== "none" && style.visibility !== "hidden";
        };
        const clean = value => String(value || "").replace(/\\s+/g, " ").trim().toLowerCase();
        const click = async element => {
          if (!element) return false;
          element.scrollIntoView({ block: "center", inline: "center" });
          element.click();
          await sleep(400);
          return true;
        };
        const menuOptions = () => [...document.querySelectorAll(
          '.cdk-overlay-container button, .cdk-overlay-container [role="option"], .cdk-overlay-container [role="menuitem"], .cdk-overlay-container [role="radio"], .cdk-overlay-container mat-option, .cdk-overlay-container .mat-mdc-menu-item, button[role="option"], button[role="menuitem"], button[role="radio"], mat-option'
        )].filter(visible);
        const optionText = element => clean([
          element.innerText, element.textContent, element.getAttribute("aria-label")
        ].filter(Boolean).join(" "));
        const choose = async matcher => {
          const option = menuOptions().find(element => matcher(optionText(element)));
          if (!option) return false;
          return click(option);
        };

        const settingsTrigger = document.querySelector('button[aria-label="Settings trigger"]');
        if (!settingsTrigger || !visible(settingsTrigger)) {
          return { ok: false, message: "Flow settings panel trigger was not found. No prompt was sent." };
        }
        let modelButton = document.querySelector('button[aria-label="Select model family"]');
        let ratioButton = document.querySelector('button[aria-label^="Aspect ratio:"]');
        if (!modelButton || !ratioButton) {
          await click(settingsTrigger);
          modelButton = document.querySelector('button[aria-label="Select model family"]');
          ratioButton = document.querySelector('button[aria-label^="Aspect ratio:"]');
        }
        if (!modelButton || !visible(modelButton)) {
          return { ok: false, message: "Flow model selector was not found inside Settings. No prompt was sent." };
        }
        if (!clean(modelButton.innerText).includes(clean(modelLabel))) {
          await click(modelButton);
          const chosen = await choose(text => text.includes(clean(modelLabel)));
          if (!chosen) return { ok: false, message: "Could not find model option: " + modelLabel + ". No prompt was sent." };
        }

        ratioButton = document.querySelector('button[aria-label^="Aspect ratio:"]');
        if (!ratioButton || !visible(ratioButton)) {
          return { ok: false, message: "Flow aspect-ratio selector was not found inside Settings. No prompt was sent." };
        }
        if (!clean(ratioButton.getAttribute("aria-label") + " " + ratioButton.innerText).includes(clean(desiredRatio))) {
          await click(ratioButton);
          const chosen = await choose(text => text === clean(desiredRatio) ||
            text.startsWith(clean(desiredRatio) + " ") ||
            text.includes(clean(desiredRatio) + " "));
          if (!chosen) return { ok: false, message: "Could not find aspect ratio " + desiredRatio + ". No prompt was sent." };
        }

        const countPattern = new RegExp("(?:x|×)\\s*" + desiredCount + "\\b", "i");
        if (!countPattern.test(settingsTrigger.innerText || "")) {
          const countGroup = [...document.querySelectorAll("mat-button-toggle-group")].find(group => {
            if (!visible(group)) return false;
            const labels = [...group.querySelectorAll("mat-button-toggle")].map(toggle =>
              clean(toggle.innerText || toggle.textContent).replace(/\\s+/g, "")
            );
            return ["x1", "x2", "x3", "x4"].every(label => labels.includes(label));
          });
          if (!countGroup) {
            return { ok: false, message: "Flow image-count toggle group (x1–x4) was not found. No prompt was sent." };
          }
          const targetToggle = [...countGroup.querySelectorAll("mat-button-toggle")].find(toggle =>
            clean(toggle.innerText || toggle.textContent).replace(/\\s+/g, "") === "x" + desiredCount
          );
          const targetButton = targetToggle && targetToggle.querySelector('button[role="radio"]');
          if (!targetToggle || !targetButton) {
            return { ok: false, message: "Could not locate the ×" + desiredCount + " radio button inside Flow's image-count group. No prompt was sent." };
          }
          await click(targetButton);
          await sleep(250);
          const selected = targetButton.getAttribute("aria-checked") === "true" ||
            targetToggle.classList.contains("mat-button-toggle-checked");
          if (!selected) {
            return { ok: false, message: "Flow did not confirm ×" + desiredCount + " as selected. No prompt was sent." };
          }
        }

        await sleep(350);
        modelButton = document.querySelector('button[aria-label="Select model family"]');
        ratioButton = document.querySelector('button[aria-label^="Aspect ratio:"]');
        const currentModel = clean(modelButton && modelButton.innerText);
        const currentRatio = clean((ratioButton && ratioButton.getAttribute("aria-label")) + " " + (ratioButton && ratioButton.innerText));
        const currentSettingsTrigger = document.querySelector('button[aria-label="Settings trigger"]');
        const currentCount = currentSettingsTrigger ? (currentSettingsTrigger.innerText || currentSettingsTrigger.textContent || "") : "";
        if (!currentModel.includes(clean(modelLabel))) {
          return { ok: false, message: "Flow model verification failed. Expected " + modelLabel + ". No prompt was sent." };
        }
        if (!currentRatio.includes(clean(desiredRatio))) {
          return { ok: false, message: "Flow aspect-ratio verification failed. Expected " + desiredRatio + ". No prompt was sent." };
        }
        if (!countPattern.test(currentCount)) {
          return { ok: false, message: "Flow image-count verification failed. Expected ×" + desiredCount + ". No prompt was sent." };
        }
        return { ok: true, message: "Flow settings applied and verified: " + modelLabel + ", " + desiredRatio + ", ×" + desiredCount + "." };
      },
      args: [{ modelLabel, desiredRatio, desiredCount }]
    });
    return injected && injected[0] && injected[0].result;
  }

  $("testOnePrompt").addEventListener("click", async () => {
    const testButton = $("testOnePrompt");
    if (!queue.length) {
      setStatus("Please enter one prompt and click Load Prompts first.");
      return;
    }
    const firstPrompt = queue[0].prompt;
    testButton.disabled = true;
    testButton.textContent = "Applying settings...";
    setStatus("Finding your Google Flow tab...");
    const tabs = await chrome.tabs.query({});
    const tab = tabs.find(item =>
      typeof item.url === "string" &&
      item.url.startsWith("https://flow.google.com/")
    );
    if (!tab) {
      setStatus("Google Flow tab not found. Open Flow and try again.");
      testButton.disabled = false;
      testButton.textContent = "Test 1 Prompt";
      return;
    }
    setStatus("Applying your extension's model, aspect ratio and image count to Flow...");
    try {
      const settingsResult = await applyFlowSettings(tab.id);
      if (!settingsResult || !settingsResult.ok) {
        setStatus(settingsResult && settingsResult.message ? settingsResult.message : "Could not apply and verify Flow settings. No prompt was sent.");
        return;
      }
      setStatus(settingsResult.message + " Preparing prompt...");
    } catch (settingsError) {
      setStatus("Flow settings could not be applied: " + settingsError.message + ". No prompt was sent.");
      return;
    }
    testButton.textContent = "Sending test prompt...";
    setStatus("Your extension settings are verified. Sending the first prompt to Flow...");
    try {
      const injected = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: async prompt => {
          const promptBox = document.querySelector('[role="textbox"][contenteditable="true"][aria-label="What do you want to create?"]');
          const generateButton = document.querySelector('button[aria-label="Start generation"]');
          if (!promptBox) return { ok: false, message: "Flow prompt box not found." };
          if (!generateButton) return { ok: false, message: "Flow Start generation button not found." };
          promptBox.focus();
          document.execCommand("selectAll", false, null);
          const inserted = document.execCommand("insertText", false, prompt);
          promptBox.dispatchEvent(new InputEvent("input", {
            bubbles: true,
            inputType: "insertText",
            data: prompt
          }));
          promptBox.dispatchEvent(new Event("change", { bubbles: true }));
          await new Promise(resolve => setTimeout(resolve, 1200));
          const visibleText = (promptBox.innerText || promptBox.textContent || "").trim();
          if (!visibleText.includes(prompt.trim())) {
            return { ok: false, message: "Prompt text could not be verified in Flow. No generation was started.", visibleText };
          }
          const refreshedGenerateButton = document.querySelector('button[aria-label="Start generation"]');
          if (!refreshedGenerateButton) {
            return { ok: false, message: "Flow Start generation button disappeared after entering the prompt." };
          }
          if (refreshedGenerateButton.disabled || refreshedGenerateButton.getAttribute("aria-disabled") === "true") {
            return { ok: false, message: "Prompt entered, but Flow still keeps Generate disabled. Check Flow's selected model, quota, and project state.", visibleText };
          }
          refreshedGenerateButton.scrollIntoView({ block: "center", inline: "center" });
          await new Promise(resolve => setTimeout(resolve, 300));
          const rect = refreshedGenerateButton.getBoundingClientRect();
          return {
            ok: true,
            message: "Prompt entered. Ready for a real mouse click on Flow's Start generation button.",
            inserted,
            visibleText,
            clickX: rect.left + rect.width / 2,
            clickY: rect.top + rect.height / 2,
            buttonWidth: rect.width,
            buttonHeight: rect.height
          };
        },
        args: [firstPrompt]
      });
      const result = injected && injected[0] && injected[0].result;
      if (!result || !result.ok) {
        setStatus(result && result.message ? result.message : "Flow test did not return a result.");
        return;
      }
      if (!Number.isFinite(result.clickX) || !Number.isFinite(result.clickY) ||
          result.buttonWidth <= 0 || result.buttonHeight <= 0) {
        setStatus("Prompt entered, but Flow's Generate button position could not be measured.");
        return;
      }

      setStatus("Prompt entered. Sending a real mouse click to Flow...");
      await chrome.tabs.update(tab.id, { active: true });
      if (tab.windowId !== undefined) await chrome.windows.update(tab.windowId, { focused: true });

      let attached = false;
      try {
        await chrome.debugger.attach({ tabId: tab.id }, "1.3");
        attached = true;
        await chrome.debugger.sendCommand({ tabId: tab.id }, "Input.dispatchMouseEvent", {
          type: "mouseMoved",
          x: result.clickX,
          y: result.clickY,
          button: "none"
        });
        await chrome.debugger.sendCommand({ tabId: tab.id }, "Input.dispatchMouseEvent", {
          type: "mousePressed",
          x: result.clickX,
          y: result.clickY,
          button: "left",
          clickCount: 1
        });
        await chrome.debugger.sendCommand({ tabId: tab.id }, "Input.dispatchMouseEvent", {
          type: "mouseReleased",
          x: result.clickX,
          y: result.clickY,
          button: "left",
          clickCount: 1
        });
      } finally {
        if (attached) {
          try { await chrome.debugger.detach({ tabId: tab.id }); } catch (_) {}
        }
      }
      setStatus("Real mouse click sent to Flow's Generate button. Check whether image generation starts.");
    } catch (error) {
      setStatus("Test prompt error: " + (error && error.message ? error.message : String(error)));
    } finally {
      testButton.disabled = false;
      testButton.textContent = "Test 1 Prompt (generates 1 image)";
    }
  });

  $("startQueue").addEventListener("click", async () => {
    await saveSettings();
    if (!queue.length) {
      setStatus("Please enter prompts and click Load Prompts first.");
      return;
    }
    setStatus(queue.length + " prompts are queued. Automatic Flow generation and reference uploading are not implemented yet.");
  });

  $("stopQueue").addEventListener("click", () => {
    setStatus("Queue stopped. No generation is running in this UI build.");
  });

  renderQueue();
});
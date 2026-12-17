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

  async function generateQueueItem(index) {
    const item = queue[index];
    const tabs = await chrome.tabs.query({});
    const tab = tabs.find(t => typeof t.url === "string" && t.url.startsWith("https://flow.google.com/"));
    if (!tab) throw new Error("Google Flow tab not found. Open Flow first.");
    const settings = await applyFlowSettings(tab.id);
    if (!settings?.ok) throw new Error(settings?.message || "Could not apply Flow settings.");

    // Transfer the already-saved extension reference into Flow and attach it to this prompt.
    const savedReference = await chrome.storage.local.get("characterReference");
    const reference = savedReference.characterReference;
    if (reference?.dataUrl) {
      setStatus("Prompt " + String(index + 1).padStart(3, "0") + ": transferring saved character reference to Flow...");
      const attachResult = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: async ({ dataUrl, fileName, mimeType }) => {
          const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
          const visible = el => {
            if (!el) return false;
            const r = el.getBoundingClientRect(), st = getComputedStyle(el);
            return r.width > 0 && r.height > 0 && st.display !== "none" && st.visibility !== "hidden";
          };
          const norm = value => String(value || "").replace(/\s+/g, " ").trim().toLowerCase();
          const textOf = el => norm([
            el.getAttribute?.("aria-label"), el.getAttribute?.("title"),
            el.getAttribute?.("alt"), el.innerText, el.textContent
          ].filter(Boolean).join(" "));
          const click = el => {
            if (!el) return false;
            const target = el.closest('button,[role="button"],[role="menuitem"],[role="option"],[role="listitem"],label') || el;
            target.scrollIntoView({ block: "center", inline: "center" });
            target.click();
            return true;
          };
          const controls = () => [...document.querySelectorAll(
            'button,[role="button"],[role="menuitem"],[role="option"],[role="listitem"],label'
          )].filter(visible);
          const promptBox = document.querySelector('[role="textbox"][contenteditable="true"][aria-label="What do you want to create?"]');
          if (!promptBox) return { ok: false, message: "Flow Image prompt box not found. No prompt was generated." };

          const composerHasReference = () => {
            let node = promptBox;
            for (let depth = 0; depth < 9 && node; depth++, node = node.parentElement) {
              if ([...node.querySelectorAll("img")].some(img => visible(img) && img.complete && img.naturalWidth > 0)) return true;
              if (/reference|ingredient|attachment/i.test(textOf(node)) && node !== promptBox) return true;
            }
            return false;
          };
          if (composerHasReference()) return { ok: true, message: "A reference is already attached to the Flow prompt." };

          const attachButton = document.querySelector('button[aria-label*="Add ingredients to the prompt box" i]') ||
            controls().find(el => /add ingredients to the prompt box|add image/i.test(textOf(el)));
          if (!attachButton) return { ok: false, message: "Flow's Add Image control was not found. No prompt was generated." };
          click(attachButton);
          await sleep(700);

          const fileInputs = () => [...document.querySelectorAll('input[type="file"]')]
            .filter(input => !input.disabled && (!input.accept || /image|\*/i.test(input.accept)));
          const stem = norm((fileName || "ryan").replace(/\.[^.]+$/, ""));
          const assetCandidates = () => {
            const imgs = [...document.querySelectorAll(
              '[role="dialog"] img,[role="listbox"] img,[role="option"] img,button img,[role="button"] img,mat-card img'
            )].filter(visible);
            return imgs.map(img => {
              const tile = img.closest('button,[role="button"],[role="option"],[role="listitem"],mat-card,[role="gridcell"]') || img;
              const label = norm([
                img.alt, img.title, img.getAttribute("aria-label"),
                tile.getAttribute?.("aria-label"), tile.getAttribute?.("title"),
                tile.innerText, tile.textContent
              ].filter(Boolean).join(" "));
              return { tile, label, img };
            });
          };
          const findAsset = before => {
            const candidates = assetCandidates();
            const named = candidates.find(item => stem && item.label.includes(stem));
            if (named) return named.tile;
            const ryan = candidates.find(item => /ryan/i.test(item.label));
            if (ryan) return ryan.tile;
            const added = candidates.filter(item => !before.has(item.img.currentSrc || item.img.src));
            if (added.length === 1) return added[0].tile;
            return null;
          };

          let asset = null;
          const beforeImages = new Set(assetCandidates().map(item => item.img.currentSrc || item.img.src));
          let input = fileInputs().at(-1);

          // Flow creates its upload input after the Upload media action. Trigger it
          // automatically, then supply the File already stored by the extension.
          if (!input) {
            const upload = controls().find(el => /upload media|upload from device/i.test(textOf(el)));
            if (upload) {
              click(upload);
              await sleep(350);
              input = fileInputs().at(-1);
            }
          }
          const inputDeadline = Date.now() + 5000;
          while (!input && Date.now() < inputDeadline) {
            await sleep(250);
            input = fileInputs().at(-1);
          }

          if (input) {
            try {
              const response = await fetch(dataUrl);
              if (!response.ok) throw new Error("Saved reference image could not be read.");
              const blob = await response.blob();
              const file = new File([blob], fileName || "RYAN.png", {
                type: mimeType || blob.type || "image/png",
                lastModified: Date.now()
              });
              const transfer = new DataTransfer();
              transfer.items.add(file);
              const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "files")?.set;
              if (setter) setter.call(input, transfer.files);
              else input.files = transfer.files;
              input.dispatchEvent(new Event("input", { bubbles: true }));
              input.dispatchEvent(new Event("change", { bubbles: true }));
            } catch (error) {
              return { ok: false, message: "Could not transfer the saved character image into Flow: " + (error?.message || String(error)) };
            }

            const uploadDeadline = Date.now() + 30000;
            while (Date.now() < uploadDeadline) {
              if (composerHasReference()) return { ok: true, message: "Saved character reference uploaded and attached to the prompt." };
              asset = findAsset(beforeImages);
              if (asset) break;
              await sleep(400);
            }
          }

          if (!asset) asset = findAsset(beforeImages);
          if (!asset) {
            return {
              ok: false,
              message: "Flow did not expose a selectable uploaded reference. The prompt was stopped safely; no image was generated."
            };
          }
          click(asset);
          await sleep(500);
          const confirm = controls().find(el => /add to prompt|add to ingredients|add selected/i.test(textOf(el)));
          if (confirm) {
            click(confirm);
            await sleep(900);
          }
          if (composerHasReference()) {
            return { ok: true, message: "Saved character reference is attached to the Flow prompt." };
          }
          const dialogOpen = [...document.querySelectorAll('[role="dialog"]')].some(visible);
          if (!dialogOpen && confirm) {
            await sleep(900);
            if (composerHasReference()) return { ok: true, message: "Saved character reference is attached to the Flow prompt." };
          }
          return { ok: false, message: "Flow did not confirm the character attachment. Generation stopped to avoid an image without the reference." };
        },
        args: [{ dataUrl: reference.dataUrl, fileName: reference.name, mimeType: reference.type }]
      });
      const result = attachResult?.[0]?.result;
      if (!result?.ok) throw new Error(result?.message || "Character reference attachment failed.");
    }
    const snap = await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>[...document.images].map(i=>i.currentSrc||i.src).filter(Boolean)});
    const oldSources = snap?.[0]?.result || [];
    const prep = await chrome.scripting.executeScript({
      target:{tabId:tab.id},
      func:async prompt=>{
        const box=document.querySelector('[role="textbox"][contenteditable="true"][aria-label="What do you want to create?"]');
        if(!box) return {ok:false,message:"Flow prompt box not found."};
        box.focus(); document.execCommand("selectAll",false,null); document.execCommand("insertText",false,prompt);
        box.dispatchEvent(new InputEvent("input",{bubbles:true,inputType:"insertText",data:prompt}));
        box.dispatchEvent(new Event("change",{bubbles:true}));
        await new Promise(r=>setTimeout(r,900));
        if(!(box.innerText||box.textContent||"").trim().includes(prompt.trim())) return {ok:false,message:"Prompt could not be verified."};
        const btn=document.querySelector('button[aria-label="Start generation"]');
        if(!btn||btn.disabled||btn.getAttribute("aria-disabled")==="true") return {ok:false,message:"Flow Generate button is unavailable."};
        btn.scrollIntoView({block:"center"}); await new Promise(r=>setTimeout(r,200));
        const r=btn.getBoundingClientRect(); return {ok:true,x:r.left+r.width/2,y:r.top+r.height/2};
      },args:[item.prompt]
    });
    const point=prep?.[0]?.result;
    if(!point?.ok) throw new Error(point?.message||"Could not prepare prompt.");
    await chrome.tabs.update(tab.id,{active:true});
    if(tab.windowId!==undefined) await chrome.windows.update(tab.windowId,{focused:true});
    let attached=false;
    try {
      await chrome.debugger.attach({tabId:tab.id},"1.3"); attached=true;
      for(const type of ["mouseMoved","mousePressed","mouseReleased"]) await chrome.debugger.sendCommand({tabId:tab.id},"Input.dispatchMouseEvent",{type,x:point.x,y:point.y,button:type==="mouseMoved"?"none":"left",clickCount:1});
    } finally { if(attached) try{await chrome.debugger.detach({tabId:tab.id});}catch(_){} }
    setStatus("Prompt "+String(index+1).padStart(3,"0")+": waiting for a new Flow image...");
    const detected=await chrome.scripting.executeScript({
      target:{tabId:tab.id},
      func:async old=>{
        const previous=new Set(old), started=Date.now(); let last=[];
        while(Date.now()-started<150000){
          const urls=[...new Set([...document.images].filter(i=>{
            const s=i.currentSrc||i.src, r=i.getBoundingClientRect(), c=getComputedStyle(i);
            return s&&!previous.has(s)&&i.complete&&i.naturalWidth>=256&&i.naturalHeight>=256&&r.width>180&&r.height>180&&c.display!=="none"&&c.visibility!=="hidden";
          }).map(i=>i.currentSrc||i.src))];
          if(urls.length){if(urls.join("|")===last.join("|")) return urls; last=urls;}
          await new Promise(r=>setTimeout(r,1500));
        } return last;
      },args:[oldSources]
    });
    const urls=detected?.[0]?.result||[];
    if(!urls.length) throw new Error("New image was not detected. Flow may use a protected or blob image URL.");
    const saved=await chrome.storage.local.get(["autoDownload","destinationFolder"]);
    let version=Number(item.versions||0);
    for(const url of urls){
      version++;
      if(saved.autoDownload!==false){
        const response=await chrome.runtime.sendMessage({action:"RYAN_DOWNLOAD_IMAGE",url,folder:saved.destinationFolder||"RYAN FLOW OUTPUT",filename:String(index+1).padStart(3,"0")+"_v"+version+".jpg"});
        if(!response?.ok) throw new Error("Extension download failed: "+(response?.error||"unknown error"));
      }
    }
    item.versions=version;
    await chrome.storage.local.set({promptQueue:queue});
    renderQueue();
    setStatus(urls.length+" image(s) detected. "+(saved.autoDownload===false?"Auto-download OFF; nothing downloaded.":"Extension download started with versioned names."));
  }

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
    // Migrate older queues: keep the character image only once in characterReference,
    // never duplicate its large base64 data URL inside every prompt item.
    queue = Array.isArray(saved.promptQueue)
      ? saved.promptQueue.map(item => ({
          prompt: String(item?.prompt || ""),
          versions: Number(item?.versions || 0)
        })).filter(item => item.prompt)
      : [];
    try {
      await chrome.storage.local.set({ promptQueue: queue });
    } catch (error) {
      console.warn("Could not compact the saved prompt queue:", error);
    }

    Object.keys(settingDefaults).forEach(key => {
      setChoice(key, saved[key] !== undefined ? saved[key] : settingDefaults[key]);
    });
    $("autoOn").classList.toggle("active", autoDownload);
    $("autoOff").classList.toggle("active", !autoDownload);
    setSegmentButtons(".refresh-choice", refreshEvery, "value");

    renderReferenceStatus();
    renderQueue();
  }

  function renderReferenceStatus() {
    const target = $("referenceStatus");
    target.replaceChildren();
    if (!characterReference?.dataUrl) {
      target.textContent = "No character reference selected.";
      return;
    }
    const wrap = document.createElement("div");
    wrap.className = "reference-preview";
    const preview = document.createElement("img");
    preview.src = characterReference.dataUrl;
    preview.alt = "Saved RYAN character reference";
    const label = document.createElement("span");
    label.textContent = "Saved reference: " + (characterReference.name || "Character image");
    wrap.append(preview, label);
    target.appendChild(wrap);
  }

  function renderQueue() {
    const list=$("queueList"); $("queueCount").textContent="("+queue.length+")"; list.replaceChildren();
    if(!queue.length){const empty=document.createElement("p");empty.className="note";empty.textContent="Your prompts will appear here after you click Load Prompts.";list.appendChild(empty);return;}
    queue.forEach((item,index)=>{
      const card=document.createElement("article");card.className="queue-item";
      const top=document.createElement("div");top.className="queue-top";
      const number=document.createElement("span");number.className="queue-number";number.textContent="Prompt "+String(index+1).padStart(3,"0")+" · "+(item.versions||0)+" generated";
      const remove=document.createElement("button");remove.className="secondary small-button";remove.type="button";remove.textContent="Remove";
      remove.addEventListener("click",async()=>{queue.splice(index,1);renderQueue();await chrome.storage.local.set({promptQueue:queue});setStatus("Prompt removed.");});
      top.append(number,remove);
      const prompt=document.createElement("div");prompt.className="queue-prompt";prompt.textContent=item.prompt;
      const ref=document.createElement("div");ref.className="queue-ref";
      if(characterReference?.dataUrl){
        const preview=document.createElement("img");preview.src=characterReference.dataUrl;preview.alt="Saved RYAN character reference";
        const label=document.createElement("span");label.textContent="Saved character reference · "+(characterReference.name||"Reference image");
        ref.append(preview,label);
      }else{ref.textContent="Character reference: none";}
      const regen=document.createElement("button");regen.className="small-button";regen.type="button";regen.style.width="100%";regen.style.marginTop="9px";regen.textContent="Generate / Regenerate";
      regen.addEventListener("click",async()=>{regen.disabled=true;try{await generateQueueItem(index);}catch(e){setStatus(e.message||String(e));}finally{regen.disabled=false;}});
      card.append(top,prompt,ref,regen);list.appendChild(card);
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
      renderReferenceStatus();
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
      renderReferenceStatus();
      setStatus("Character reference saved.");
      renderQueue();
    } catch (error) {
      setStatus(error.message);
    }
  });

  $("loadPrompts").addEventListener("click", async () => {
    const prompts = $("prompts").value.split(/\r?\n/).map(prompt => prompt.trim()).filter(Boolean);
    queue = prompts.map(prompt => ({ prompt, versions: 0 }));
    try {
      await chrome.storage.local.set({ promptQueue: queue });
      renderQueue();
      setStatus(queue.length + " prompts loaded. " +
        (characterReference ? "Character reference saved once and associated with the queue." : "No character reference selected."));
    } catch (error) {
      setStatus("Could not save prompts: " + (error?.message || String(error)) +
        ". Try a smaller character-reference image or clear the old saved queue.");
    }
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
    if (!queue.length) { setStatus("Please load at least one prompt first."); return; }
    const button=$("testOnePrompt");
    button.disabled=true; button.textContent="Generating...";
    try { await generateQueueItem(0); }
    catch(error) { setStatus(error.message || String(error)); }
    finally { button.disabled=false; button.textContent="Test 1 Prompt (generates 1 image)"; }
  });

  $("startQueue").addEventListener("click", async () => {
    await saveSettings();
    if (!queue.length) {
      setStatus("Please enter prompts and click Load Prompts first.");
      return;
    }
    setStatus("Queue started. Generating prompts in order...");
    for (let i=0;i<queue.length;i++) { try { await generateQueueItem(i); } catch(e) { setStatus("Queue paused at Prompt "+String(i+1).padStart(3,"0")+": "+(e.message||String(e))); break; } }
  });

  $("stopQueue").addEventListener("click", () => {
    setStatus("Queue stopped. No generation is running in this UI build.");
  });

  renderQueue();
});
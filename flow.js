
// RYAN FLOW AUTOMATOR
// Google Flow page detection and connection test

(() => {
  if (window.__RYAN_FLOW_AUTOMATOR__) return;
  window.__RYAN_FLOW_AUTOMATOR__ = true;

  function isVisible(element) {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);

    return (
      rect.width > 0 &&
      rect.height > 0 &&
      style.display !== "none" &&
      style.visibility !== "hidden"
    );
  }

  function findPromptBox() {
    const elements = [
      ...document.querySelectorAll(
        'textarea, input:not([type="file"]), [contenteditable="true"], [role="textbox"]'
      )
    ];

    return elements.find(isVisible) || null;
  }

  function findGenerateButton() {
    const buttons = [...document.querySelectorAll("button")];

    return buttons.find(button => {
      return (
        isVisible(button) &&
        button.innerText.trim().toLowerCase() === "generate"
      );
    }) || null;
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "RYAN_FLOW_TEST") {
      const promptBox = findPromptBox();
      const generateButton = findGenerateButton();

      sendResponse({
        connected: true,
        promptBoxFound: !!promptBox,
        generateButtonFound: !!generateButton,
        pageTitle: document.title
      });
    }
  });

  console.log("RYAN FLOW AUTOMATOR connected.");
})();

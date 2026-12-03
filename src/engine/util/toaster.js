import toasterCss from "../_asset_stub.js";
class Toaster {
  constructor() {
    this._toasterCss = toasterCss;
    this._isInitialized = false;
  }
  _initialize() {
    if (!this._isInitialized) {
      this._container = document.createElement("div");
      this._container.id = "ex-toast-container";
      document.body.appendChild(this._container);
      this._isInitialized = true;
      this._styleBlock = document.createElement("style");
      this._styleBlock.textContent = this._toasterCss;
      document.head.appendChild(this._styleBlock);
    }
  }
  dispose() {
    this._container?.parentElement?.removeChild(this._container);
    this._styleBlock?.parentElement?.removeChild(this._styleBlock);
    this._isInitialized = false;
  }
  _createFragment(message) {
    const toastMessage = document.createElement("span");
    toastMessage.innerText = message;
    return toastMessage;
  }
  /**
   * Display a toast message to a player
   * @param message Text of the message, messages may have a single "[LINK]" to influence placement
   * @param linkTarget Optionally specify a link location
   * @param linkName Optionally specify a name for that link location
   */
  toast(message, linkTarget, linkName) {
    this._initialize();
    const toast = document.createElement("div");
    toast.className = "ex-toast-message";
    const messageFragments = message.split("[LINK]").map((message2) => this._createFragment(message2));
    if (linkTarget) {
      const link = document.createElement("a");
      link.href = linkTarget;
      if (linkName) {
        link.innerText = linkName;
      } else {
        link.innerText = linkTarget;
      }
      messageFragments.splice(1, 0, link);
    }
    const finalMessage = document.createElement("div");
    messageFragments.forEach((message2) => {
      finalMessage.appendChild(message2);
    });
    toast.appendChild(finalMessage);
    const dismissBtn = document.createElement("button");
    dismissBtn.innerText = "x";
    dismissBtn.addEventListener("click", () => {
      this._container.removeChild(toast);
    });
    toast.appendChild(dismissBtn);
    const keydownHandler = (evt) => {
      if (evt.key === "Escape") {
        try {
          this._container.removeChild(toast);
        } catch {
        }
      }
      document.removeEventListener("keydown", keydownHandler);
    };
    document.addEventListener("keydown", keydownHandler);
    const first = this._container.firstChild;
    this._container.insertBefore(toast, first);
  }
}
export {
  Toaster
};

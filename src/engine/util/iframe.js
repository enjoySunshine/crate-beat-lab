import { Logger } from "./log.js";
function isCrossOriginIframe() {
  try {
    const noop = () => {
      return;
    };
    window.top.addEventListener("blur", noop);
    window.top.removeEventListener("blur", noop);
  } catch {
    return true;
  }
  return false;
}
function isIframe() {
  return window !== window.top;
}
function getDefaultGlobal() {
  let global;
  if (isCrossOriginIframe()) {
    global = window;
    Logger.getInstance().warnOnce("Excalibur might be in a cross-origin iframe, in order to receive keyboard events it must be in focus");
  } else if (isIframe()) {
    global = window;
    Logger.getInstance().warnOnce("Excalibur might be in a iframe, in order to receive keyboard events it must be in focus");
  } else {
    global = window.top;
  }
  return global;
}
export {
  getDefaultGlobal,
  isCrossOriginIframe,
  isIframe
};

import * as Events from "../events.js";
import { getDefaultGlobal } from "../util/iframe.js";
import { EventEmitter } from "../event-emitter.js";
var Keys = /* @__PURE__ */ ((Keys2) => {
  Keys2["Backquote"] = "Backquote";
  Keys2["Backslash"] = "Backslash";
  Keys2["BracketLeft"] = "BracketLeft";
  Keys2["BracketRight"] = "BracketRight";
  Keys2["Comma"] = "Comma";
  Keys2["Key0"] = "Digit0";
  Keys2["Key1"] = "Digit1";
  Keys2["Key2"] = "Digit2";
  Keys2["Key3"] = "Digit3";
  Keys2["Key4"] = "Digit4";
  Keys2["Key5"] = "Digit5";
  Keys2["Key6"] = "Digit6";
  Keys2["Key7"] = "Digit7";
  Keys2["Key8"] = "Digit8";
  Keys2["Key9"] = "Digit9";
  Keys2["Digit0"] = "Digit0";
  Keys2["Digit1"] = "Digit1";
  Keys2["Digit2"] = "Digit2";
  Keys2["Digit3"] = "Digit3";
  Keys2["Digit4"] = "Digit4";
  Keys2["Digit5"] = "Digit5";
  Keys2["Digit6"] = "Digit6";
  Keys2["Digit7"] = "Digit7";
  Keys2["Digit8"] = "Digit8";
  Keys2["Digit9"] = "Digit9";
  Keys2["Equal"] = "Equal";
  Keys2["IntlBackslash"] = "IntlBackslash";
  Keys2["IntlRo"] = "IntlRo";
  Keys2["IntlYen"] = "IntlYen";
  Keys2["A"] = "KeyA";
  Keys2["B"] = "KeyB";
  Keys2["C"] = "KeyC";
  Keys2["D"] = "KeyD";
  Keys2["E"] = "KeyE";
  Keys2["F"] = "KeyF";
  Keys2["G"] = "KeyG";
  Keys2["H"] = "KeyH";
  Keys2["I"] = "KeyI";
  Keys2["J"] = "KeyJ";
  Keys2["K"] = "KeyK";
  Keys2["L"] = "KeyL";
  Keys2["M"] = "KeyM";
  Keys2["N"] = "KeyN";
  Keys2["O"] = "KeyO";
  Keys2["P"] = "KeyP";
  Keys2["Q"] = "KeyQ";
  Keys2["R"] = "KeyR";
  Keys2["S"] = "KeyS";
  Keys2["T"] = "KeyT";
  Keys2["U"] = "KeyU";
  Keys2["V"] = "KeyV";
  Keys2["W"] = "KeyW";
  Keys2["X"] = "KeyX";
  Keys2["Y"] = "KeyY";
  Keys2["Z"] = "KeyZ";
  Keys2["KeyA"] = "KeyA";
  Keys2["KeyB"] = "KeyB";
  Keys2["KeyC"] = "KeyC";
  Keys2["KeyD"] = "KeyD";
  Keys2["KeyE"] = "KeyE";
  Keys2["KeyF"] = "KeyF";
  Keys2["KeyG"] = "KeyG";
  Keys2["KeyH"] = "KeyH";
  Keys2["KeyI"] = "KeyI";
  Keys2["KeyJ"] = "KeyJ";
  Keys2["KeyK"] = "KeyK";
  Keys2["KeyL"] = "KeyL";
  Keys2["KeyM"] = "KeyM";
  Keys2["KeyN"] = "KeyN";
  Keys2["KeyO"] = "KeyO";
  Keys2["KeyP"] = "KeyP";
  Keys2["KeyQ"] = "KeyQ";
  Keys2["KeyR"] = "KeyR";
  Keys2["KeyS"] = "KeyS";
  Keys2["KeyT"] = "KeyT";
  Keys2["KeyU"] = "KeyU";
  Keys2["KeyV"] = "KeyV";
  Keys2["KeyW"] = "KeyW";
  Keys2["KeyX"] = "KeyX";
  Keys2["KeyY"] = "KeyY";
  Keys2["KeyZ"] = "KeyZ";
  Keys2["Minus"] = "Minus";
  Keys2["Period"] = "Period";
  Keys2["Quote"] = "Quote";
  Keys2["Semicolon"] = "Semicolon";
  Keys2["Slash"] = "Slash";
  Keys2["AltLeft"] = "AltLeft";
  Keys2["AltRight"] = "AltRight";
  Keys2["Alt"] = "Alt";
  Keys2["AltGraph"] = "AltGraph";
  Keys2["Backspace"] = "Backspace";
  Keys2["CapsLock"] = "CapsLock";
  Keys2["ContextMenu"] = "ContextMenu";
  Keys2["ControlLeft"] = "ControlLeft";
  Keys2["ControlRight"] = "ControlRight";
  Keys2["Enter"] = "Enter";
  Keys2["MetaLeft"] = "MetaLeft";
  Keys2["MetaRight"] = "MetaRight";
  Keys2["ShiftLeft"] = "ShiftLeft";
  Keys2["ShiftRight"] = "ShiftRight";
  Keys2["Space"] = "Space";
  Keys2["Tab"] = "Tab";
  Keys2["Convert"] = "Convert";
  Keys2["KanaMode"] = "KanaMode";
  Keys2["NonConvert"] = "NonConvert";
  Keys2["Delete"] = "Delete";
  Keys2["End"] = "End";
  Keys2["Help"] = "Help";
  Keys2["Home"] = "Home";
  Keys2["Insert"] = "Insert";
  Keys2["PageDown"] = "PageDown";
  Keys2["PageUp"] = "PageUp";
  Keys2["Up"] = "ArrowUp";
  Keys2["Down"] = "ArrowDown";
  Keys2["Left"] = "ArrowLeft";
  Keys2["Right"] = "ArrowRight";
  Keys2["ArrowUp"] = "ArrowUp";
  Keys2["ArrowDown"] = "ArrowDown";
  Keys2["ArrowLeft"] = "ArrowLeft";
  Keys2["ArrowRight"] = "ArrowRight";
  Keys2["NumLock"] = "NumLock";
  Keys2["Numpad0"] = "Numpad0";
  Keys2["Numpad1"] = "Numpad1";
  Keys2["Numpad2"] = "Numpad2";
  Keys2["Numpad3"] = "Numpad3";
  Keys2["Numpad4"] = "Numpad4";
  Keys2["Numpad5"] = "Numpad5";
  Keys2["Numpad6"] = "Numpad6";
  Keys2["Numpad7"] = "Numpad7";
  Keys2["Numpad8"] = "Numpad8";
  Keys2["Numpad9"] = "Numpad9";
  Keys2["Num0"] = "Numpad0";
  Keys2["Num1"] = "Numpad1";
  Keys2["Num2"] = "Numpad2";
  Keys2["Num3"] = "Numpad3";
  Keys2["Num4"] = "Numpad4";
  Keys2["Num5"] = "Numpad5";
  Keys2["Num6"] = "Numpad6";
  Keys2["Num7"] = "Numpad7";
  Keys2["Num8"] = "Numpad8";
  Keys2["Num9"] = "Numpad9";
  Keys2["NumAdd"] = "NumpadAdd";
  Keys2["NumpadAdd"] = "NumpadAdd";
  Keys2["NumDecimal"] = "NumpadDecimal";
  Keys2["NumpadDecimal"] = "NumpadDecimal";
  Keys2["NumDivide"] = "NumpadDivide";
  Keys2["NumpadDivide"] = "NumpadDivide";
  Keys2["NumEnter"] = "NumpadEnter";
  Keys2["NumpadEnter"] = "NumpadEnter";
  Keys2["NumMultiply"] = "NumpadMultiply";
  Keys2["NumpadMultiply"] = "NumpadMultiply";
  Keys2["NumSubtract"] = "NumpadSubtract";
  Keys2["NumpadSubtract"] = "NumpadSubtract";
  Keys2["Esc"] = "Escape";
  Keys2["Escape"] = "Escape";
  Keys2["F1"] = "F1";
  Keys2["F2"] = "F2";
  Keys2["F3"] = "F3";
  Keys2["F4"] = "F4";
  Keys2["F5"] = "F5";
  Keys2["F6"] = "F6";
  Keys2["F7"] = "F7";
  Keys2["F8"] = "F8";
  Keys2["F9"] = "F9";
  Keys2["F10"] = "F10";
  Keys2["F11"] = "F11";
  Keys2["F12"] = "F12";
  Keys2["F13"] = "F13";
  Keys2["F14"] = "F14";
  Keys2["F15"] = "F15";
  Keys2["F16"] = "F16";
  Keys2["F17"] = "F17";
  Keys2["F18"] = "F18";
  Keys2["F19"] = "F19";
  Keys2["F20"] = "F20";
  Keys2["PrintScreen"] = "PrintScreen";
  Keys2["ScrollLock"] = "ScrollLock";
  Keys2["Pause"] = "Pause";
  Keys2["Unidentified"] = "Unidentified";
  return Keys2;
})(Keys || {});
class KeyEvent extends Events.GameEvent {
  /**
   * @param key  The key responsible for throwing the event
   * @param value The key's typed value the browser detected
   * @param originalEvent The original keyboard event that Excalibur handled
   */
  constructor(key, value, originalEvent) {
    super();
    this.key = key;
    this.value = value;
    this.originalEvent = originalEvent;
  }
}
const KeyEvents = {
  /**
   * Synonymouse with key down
   */
  Press: "press",
  Hold: "hold",
  /**
   * Synonymouse with key up
   */
  Release: "release",
  /**
   * Synonymous with release
   */
  Up: "up",
  /**
   * Synonymouse with press
   */
  Down: "down"
};
class Keyboard {
  constructor() {
    this.events = new EventEmitter();
    this._enabled = true;
    /**
     * Keys that are currently held down
     */
    this._keys = [];
    /**
     * Keys up in the current frame
     */
    this._keysUp = [];
    /**
     * Keys down in the current frame
     */
    this._keysDown = [];
    this._releaseAllKeys = (ev) => {
      for (const code of this._keys) {
        const keyEvent = new KeyEvent(code, ev.key, ev);
        this.events.emit("up", keyEvent);
        this.events.emit("release", keyEvent);
      }
      this._keysUp = Array.from(new Set(this._keys.concat(this._keysUp)));
      this._keys.length = 0;
    };
    this._handleKeyDown = (ev) => {
      if (!this._enabled) {
        return;
      }
      if (!ev.metaKey && (this._keys.includes("MetaLeft" /* MetaLeft */) || this._keys.includes("MetaRight" /* MetaRight */))) {
        this._releaseAllKeys(ev);
      }
      const code = ev.code;
      if (this._keys.indexOf(code) === -1) {
        this._keys.push(code);
        this._keysDown.push(code);
        const keyEvent = new KeyEvent(code, ev.key, ev);
        this.events.emit("down", keyEvent);
        this.events.emit("press", keyEvent);
      }
    };
    this._handleKeyUp = (ev) => {
      if (!this._enabled) {
        return;
      }
      const code = ev.code;
      const key = this._keys.indexOf(code);
      if (key > -1) {
        this._keys.splice(key, 1);
      }
      this._keysUp.push(code);
      const keyEvent = new KeyEvent(code, ev.key, ev);
      this.events.emit("up", keyEvent);
      this.events.emit("release", keyEvent);
      if (ev.key === "Meta") {
        this._releaseAllKeys(ev);
      }
    };
  }
  emit(eventName, event) {
    this.events.emit(eventName, event);
  }
  on(eventName, handler) {
    return this.events.on(eventName, handler);
  }
  once(eventName, handler) {
    return this.events.once(eventName, handler);
  }
  off(eventName, handler) {
    this.events.off(eventName, handler);
  }
  /**
   * Initialize Keyboard event listeners
   */
  init(keyboardOptions) {
    let { global } = keyboardOptions;
    const { grabWindowFocus } = keyboardOptions;
    if (!global) {
      global = getDefaultGlobal();
    } else if (typeof global === "function") {
      global = global();
    }
    if (grabWindowFocus) {
      global.focus();
    }
    global.addEventListener("blur", () => {
      this._keys.length = 0;
    });
    global.addEventListener("keyup", this._handleKeyUp);
    global.addEventListener("keydown", this._handleKeyDown);
  }
  setEnabled(enabled) {
    this._enabled = enabled;
  }
  clear() {
    this._keysDown.length = 0;
    this._keysUp.length = 0;
    this._keys.length = 0;
  }
  update() {
    this._keysDown.length = 0;
    this._keysUp.length = 0;
    for (let i = 0; i < this._keys.length; i++) {
      this.events.emit("hold", new KeyEvent(this._keys[i]));
    }
  }
  /**
   * Gets list of keys being pressed down
   */
  getKeys() {
    return this._keys;
  }
  /**
   * Tests if a certain key was just pressed this frame. This is cleared at the end of the update frame.
   * @param key Test whether a key was just pressed
   */
  wasPressed(key) {
    if (!this._enabled) {
      return false;
    }
    return this._keysDown.indexOf(key) > -1;
  }
  /**
   * Tests if a certain key is held down. This is persisted between frames.
   * @param key  Test whether a key is held down
   */
  isHeld(key) {
    if (!this._enabled) {
      return false;
    }
    return this._keys.indexOf(key) > -1;
  }
  /**
   * Tests if a certain key was just released this frame. This is cleared at the end of the update frame.
   * @param key  Test whether a key was just released
   */
  wasReleased(key) {
    if (!this._enabled) {
      return false;
    }
    return this._keysUp.indexOf(key) > -1;
  }
  /**
   * Trigger a manual key event
   * @param type
   * @param key
   * @param character
   */
  triggerEvent(type, key, character) {
    if (type === "down") {
      this._handleKeyDown(
        new KeyboardEvent("keydown", {
          code: key,
          key: character
        })
      );
    }
    if (type === "up") {
      this._handleKeyUp(
        new KeyboardEvent("keyup", {
          code: key,
          key: character
        })
      );
    }
  }
}
export {
  KeyEvent,
  KeyEvents,
  Keyboard,
  Keys
};

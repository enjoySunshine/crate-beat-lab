import { GamepadConnectEvent, GamepadDisconnectEvent, GamepadButtonEvent, GamepadAxisEvent } from "../events.js";
import { EventEmitter } from "../event-emitter.js";
import { Logger } from "../util/log.js";
const GamepadEvents = {
  GamepadConnect: "connect",
  GamepadDisconnect: "disconnect",
  GamepadButton: "button",
  GamepadButtonDown: "buttondown",
  GamepadButtonUp: "buttonup",
  GamepadAxis: "axis"
};
class Gamepads {
  constructor() {
    this.events = new EventEmitter();
    /**
     * Opt in to polling for Gamepad input (default: `false`). Independent of the input host switch
     * set by `engine.input.setEnabled()`, polling only happens when both are on.
     */
    this.pollingEnabled = false;
    /**
     * Whether or not Gamepad API is supported
     */
    this.supported = !!navigator.getGamepads;
    this._gamePadTimeStamps = [0, 0, 0, 0];
    this._oldPads = [];
    this._pads = [];
    this._initSuccess = false;
    this._navigator = navigator;
    this._enabled = true;
  }
  static {
    /**
     * The minimum value an axis has to move before considering it a change
     */
    this.MinAxisMoveThreshold = 0.05;
  }
  /**
   * `navigator.getGamepads()` can throw (for example a `SecurityError` in a cross-origin iframe without
   * `allow="gamepad"`), treat that as "gamepads are not supported" instead of crashing the engine.
   */
  _readPads() {
    try {
      return this._navigator.getGamepads();
    } catch (e) {
      this.supported = false;
      Logger.getInstance().warn("Gamepad API is unavailable, gamepad input is disabled:", e);
      return null;
    }
  }
  init() {
    if (!this.supported) {
      return;
    }
    if (this._initSuccess) {
      return;
    }
    const pads = this._readPads();
    if (!pads) {
      return;
    }
    this._oldPads = this._clonePads(pads);
    if (this._oldPads.length && this._oldPads[0]) {
      this._initSuccess = true;
    }
  }
  setEnabled(enabled) {
    this._enabled = enabled;
  }
  /**
   * Sets the minimum gamepad configuration, for example {axis: 4, buttons: 4} means
   * this game requires at minimum 4 axis inputs and 4 buttons, this is not restrictive
   * all other controllers with more axis or buttons are valid as well. If no minimum
   * configuration is set all pads are valid.
   */
  setMinimumGamepadConfiguration(config) {
    this._enableAndUpdate();
    this._minimumConfiguration = config;
  }
  /**
   * When implicitly enabled, set the pollingEnabled flag and run an update so information is updated
   */
  _enableAndUpdate() {
    if (!this.pollingEnabled) {
      this.pollingEnabled = true;
      this.update();
    }
  }
  /**
   * Checks a navigator gamepad against the minimum configuration if present.
   */
  _isGamepadValid(pad) {
    if (!this._minimumConfiguration) {
      return true;
    }
    if (!pad) {
      return false;
    }
    const axesLength = pad.axes.length;
    const buttonLength = pad.buttons.length;
    return axesLength >= this._minimumConfiguration.axis && buttonLength >= this._minimumConfiguration.buttons && pad.connected;
  }
  emit(eventName, event) {
    this.events.emit(eventName, event);
  }
  on(eventName, handler) {
    this._enableAndUpdate();
    return this.events.on(eventName, handler);
  }
  once(eventName, handler) {
    this._enableAndUpdate();
    return this.events.once(eventName, handler);
  }
  off(eventName, handler) {
    this._enableAndUpdate();
    this.events.off(eventName, handler);
  }
  /**
   * Updates Gamepad state and publishes Gamepad events
   */
  update() {
    if (!this.pollingEnabled || !this.supported) {
      return;
    }
    if (!this._enabled) {
      return;
    }
    this.init();
    const gamepads = this._readPads();
    if (!gamepads) {
      return;
    }
    for (let i = 0; i < gamepads.length; i++) {
      if (!gamepads[i]) {
        const gamepad2 = this.at(i);
        if (gamepad2.isConnected) {
          this.events.emit("disconnect", new GamepadDisconnectEvent(i, gamepad2));
          gamepad2.events.unpipe(this.events);
        }
        gamepad2._connected = false;
        continue;
      } else {
        const gamepad2 = this.at(i);
        if (!this.at(i).isConnected && this._isGamepadValid(gamepads[i])) {
          gamepad2.events.pipe(this.events);
          this.events.emit("connect", new GamepadConnectEvent(i, this.at(i)));
        }
        this.at(i)._connected = true;
      }
      this.at(i).update();
      if (gamepads[i].timestamp && gamepads[i].timestamp === this._gamePadTimeStamps[i]) {
        continue;
      }
      this._gamePadTimeStamps[i] = gamepads[i].timestamp;
      this.at(i).navigatorGamepad = gamepads[i];
      const gamepad = gamepads[i];
      if (gamepad) {
        for (let buttonIndex = 0; buttonIndex < gamepad.buttons.length; buttonIndex++) {
          const button = gamepad.buttons[buttonIndex];
          const value = button?.value;
          if (value !== this._oldPads[i]?.getButton(buttonIndex)) {
            const exGamepad = this.at(i);
            const buttonEnum = buttonIndex in Buttons ? buttonIndex : -1 /* Unknown */;
            if (button?.pressed) {
              exGamepad.updateButton(buttonIndex, value);
              exGamepad.events.emit(
                GamepadEvents.GamepadButton,
                new GamepadButtonEvent(
                  buttonEnum,
                  buttonIndex,
                  value,
                  exGamepad
                )
              );
              exGamepad.events.emit(GamepadEvents.GamepadButtonDown, new GamepadButtonEvent(buttonEnum, buttonIndex, value, exGamepad));
            } else {
              exGamepad.updateButton(buttonIndex, 0);
              exGamepad.events.emit(GamepadEvents.GamepadButtonUp, new GamepadButtonEvent(buttonEnum, buttonIndex, 0, exGamepad));
            }
          }
        }
        for (let axesIndex = 0; axesIndex < gamepad.axes.length; axesIndex++) {
          const axis = gamepad.axes[axesIndex];
          if (axis !== this._oldPads[i]?.getAxes(axesIndex)) {
            this.at(i).updateAxes(axesIndex, axis);
            this.at(i).events.emit("axis", new GamepadAxisEvent(axesIndex, axis, this.at(i)));
          }
        }
      }
      this._oldPads[i] = this._clonePad(gamepads[i]);
    }
  }
  /**
   * Safely retrieves a Gamepad at a specific index and creates one if it doesn't yet exist
   */
  at(index) {
    this._enableAndUpdate();
    if (index >= this._pads.length) {
      for (let i = this._pads.length - 1, max = index; i < max; i++) {
        this._pads.push(new Gamepad());
        this._oldPads.push(new Gamepad());
      }
    }
    return this._pads[index];
  }
  /**
   * Returns a list of all valid gamepads that meet the minimum configuration requirement.
   */
  getValidGamepads() {
    this._enableAndUpdate();
    const result = [];
    for (let i = 0; i < this._pads.length; i++) {
      if (this._isGamepadValid(this.at(i).navigatorGamepad) && this.at(i).isConnected) {
        result.push(this.at(i));
      }
    }
    return result;
  }
  /**
   * Gets the number of connected gamepads
   */
  count() {
    return this._pads.filter((p) => p.isConnected).length;
  }
  _clonePads(pads) {
    const arr = [];
    for (let i = 0, len = pads.length; i < len; i++) {
      arr.push(this._clonePad(pads[i]));
    }
    return arr;
  }
  /**
   * Fastest way to clone a known object is to do it yourself
   */
  _clonePad(pad) {
    let i, len;
    const clonedPad = new Gamepad();
    if (!pad) {
      return clonedPad;
    }
    for (i = 0, len = pad.buttons.length; i < len; i++) {
      if (pad.buttons[i]) {
        clonedPad.updateButton(i, pad.buttons[i].value);
      }
    }
    for (i = 0, len = pad.axes.length; i < len; i++) {
      clonedPad.updateAxes(i, pad.axes[i]);
    }
    return clonedPad;
  }
}
class Gamepad {
  constructor() {
    this.events = new EventEmitter();
    /** @internal */
    this._connected = false;
    this._axes = new Array(4);
    this._buttons = new Array(16);
    this._buttonsUp = new Array(16);
    this._buttonsDown = new Array(16);
    for (let i = 0; i < this._buttons.length; i++) {
      this._buttons[i] = 0;
    }
    for (let i = 0; i < this._axes.length; i++) {
      this._axes[i] = 0;
    }
  }
  /** True while a physical gamepad is connected to this slot */
  get isConnected() {
    return this._connected;
  }
  update() {
    this._buttonsDown = new Array(16);
    this._buttonsUp = new Array(16);
  }
  /**
   * Tests if a certain button is held down. This is persisted between frames.
   * @param button     The button to query
   * @param threshold  The threshold over which the button is considered to be pressed
   */
  isButtonHeld(button, threshold = 1) {
    return this._buttons[button] >= threshold;
  }
  /**
   * Tests if a certain button was just pressed this frame. This is cleared at the end of the update frame.
   * @param button Test whether a button was just pressed
   * @param threshold  The threshold over which the button is considered to be pressed
   */
  wasButtonPressed(button, threshold = 1) {
    return this._buttonsDown[button] >= threshold;
  }
  /**
   * Tests if a certain button was just released this frame. This is cleared at the end of the update frame.
   * @param button  Test whether a button was just released
   */
  wasButtonReleased(button) {
    return Boolean(this._buttonsUp[button]);
  }
  /**
   * Gets the given button value between 0 and 1
   */
  getButton(button) {
    return this._buttons[button];
  }
  /**
   * Gets the given axis value between -1 and 1. Values below
   * {@apilink MinAxisMoveThreshold} are considered 0.
   */
  getAxes(axes) {
    const value = this._axes[axes];
    if (Math.abs(value) < Gamepads.MinAxisMoveThreshold) {
      return 0;
    } else {
      return value;
    }
  }
  updateButton(buttonIndex, value) {
    if (value === 0 && this._buttons[buttonIndex]) {
      this._buttonsUp[buttonIndex] = 1;
    } else {
      this._buttonsDown[buttonIndex] = value;
    }
    this._buttons[buttonIndex] = value;
  }
  updateAxes(axesIndex, value) {
    this._axes[axesIndex] = value;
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
}
var Buttons = /* @__PURE__ */ ((Buttons2) => {
  Buttons2[Buttons2["Unknown"] = -1] = "Unknown";
  Buttons2[Buttons2["Face1"] = 0] = "Face1";
  Buttons2[Buttons2["Face2"] = 1] = "Face2";
  Buttons2[Buttons2["Face3"] = 2] = "Face3";
  Buttons2[Buttons2["Face4"] = 3] = "Face4";
  Buttons2[Buttons2["LeftBumper"] = 4] = "LeftBumper";
  Buttons2[Buttons2["RightBumper"] = 5] = "RightBumper";
  Buttons2[Buttons2["LeftTrigger"] = 6] = "LeftTrigger";
  Buttons2[Buttons2["RightTrigger"] = 7] = "RightTrigger";
  Buttons2[Buttons2["Select"] = 8] = "Select";
  Buttons2[Buttons2["Start"] = 9] = "Start";
  Buttons2[Buttons2["LeftStick"] = 10] = "LeftStick";
  Buttons2[Buttons2["RightStick"] = 11] = "RightStick";
  Buttons2[Buttons2["DpadUp"] = 12] = "DpadUp";
  Buttons2[Buttons2["DpadDown"] = 13] = "DpadDown";
  Buttons2[Buttons2["DpadLeft"] = 14] = "DpadLeft";
  Buttons2[Buttons2["DpadRight"] = 15] = "DpadRight";
  Buttons2[Buttons2["CenterButton"] = 16] = "CenterButton";
  Buttons2[Buttons2["MiscButton1"] = 17] = "MiscButton1";
  return Buttons2;
})(Buttons || {});
var Axes = /* @__PURE__ */ ((Axes2) => {
  Axes2[Axes2["LeftStickX"] = 0] = "LeftStickX";
  Axes2[Axes2["LeftStickY"] = 1] = "LeftStickY";
  Axes2[Axes2["RightStickX"] = 2] = "RightStickX";
  Axes2[Axes2["RightStickY"] = 3] = "RightStickY";
  return Axes2;
})(Axes || {});
export {
  Axes,
  Buttons,
  Gamepad,
  GamepadEvents,
  Gamepads
};

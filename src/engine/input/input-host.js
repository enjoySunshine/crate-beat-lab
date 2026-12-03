import { Gamepads } from "./gamepad.js";
import { InputMapper } from "./input-mapper.js";
import { Keyboard } from "./keyboard.js";
import { PointerEventReceiver } from "./pointer-event-receiver.js";
class InputHost {
  constructor(options) {
    this._enabled = true;
    const { pointerTarget, grabWindowFocus, engine, global } = options;
    this.keyboard = new Keyboard();
    this.pointers = new PointerEventReceiver(pointerTarget, engine);
    this.gamepads = new Gamepads();
    if (global) {
      this.keyboard.init({ global, grabWindowFocus });
    }
    this.pointers.init({ grabWindowFocus });
    this.gamepads.init();
    this.inputMapper = new InputMapper({
      keyboard: this.keyboard,
      pointers: this.pointers,
      gamepads: this.gamepads
    });
  }
  get enabled() {
    return this._enabled;
  }
  setEnabled(enabled) {
    this._enabled = enabled;
    this.keyboard.setEnabled(this._enabled);
    this.pointers.setEnabled(this._enabled);
    this.gamepads.setEnabled(this._enabled);
  }
  update() {
    if (this._enabled) {
      this.inputMapper.execute();
      this.keyboard.update();
      this.gamepads.update();
    }
    if (this.pointers._processedThisFrame) {
      this.pointers._processedThisFrame = false;
    } else {
      this.pointers.update();
      this.pointers.clear();
    }
  }
  clear() {
    this.keyboard.clear();
    this.pointers.clear();
  }
}
export {
  InputHost
};

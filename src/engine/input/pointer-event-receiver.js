import { ScrollPreventionMode } from "../engine.js";
import { GlobalCoordinates } from "../math/global-coordinates.js";
import { vec } from "../math/vector.js";
import { PointerEvent } from "./pointer-event.js";
import { WheelEvent } from "./wheel-event.js";
import { PointerAbstraction } from "./pointer-abstraction.js";
import { WheelDeltaMode } from "./wheel-delta-mode.js";
import { PointerSystem } from "./pointer-system.js";
import { NativePointerButton } from "./native-pointer-button.js";
import { PointerButton } from "./pointer-button.js";
import { fail } from "../util/util.js";
import { PointerType } from "./pointer-type.js";
import { isCrossOriginIframe, isIframe } from "../util/iframe.js";
import { EventEmitter } from "../event-emitter.js";
const PointerEvents = {
  Move: "move",
  Down: "down",
  Up: "up",
  Cancel: "cancel",
  Wheel: "wheel",
  PointerDown: "pointerdown",
  PointerWheel: "pointerwheel"
};
function isTouchEvent(value) {
  return globalThis.TouchEvent && value instanceof globalThis.TouchEvent;
}
function isPointerEvent(value) {
  return globalThis.PointerEvent && value instanceof globalThis.PointerEvent;
}
class PointerEventReceiver {
  constructor(target, engine) {
    this.target = target;
    this.engine = engine;
    this.events = new EventEmitter();
    this.primary = new PointerAbstraction();
    this._activeNativePointerIdsToNormalized = /* @__PURE__ */ new Map();
    this._freedNormalizedIds = [];
    this._nextNormalizedId = 0;
    this.lastFramePointerCoords = /* @__PURE__ */ new Map();
    this.currentFramePointerCoords = /* @__PURE__ */ new Map();
    this.currentFramePointerDown = /* @__PURE__ */ new Map();
    this.lastFramePointerDown = /* @__PURE__ */ new Map();
    this.currentFrameDown = [];
    this.currentFrameUp = [];
    this.currentFrameMove = [];
    this.currentFrameCancel = [];
    this.currentFrameWheel = [];
    this._enabled = true;
    /**
     * Tracks whether the {@apilink PointerSystem} has already processed (updated and cleared) this
     * receiver during the current frame.
     *
     * This is used by the {@apilink InputHost} to guarantee the receiver's per-frame events are always
     * flushed, even when no {@apilink PointerSystem} is active in the current scene. Without this, removing
     * the PointerSystem would cause the `currentFrame*` arrays to grow unbounded on every native pointer event.
     * @internal
     */
    this._processedThisFrame = false;
    this._pointers = [this.primary];
    this._boundHandle = this._handle.bind(this);
    this._boundWheel = this._handleWheel.bind(this);
  }
  setEnabled(enabled) {
    this._enabled = enabled;
  }
  /**
   * Creates a new PointerEventReceiver with a new target and engine while preserving existing pointer event
   * handlers.
   * @param target
   * @param engine
   */
  recreate(target, engine) {
    const eventReceiver = new PointerEventReceiver(target, engine);
    eventReceiver.primary = this.primary;
    eventReceiver._pointers = this._pointers;
    return eventReceiver;
  }
  /**
   * Locates a specific pointer by id, creates it if it doesn't exist
   * @param index
   */
  at(index) {
    if (index >= this._pointers.length) {
      for (let i = this._pointers.length - 1, max = index; i < max; i++) {
        this._pointers.push(new PointerAbstraction());
      }
    }
    return this._pointers[index];
  }
  /**
   * The number of pointers currently being tracked by excalibur
   */
  count() {
    return this._pointers.length;
  }
  /**
   * Is the specified pointer id down this frame
   * @param pointerId
   */
  isDown(pointerId) {
    if (!this._enabled) {
      return false;
    }
    return this.currentFramePointerDown.get(pointerId) ?? false;
  }
  /**
   * Was the specified pointer id down last frame
   * @param pointerId
   */
  wasDown(pointerId) {
    if (!this._enabled) {
      return false;
    }
    return this.lastFramePointerDown.get(pointerId) ?? false;
  }
  /**
   * Whether the Pointer is currently dragging.
   */
  isDragging(pointerId) {
    if (!this._enabled) {
      return false;
    }
    return this.isDown(pointerId);
  }
  /**
   * Whether the Pointer just started dragging.
   */
  isDragStart(pointerId) {
    if (!this._enabled) {
      return false;
    }
    return this.isDown(pointerId) && !this.wasDown(pointerId);
  }
  /**
   * Whether the Pointer just ended dragging.
   */
  isDragEnd(pointerId) {
    if (!this._enabled) {
      return false;
    }
    return !this.isDown(pointerId) && this.wasDown(pointerId);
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
   * Called internally by excalibur
   *
   * Updates the current frame pointer info and emits raw pointer events
   *
   * This does not emit events to entities, see PointerSystem
   * @internal
   */
  update() {
    this.lastFramePointerDown = new Map(this.currentFramePointerDown);
    this.lastFramePointerCoords = new Map(this.currentFramePointerCoords);
    for (const event of this.currentFrameDown) {
      if (!event.isActive) {
        continue;
      }
      this.emit("down", event);
      const pointer = this.at(event.pointerId);
      pointer.emit("down", event);
      this.primary.emit("pointerdown", event);
    }
    for (const event of this.currentFrameUp) {
      if (!event.isActive) {
        continue;
      }
      this.emit("up", event);
      const pointer = this.at(event.pointerId);
      pointer.emit("up", event);
    }
    for (const event of this.currentFrameMove) {
      if (!event.isActive) {
        continue;
      }
      this.emit("move", event);
      const pointer = this.at(event.pointerId);
      pointer.emit("move", event);
    }
    for (const event of this.currentFrameCancel) {
      if (!event.isActive) {
        continue;
      }
      this.emit("cancel", event);
      const pointer = this.at(event.pointerId);
      pointer.emit("cancel", event);
    }
    for (const event of this.currentFrameWheel) {
      if (!event.isActive) {
        continue;
      }
      this.emit("pointerwheel", event);
      this.emit("wheel", event);
      this.primary.emit("pointerwheel", event);
      this.primary.emit("wheel", event);
    }
    if (this.engine.currentScene.camera.hasChanged) {
      for (const pointer of this._pointers) {
        pointer._updateWorldPosition(this.engine);
      }
    }
  }
  _releaseEndedPointer(event, freedThisFrame) {
    this.currentFramePointerCoords.delete(event.pointerId);
    if (event.pointerType === PointerType.Mouse) {
      return;
    }
    const ids = this._activeNativePointerIdsToNormalized.entries();
    for (const [native, normalized] of ids) {
      if (normalized === event.pointerId && !freedThisFrame.has(normalized)) {
        this._activeNativePointerIdsToNormalized.delete(native);
        this._freedNormalizedIds.push(normalized);
        freedThisFrame.add(normalized);
      }
    }
  }
  /**
   * Clears the current frame event and pointer data
   */
  clear() {
    const freedThisFrame = /* @__PURE__ */ new Set();
    for (const event of this.currentFrameUp) {
      this._releaseEndedPointer(event, freedThisFrame);
    }
    for (const event of this.currentFrameCancel) {
      this._releaseEndedPointer(event, freedThisFrame);
    }
    this.currentFrameDown.length = 0;
    this.currentFrameUp.length = 0;
    this.currentFrameMove.length = 0;
    this.currentFrameCancel.length = 0;
    this.currentFrameWheel.length = 0;
  }
  /**
   * Initializes the pointer event receiver so that it can start listening to native
   * browser events.
   */
  init(options) {
    if (this.engine.isDisposed) {
      return;
    }
    if (this.target === this.engine.canvas) {
      this.engine.canvas.style.touchAction = "none";
    } else {
      document.body.style.touchAction = "none";
    }
    if (window.PointerEvent) {
      this.target.addEventListener("pointerdown", this._boundHandle);
      this.target.addEventListener("pointerup", this._boundHandle);
      this.target.addEventListener("pointermove", this._boundHandle);
      this.target.addEventListener("pointercancel", this._boundHandle);
    } else {
      this.target.addEventListener("touchstart", this._boundHandle);
      this.target.addEventListener("touchend", this._boundHandle);
      this.target.addEventListener("touchmove", this._boundHandle);
      this.target.addEventListener("touchcancel", this._boundHandle);
      this.target.addEventListener("mousedown", this._boundHandle);
      this.target.addEventListener("mouseup", this._boundHandle);
      this.target.addEventListener("mousemove", this._boundHandle);
    }
    const wheelOptions = {
      passive: !(this.engine.pageScrollPreventionMode === ScrollPreventionMode.All || this.engine.pageScrollPreventionMode === ScrollPreventionMode.Canvas)
    };
    if ("onwheel" in document.createElement("div")) {
      this.target.addEventListener("wheel", this._boundWheel, wheelOptions);
    } else if (document.onmousewheel !== void 0) {
      this.target.addEventListener("mousewheel", this._boundWheel, wheelOptions);
    } else {
      this.target.addEventListener("MozMousePixelScroll", this._boundWheel, wheelOptions);
    }
    const grabWindowFocus = options?.grabWindowFocus ?? true;
    if (grabWindowFocus && (isCrossOriginIframe() || isIframe())) {
      const grabFocus = () => {
        window.focus();
      };
      if (window.PointerEvent) {
        this.target.addEventListener("pointerdown", grabFocus);
      } else {
        this.target.addEventListener("touchstart", grabFocus);
        this.target.addEventListener("mousedown", grabFocus);
      }
    }
  }
  detach() {
    if (window.PointerEvent) {
      this.target.removeEventListener("pointerdown", this._boundHandle);
      this.target.removeEventListener("pointerup", this._boundHandle);
      this.target.removeEventListener("pointermove", this._boundHandle);
      this.target.removeEventListener("pointercancel", this._boundHandle);
    } else {
      this.target.removeEventListener("touchstart", this._boundHandle);
      this.target.removeEventListener("touchend", this._boundHandle);
      this.target.removeEventListener("touchmove", this._boundHandle);
      this.target.removeEventListener("touchcancel", this._boundHandle);
      this.target.removeEventListener("mousedown", this._boundHandle);
      this.target.removeEventListener("mouseup", this._boundHandle);
      this.target.removeEventListener("mousemove", this._boundHandle);
    }
    if ("onwheel" in document.createElement("div")) {
      this.target.removeEventListener("wheel", this._boundWheel);
    } else if (document.onmousewheel !== void 0) {
      this.target.removeEventListener("mousewheel", this._boundWheel);
    } else {
      this.target.removeEventListener("MozMousePixelScroll", this._boundWheel);
    }
  }
  /**
   * Take native pointer id and map it to index in active pointers
   * @param nativePointerId
   */
  _normalizePointerId(nativePointerId) {
    const existing = this._activeNativePointerIdsToNormalized.get(nativePointerId);
    if (existing !== void 0) {
      return existing;
    }
    let id;
    if (this._freedNormalizedIds.length > 0) {
      let minIndex = 0;
      for (let i = 1; i < this._freedNormalizedIds.length; i++) {
        if (this._freedNormalizedIds[i] < this._freedNormalizedIds[minIndex]) {
          minIndex = i;
        }
      }
      id = this._freedNormalizedIds.splice(minIndex, 1)[0];
    } else {
      id = this._nextNormalizedId++;
    }
    this._activeNativePointerIdsToNormalized.set(nativePointerId, id);
    return id;
  }
  /**
   * Responsible for handling and parsing pointer events
   */
  _handle(ev) {
    if (this.engine.isDisposed || !this._enabled) {
      return;
    }
    ev.preventDefault();
    const eventCoords = /* @__PURE__ */ new Map();
    let button;
    let pointerType;
    if (isTouchEvent(ev)) {
      button = PointerButton.Unknown;
      pointerType = PointerType.Touch;
      for (let i = 0; i < ev.changedTouches.length; i++) {
        const touch = ev.changedTouches[i];
        const coordinates = GlobalCoordinates.fromPagePosition(touch.pageX, touch.pageY, this.engine);
        const nativePointerId = i + 1;
        const pointerId = this._normalizePointerId(nativePointerId);
        this.currentFramePointerCoords.set(pointerId, coordinates);
        eventCoords.set(pointerId, coordinates);
      }
    } else {
      button = this._nativeButtonToPointerButton(ev.button);
      pointerType = PointerType.Mouse;
      const coordinates = GlobalCoordinates.fromPagePosition(ev.pageX, ev.pageY, this.engine);
      let nativePointerId = 1;
      if (isPointerEvent(ev)) {
        nativePointerId = ev.pointerId;
        pointerType = this._stringToPointerType(ev.pointerType);
      }
      const pointerId = this._normalizePointerId(nativePointerId);
      this.currentFramePointerCoords.set(pointerId, coordinates);
      eventCoords.set(pointerId, coordinates);
    }
    for (const [pointerId, coord] of eventCoords.entries()) {
      switch (ev.type) {
        case "mousedown":
        case "pointerdown":
        case "touchstart":
          this.currentFrameDown.push(new PointerEvent("down", pointerId, button, pointerType, coord, ev));
          this.currentFramePointerDown.set(pointerId, true);
          break;
        case "mouseup":
        case "pointerup":
        case "touchend":
          this.currentFrameUp.push(new PointerEvent("up", pointerId, button, pointerType, coord, ev));
          this.currentFramePointerDown.set(pointerId, false);
          break;
        case "mousemove":
        case "pointermove":
        case "touchmove":
          this.currentFrameMove.push(new PointerEvent("move", pointerId, button, pointerType, coord, ev));
          break;
        case "touchcancel":
        case "pointercancel":
          this.currentFrameCancel.push(new PointerEvent("cancel", pointerId, button, pointerType, coord, ev));
          this.currentFramePointerDown.set(pointerId, false);
          break;
      }
    }
  }
  _handleWheel(ev) {
    if (this.engine.isDisposed || !this._enabled) {
      return;
    }
    if (this.engine.pageScrollPreventionMode === ScrollPreventionMode.All || this.engine.pageScrollPreventionMode === ScrollPreventionMode.Canvas && ev.target === this.engine.canvas) {
      ev.preventDefault();
    }
    const screen = this.engine.screen.pageToScreenCoordinates(vec(ev.pageX, ev.pageY));
    const world = this.engine.screen.screenToWorldCoordinates(screen);
    const ScrollWheelNormalizationFactor = -1 / 40;
    const deltaX = ev.deltaX || ev.wheelDeltaX * ScrollWheelNormalizationFactor || 0;
    const deltaY = ev.deltaY || ev.wheelDeltaY * ScrollWheelNormalizationFactor || ev.wheelDelta * ScrollWheelNormalizationFactor || ev.detail || 0;
    const deltaZ = ev.deltaZ || 0;
    let deltaMode = WheelDeltaMode.Pixel;
    if (ev.deltaMode) {
      if (ev.deltaMode === 1) {
        deltaMode = WheelDeltaMode.Line;
      } else if (ev.deltaMode === 2) {
        deltaMode = WheelDeltaMode.Page;
      }
    }
    const we = new WheelEvent(world.x, world.y, ev.pageX, ev.pageY, screen.x, screen.y, 0, deltaX, deltaY, deltaZ, deltaMode, ev);
    this.currentFrameWheel.push(we);
  }
  /**
   * Triggers an excalibur pointer event in a world space pos
   *
   * Useful for testing pointers in excalibur
   * @param type
   * @param pos
   */
  triggerEvent(type, pos) {
    const page = this.engine.screen.worldToPageCoordinates(pos);
    if (window.PointerEvent) {
      this._handle(
        new window.PointerEvent("pointer" + type, {
          pointerId: 0,
          clientX: page.x,
          clientY: page.y
        })
      );
    } else {
      this._handle(
        new window.MouseEvent("mouse" + type, {
          clientX: page.x,
          clientY: page.y
        })
      );
    }
    const pointerSystem = this.engine.currentScene.world.get(PointerSystem);
    if (pointerSystem) {
      pointerSystem.onPreUpdate(this.engine.currentScene, 1);
      pointerSystem.onUpdate(1);
    }
  }
  _nativeButtonToPointerButton(s) {
    switch (s) {
      case NativePointerButton.NoButton:
        return PointerButton.NoButton;
      case NativePointerButton.Left:
        return PointerButton.Left;
      case NativePointerButton.Middle:
        return PointerButton.Middle;
      case NativePointerButton.Right:
        return PointerButton.Right;
      case NativePointerButton.Unknown:
        return PointerButton.Unknown;
      default:
        return fail(s);
    }
  }
  _stringToPointerType(s) {
    switch (s) {
      case "touch":
        return PointerType.Touch;
      case "mouse":
        return PointerType.Mouse;
      case "pen":
        return PointerType.Pen;
      default:
        return PointerType.Unknown;
    }
  }
}
export {
  PointerEventReceiver,
  PointerEvents
};

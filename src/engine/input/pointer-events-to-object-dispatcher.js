import { RentalPool } from "../util/rental-pool.js";
import { PointerType } from "./pointer-type.js";
function hasNestedEvents(object) {
  return object && object._dispatchPointerEvents && object._processPointerToObject;
}
class PointerTargetObjectProxy {
  get events() {
    return this.object.events;
  }
  init(object, contains, active) {
    this.object = object;
    this.contains = contains;
    this.active = active;
  }
}
class PointerEventsToObjectDispatcher {
  constructor() {
    this._proxyPool = new RentalPool(
      () => new PointerTargetObjectProxy(),
      (p) => p,
      100
    );
    this._objectToProxy = /* @__PURE__ */ new Map();
    this._proxies = [];
    this._lastFrameObjectToPointers = /* @__PURE__ */ new Map();
    this._currentFrameObjectToPointers = /* @__PURE__ */ new Map();
  }
  /**
   * Tracks an object to associate with pointers and their events
   * @param object
   * @param contains
   * @param active
   */
  addObject(object, contains, active) {
    const proxy = this._proxyPool.rent(false);
    proxy.init(object, contains, active);
    this._proxies.push(proxy);
    this._objectToProxy.set(object, proxy);
  }
  _getProxy(object) {
    const proxy = this._objectToProxy.get(object);
    if (proxy) {
      return proxy;
    }
    throw new Error("No PointerTargetProxy for object");
  }
  /**
   * Untracks an object associated with pointers and their events
   * @param object
   */
  removeObject(object) {
    const proxy = this._objectToProxy.get(object);
    if (proxy) {
      const index = this._proxies.indexOf(proxy);
      this._objectToProxy.delete(object);
      if (index > -1) {
        this._proxies.splice(index, 1);
      }
      this._proxyPool.return(proxy);
    }
  }
  _objectCurrentlyUnderPointer(object, pointerId) {
    return !!(this._currentFrameObjectToPointers.has(object) && this._currentFrameObjectToPointers.get(object).includes(pointerId));
  }
  _objectWasUnderPointer(object, pointerId) {
    return !!(this._lastFrameObjectToPointers.has(object) && this._lastFrameObjectToPointers.get(object).includes(pointerId));
  }
  _entered(object, pointerId) {
    return this._objectCurrentlyUnderPointer(object, pointerId) && !this._lastFrameObjectToPointers.has(object);
  }
  _left(object, pointerId) {
    return !this._currentFrameObjectToPointers.has(object) && this._objectWasUnderPointer(object, pointerId);
  }
  /**
   * Manually associate a pointer id with an object.
   *
   * This assumes you've checked that the pointer is indeed over the object.
   */
  addPointerToObject(object, pointerId) {
    const maybeProxy = this._objectToProxy.get(object);
    if (maybeProxy) {
      this._addPointerToProxy(maybeProxy, pointerId);
    }
  }
  _addPointerToProxy(object, pointerId) {
    if (!this._currentFrameObjectToPointers.has(object)) {
      this._currentFrameObjectToPointers.set(object, [pointerId]);
      return;
    }
    const pointers = this._currentFrameObjectToPointers.get(object);
    this._currentFrameObjectToPointers.set(object, pointers.concat(pointerId));
  }
  /**
   * Dispatches the appropriate pointer events in sortedObject order on tracked objects
   * @param receiver
   * @param sortedObjects
   */
  dispatchEvents(receiver, sortedObjects) {
    const lastFrameEntities = new Set(this._lastFrameObjectToPointers.keys());
    const currentFrameEntities = new Set(this._currentFrameObjectToPointers.keys());
    let lastMovePerPointer;
    let lastUpPerPointer;
    let lastDownPerPointer;
    let sortedObjectsProxies = [];
    if (sortedObjects) {
      for (let i = 0; i < sortedObjects.length; i++) {
        const object = sortedObjects[i];
        const proxy = this._getProxy(object);
        sortedObjectsProxies.push(proxy);
      }
    } else {
      const unsortedObjectProxies = new Set(lastFrameEntities);
      for (const other of currentFrameEntities) {
        unsortedObjectProxies.add(other);
      }
      sortedObjectsProxies = Array.from(unsortedObjectProxies);
    }
    for (let i = 0; i < sortedObjectsProxies.length; i++) {
      const proxy = sortedObjectsProxies[i];
      if (hasNestedEvents(proxy.object)) {
        proxy.object._dispatchPointerEvents(receiver);
      }
      if (lastFrameEntities.has(proxy) || currentFrameEntities.has(proxy)) {
        lastDownPerPointer = this._processDownAndEmit(receiver, proxy);
        lastUpPerPointer = this._processUpAndEmit(receiver, proxy);
        lastMovePerPointer = this._processMoveAndEmit(receiver, proxy);
        const lastUpDownMoveEvents = [...lastMovePerPointer.values(), ...lastDownPerPointer.values(), ...lastUpPerPointer.values()];
        this._processEnterLeaveAndEmit(receiver, proxy, lastUpDownMoveEvents);
        this._processCancelAndEmit(receiver, proxy);
        this._processWheelAndEmit(receiver, proxy);
      }
    }
  }
  /**
   * Given the tracked objects, update pointer containment given the provided contains()
   * @param receiver
   * @param objects
   */
  processPointerToObject(receiver, objects) {
    for (let objectIndex = 0; objectIndex < objects.length; objectIndex++) {
      const object = objects[objectIndex];
      const proxy = this._getProxy(object);
      if (hasNestedEvents(object)) {
        object._processPointerToObject(receiver);
      }
      for (const [pointerId, pos] of receiver.currentFramePointerCoords.entries()) {
        if (proxy.contains(pos)) {
          this._addPointerToProxy(proxy, pointerId);
        }
      }
    }
  }
  /**
   * Clear current frames pointer-object associations and track last frame pointer-object associations
   */
  clear() {
    this._lastFrameObjectToPointers.clear();
    this._lastFrameObjectToPointers = new Map(this._currentFrameObjectToPointers);
    this._currentFrameObjectToPointers.clear();
  }
  _processDownAndEmit(receiver, object) {
    const lastDownPerPointer = /* @__PURE__ */ new Map();
    for (const event of receiver.currentFrameDown) {
      if (event.isActive && this._objectCurrentlyUnderPointer(object, event.pointerId)) {
        object.events.emit("pointerdown", event);
        if (receiver.isDragStart(event.pointerId)) {
          object.events.emit("pointerdragstart", event);
        }
      }
      lastDownPerPointer.set(event.pointerId, event);
    }
    return lastDownPerPointer;
  }
  _processUpAndEmit(receiver, object) {
    const lastUpPerPointer = /* @__PURE__ */ new Map();
    for (const event of receiver.currentFrameUp) {
      if (event.isActive && this._objectCurrentlyUnderPointer(object, event.pointerId)) {
        object.events.emit("pointerup", event);
        if (receiver.isDragEnd(event.pointerId)) {
          object.events.emit("pointerdragend", event);
        }
      }
      lastUpPerPointer.set(event.pointerId, event);
    }
    return lastUpPerPointer;
  }
  _processMoveAndEmit(receiver, object) {
    const lastMovePerPointer = /* @__PURE__ */ new Map();
    for (const event of receiver.currentFrameMove) {
      if (event.isActive && object.active() && this._objectCurrentlyUnderPointer(object, event.pointerId)) {
        object.events.emit("pointermove", event);
        if (receiver.isDragging(event.pointerId)) {
          object.events.emit("pointerdragmove", event);
        }
      }
      lastMovePerPointer.set(event.pointerId, event);
    }
    return lastMovePerPointer;
  }
  _processEnterLeaveAndEmit(receiver, object, lastUpDownMoveEvents) {
    for (const event of lastUpDownMoveEvents) {
      const isActive = event.isActive && object.active();
      const isTouchOrPenEvent = event.pointerType === PointerType.Pen || event.pointerType === PointerType.Touch;
      if (isActive && // enter can happen on move
      (this._entered(object, event.pointerId) || // or enter can happen on pointer down
      isTouchOrPenEvent && event.type === "down" && this._objectCurrentlyUnderPointer(object, event.pointerId))) {
        object.events.emit("pointerenter", event);
        if (receiver.isDragging(event.pointerId)) {
          object.events.emit("pointerdragenter", event);
        }
        break;
      }
      if (isActive && // leave can happen on move
      (this._left(object, event.pointerId) || // or leave can happen on pointer up
      isTouchOrPenEvent && event.type === "up" && this._objectCurrentlyUnderPointer(object, event.pointerId))) {
        object.events.emit("pointerleave", event);
        if (receiver.isDragging(event.pointerId)) {
          object.events.emit("pointerdragleave", event);
        }
        break;
      }
    }
  }
  _processCancelAndEmit(receiver, object) {
    for (const event of receiver.currentFrameCancel) {
      if (event.isActive && object.active() && this._objectCurrentlyUnderPointer(object, event.pointerId)) {
        object.events.emit("pointerleave", event);
        if (receiver.isDragging(event.pointerId)) {
          object.events.emit("pointerdragleave", event);
        }
        if (receiver.isDragEnd(event.pointerId)) {
          object.events.emit("pointerdragend", event);
        }
        object.events.emit("pointercancel", event);
      }
    }
  }
  _processWheelAndEmit(receiver, object) {
    for (const event of receiver.currentFrameWheel) {
      if (event.isActive && object.active() && this._objectCurrentlyUnderPointer(object, 0)) {
        object.events.emit("pointerwheel", event);
      }
    }
  }
}
export {
  PointerEventsToObjectDispatcher,
  PointerTargetObjectProxy
};

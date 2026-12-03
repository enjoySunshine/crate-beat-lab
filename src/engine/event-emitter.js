class EventEmitter {
  constructor() {
    this._paused = false;
    this._empty = true;
    this._listeners = {};
    this._listenersOnce = {};
    this._pipes = [];
  }
  /**
   * Removes all listeners and pipes
   */
  clear() {
    this._listeners = {};
    this._listenersOnce = {};
    this._pipes.length = 0;
    this._empty = true;
  }
  on(eventName, handler) {
    this._empty = false;
    this._listeners[eventName] = this._listeners[eventName] ?? [];
    this._listeners[eventName].push(handler);
    return {
      close: () => this.off(eventName, handler)
    };
  }
  once(eventName, handler) {
    this._empty = false;
    this._listenersOnce[eventName] = this._listenersOnce[eventName] ?? [];
    this._listenersOnce[eventName].push(handler);
    return {
      close: () => this.off(eventName, handler)
    };
  }
  off(eventName, handler) {
    if (handler) {
      const newListeners = this._listeners[eventName]?.filter((h) => h !== handler);
      this._listeners[eventName] = newListeners;
      const newOnceListeners = this._listenersOnce[eventName]?.filter((h) => h !== handler);
      this._listenersOnce[eventName] = newOnceListeners;
    } else {
      delete this._listeners[eventName];
      delete this._listenersOnce[eventName];
    }
  }
  emit(eventName, event) {
    if (this._empty) {
      return;
    }
    if (this._paused) {
      return;
    }
    const listeners = this._listeners[eventName];
    if (listeners) {
      for (let i = 0; i < listeners.length; i++) {
        listeners[i](event);
      }
    }
    const onces = this._listenersOnce[eventName];
    this._listenersOnce[eventName] = [];
    if (onces) {
      for (let i = 0; i < onces.length; i++) {
        onces[i](event);
      }
    }
    for (let i = 0; i < this._pipes.length; i++) {
      this._pipes[i].emit(eventName, event);
    }
  }
  /**
   * Replay events from this emitter to another
   * @param emitter
   */
  pipe(emitter) {
    if (this === emitter) {
      throw Error("Cannot pipe to self");
    }
    this._empty = false;
    this._pipes.push(emitter);
    return {
      close: () => {
        const i = this._pipes.indexOf(emitter);
        if (i > -1) {
          this._pipes.splice(i, 1);
        }
      }
    };
  }
  /**
   * Remove any piped emitters
   * @param emitter
   */
  unpipe(emitter) {
    const i = this._pipes.indexOf(emitter);
    if (i > -1) {
      this._pipes.splice(i, 1);
    }
  }
  /**
   * Paused event emitters do not emit events
   */
  pause() {
    this._paused = true;
  }
  /**
   * Unpaused event emitter do emit events
   */
  unpause() {
    this._paused = false;
  }
}
export {
  EventEmitter
};

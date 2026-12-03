class BrowserComponent {
  constructor(nativeComponent) {
    this.nativeComponent = nativeComponent;
    this._paused = false;
    /**
     * Event name -> (original handler -> decorated wrapper)
     *
     * Supports multiple handlers per event name. Each registered handler is
     * decorated with pause-awareness; the original handler reference is the key
     * so callers can `off(eventName, originalHandler)` by the same reference they
     * passed to `on`.
     */
    this._nativeHandlers = /* @__PURE__ */ new Map();
  }
  on(eventName, handler) {
    let perEvent = this._nativeHandlers.get(eventName);
    if (!perEvent) {
      perEvent = /* @__PURE__ */ new Map();
      this._nativeHandlers.set(eventName, perEvent);
    }
    if (perEvent.has(handler)) {
      return;
    }
    const decorated = this._decorate(handler);
    perEvent.set(handler, decorated);
    this.nativeComponent.addEventListener(eventName, decorated);
  }
  off(eventName, handler) {
    const perEvent = this._nativeHandlers.get(eventName);
    if (!perEvent) {
      return;
    }
    if (!handler) {
      for (const [, decorated2] of perEvent) {
        this.nativeComponent.removeEventListener(eventName, decorated2);
      }
      this._nativeHandlers.delete(eventName);
      return;
    }
    const decorated = perEvent.get(handler);
    if (decorated) {
      this.nativeComponent.removeEventListener(eventName, decorated);
      perEvent.delete(handler);
      if (perEvent.size === 0) {
        this._nativeHandlers.delete(eventName);
      }
    }
  }
  _decorate(handler) {
    return (evt) => {
      if (!this._paused) {
        handler(evt);
      }
    };
  }
  pause() {
    this._paused = true;
  }
  resume() {
    this._paused = false;
  }
  clear() {
    for (const [eventName, perEvent] of this._nativeHandlers) {
      for (const [, decorated] of perEvent) {
        this.nativeComponent.removeEventListener(eventName, decorated);
      }
    }
    this._nativeHandlers.clear();
  }
}
class BrowserEvents {
  constructor(_windowGlobal, _documentGlobal) {
    this._windowGlobal = _windowGlobal;
    this._documentGlobal = _documentGlobal;
    this._windowComponent = new BrowserComponent(this._windowGlobal);
    this._documentComponent = new BrowserComponent(this._documentGlobal);
  }
  get window() {
    return this._windowComponent;
  }
  get document() {
    return this._documentComponent;
  }
  pause() {
    this.window.pause();
    this.document.pause();
  }
  resume() {
    this.window.resume();
    this.document.resume();
  }
  clear() {
    this.window.clear();
    this.document.clear();
  }
}
export {
  BrowserComponent,
  BrowserEvents
};

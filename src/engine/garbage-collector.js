const DefaultGarbageCollectionOptions = {
  textureCollectInterval: 6e4
  // TODO future work to integrate the font and text configuration, refactor existing collection mechanism
  // fontCollectInterval: 60_000,
  // textMeasurementCollectInterval: 60_000,
};
class GarbageCollector {
  constructor(options) {
    this.options = options;
    this._running = false;
    this._collectionMap = /* @__PURE__ */ new Map();
    this._collectors = /* @__PURE__ */ new Map();
    /**
     * Runs the collection loop to cleanup any stale resources given the registered collect handlers
     */
    this.collectStaleResources = (deadline) => {
      if (!this._running) {
        return;
      }
      for (const [type, [collector, timeoutInterval]] of this._collectors.entries()) {
        const now = this.options.getTimestamp();
        for (const [resource, [resourceType, time]] of this._collectionMap.entries()) {
          if (type !== resourceType || time + timeoutInterval >= now) {
            continue;
          }
          const collected = collector(resource);
          if (collected) {
            this._collectionMap.delete(resource);
          }
        }
      }
      this._collectHandle = requestIdleCallback(this.collectStaleResources);
    };
  }
  /**
   *
   * @param type Resource type
   * @param timeoutInterval If resource type exceeds interval in milliseconds collect() is called
   * @param collect Collection implementation, returns true if collected
   */
  registerCollector(type, timeoutInterval, collect) {
    this._collectors.set(type, [collect, timeoutInterval]);
  }
  /**
   * Add a resource to be tracked for collection
   * @param type
   * @param resource
   */
  addCollectableResource(type, resource) {
    this._collectionMap.set(resource, [type, this.options.getTimestamp()]);
  }
  /**
   * Update the resource last used timestamp preventing collection
   * @param resource
   */
  touch(resource) {
    const collectionData = this._collectionMap.get(resource);
    if (collectionData) {
      this._collectionMap.set(resource, [collectionData[0], this.options.getTimestamp()]);
    }
  }
  /**
   * Force collect all resources, useful for shutting down a game
   * or if you know that you will not use anything you've allocated before now
   */
  forceCollectAll() {
    for (const [_, [collector]] of this._collectors.entries()) {
      for (const [resource] of this._collectionMap.entries()) {
        const collected = collector(resource);
        if (collected) {
          this._collectionMap.delete(resource);
        }
      }
    }
  }
  get isRunning() {
    return this._running;
  }
  /**
   * Starts the garbage collection loop
   */
  start() {
    this._running = true;
    this.collectStaleResources();
  }
  /**
   * Stops the garbage collection loop
   */
  stop() {
    this._running = false;
    cancelIdleCallback(this._collectHandle);
  }
}
export {
  DefaultGarbageCollectionOptions,
  GarbageCollector
};

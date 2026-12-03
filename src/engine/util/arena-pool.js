import { Logger } from "../util/log.js";
class ArenaPool {
  constructor(builder, recycler, maxObjects = 100) {
    this.builder = builder;
    this.recycler = recycler;
    this.maxObjects = maxObjects;
    this.totalAllocations = 0;
    this.index = 0;
    this.objects = [];
    this.disableWarnings = false;
    this._logger = Logger.getInstance();
  }
  dispose() {
    this.objects.length = 0;
  }
  preallocate() {
    for (let i = 0; i < this.maxObjects; i++) {
      this.objects[i] = this.builder();
    }
  }
  /**
   * Use many instances out of the in the context and return all to the pool.
   *
   * By returning values out of the context they will be un-hooked from the pool and are free to be passed to consumers
   * @param context
   */
  using(context) {
    const result = context(this);
    if (result) {
      return this.done(...result);
    }
    return this.done();
  }
  /**
   * Use a single instance out of th pool and immediately return it to the pool
   * @param context
   */
  borrow(context) {
    const object = this.get();
    context(object);
    this.index--;
  }
  /**
   * Retrieve a value from the pool, will allocate a new instance if necessary or recycle from the pool
   */
  get() {
    if (this.index === this.maxObjects) {
      if (!this.disableWarnings) {
        this._logger.warn("Max pooled objects reached, possible memory leak? Doubling");
      }
      this.maxObjects = this.maxObjects * 2;
    }
    if (this.objects[this.index]) {
      if (this.recycler) {
        return this.recycler(this.objects[this.index++]);
      }
      return this.objects[this.index++];
    } else {
      this.totalAllocations++;
      const object = this.objects[this.index++] = this.builder();
      return object;
    }
  }
  /**
   * Retrieve a value from the pool like {@link ArenaPool.get}, passing arguments along. A new instance gets them from the
   * builder, a reused instance is passed to the recycler with them. Without a recycler a reused instance comes back as it
   * was.
   *
   * The argument types come from the builder's parameters.
   * @param args Arguments for the builder or recycler
   */
  getWith(...args) {
    if (this.index === this.maxObjects) {
      if (!this.disableWarnings) {
        this._logger.warn("Max pooled objects reached, possible memory leak? Doubling");
      }
      this.maxObjects = this.maxObjects * 2;
    }
    if (this.objects[this.index]) {
      if (this.recycler) {
        return this.recycler(this.objects[this.index++], ...args);
      }
      return this.objects[this.index++];
    } else {
      this.totalAllocations++;
      const object = this.objects[this.index++] = this.builder(...args);
      return object;
    }
  }
  done(...objects) {
    this.index = 0;
    for (const object of objects) {
      const poolIndex = this.objects.indexOf(object);
      this.objects[poolIndex] = this.builder();
      this.totalAllocations++;
    }
    return objects;
  }
}
export {
  ArenaPool
};

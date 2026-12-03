class RentalPool {
  constructor(builder, cleaner, preAllocate = 1) {
    this.builder = builder;
    this.cleaner = cleaner;
    this._pool = [];
    this._size = 0;
    this._returned = /* @__PURE__ */ new WeakSet();
    this.grow(preAllocate);
  }
  /**
   * Grow the pool size by an amount
   * @param amount
   */
  grow(amount) {
    if (amount > 0) {
      this._size += amount;
      for (let i = 0; i < amount; i++) {
        this._pool.push(this.builder());
      }
    }
  }
  /**
   * Rent an object from the pool, optionally clean it. If not cleaned previous state may be set.
   *
   * The pool will automatically double if depleted
   * @param clean
   */
  rent(clean = false) {
    if (this._pool.length === 0) {
      this.grow(this._size);
    }
    const item = clean ? this.cleaner(this._pool.pop()) : this._pool.pop();
    if (item && typeof item === "object") {
      this._returned.delete(item);
    }
    return item;
  }
  /**
   * Return an object to the pool
   * @param object
   */
  return(object) {
    if (object && typeof object === "object" && this._returned.has(object)) {
      return;
    }
    if (object && typeof object === "object") {
      this._returned.add(object);
    }
    this._pool.push(object);
  }
}
export {
  RentalPool
};

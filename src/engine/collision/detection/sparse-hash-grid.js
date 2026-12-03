import { Color } from "../../color.js";
import { RentalPool } from "../../util/rental-pool.js";
import { BoundingBox } from "../bounding-box.js";
class HashGridProxy {
  constructor(object, gridSize) {
    this.object = object;
    this.id = -1;
    this.cells = [];
    this.hasZeroBounds = false;
    this.gridSize = gridSize;
    this.bounds = object.bounds;
    this.hasZeroBounds = this.bounds.hasZeroDimensions;
    this.leftX = Math.floor(this.bounds.left / this.gridSize);
    this.rightX = Math.floor(this.bounds.right / this.gridSize);
    this.bottomY = Math.floor(this.bounds.bottom / this.gridSize);
    this.topY = Math.floor(this.bounds.top / this.gridSize);
  }
  /**
   * Has the hashed bounds changed
   *
   * Refreshes `bounds` as a side effect (via {@apilink updateBounds}) so callers that need the current
   * bounds regardless of the result (see {@apilink SparseHashGrid.update}) don't have to recompute them
   */
  refreshAndCheckChanged() {
    this.updateBounds();
    const bounds = this.bounds;
    const leftX = Math.floor(bounds.left / this.gridSize);
    const rightX = Math.floor(bounds.right / this.gridSize);
    const bottomY = Math.floor(bounds.bottom / this.gridSize);
    const topY = Math.floor(bounds.top / this.gridSize);
    if (this.leftX !== leftX || this.rightX !== rightX || this.bottomY !== bottomY || this.topY !== topY) {
      return true;
    }
    return false;
  }
  /**
   * Clears all collider references
   */
  clear() {
    for (const cell of this.cells) {
      const index = cell.proxies.indexOf(this);
      if (index > -1) {
        cell.proxies.splice(index, 1);
      }
    }
  }
  /**
   * Update bounds of the proxy
   */
  updateBounds() {
    this.bounds = this.object.bounds;
  }
  /**
   * Updates the hashed bounds coordinates
   *
   * Only called after {@apilink refreshAndCheckChanged} returns true, which has already refreshed `bounds`
   */
  update() {
    this.leftX = Math.floor(this.bounds.left / this.gridSize);
    this.rightX = Math.floor(this.bounds.right / this.gridSize);
    this.bottomY = Math.floor(this.bounds.bottom / this.gridSize);
    this.topY = Math.floor(this.bounds.top / this.gridSize);
    this.hasZeroBounds = this.bounds.hasZeroDimensions;
  }
}
const HASH_GRID_KEY_BOUND = 1 << 20;
const HASH_GRID_KEY_RANGE = HASH_GRID_KEY_BOUND * 2;
class HashGridCell {
  constructor() {
    this.proxies = [];
  }
  configure(x, y) {
    this.x = x;
    this.y = y;
    this.key = HashGridCell.calculateHashKey(x, y);
  }
  static calculateHashKey(x, y) {
    if (x >= -HASH_GRID_KEY_BOUND && x <= HASH_GRID_KEY_BOUND && y >= -HASH_GRID_KEY_BOUND && y <= HASH_GRID_KEY_BOUND) {
      return (x + HASH_GRID_KEY_BOUND) * HASH_GRID_KEY_RANGE + (y + HASH_GRID_KEY_BOUND);
    }
    return BigInt(x) * BigInt(4294967296) + BigInt(y);
  }
}
class SparseHashGrid {
  constructor(options) {
    this.bounds = new BoundingBox();
    this._hashGridCellPool = new RentalPool(
      () => new HashGridCell(),
      (instance) => {
        instance.configure(0, 0);
        instance.proxies.length = 0;
        return instance;
      },
      1e3
    );
    this.gridSize = options.size;
    this.sparseHashGrid = /* @__PURE__ */ new Map();
    this.objectToProxy = /* @__PURE__ */ new Map();
    if (options.proxyFactory) {
      this._buildProxy = (object) => options.proxyFactory(object, this.gridSize);
    } else {
      this._buildProxy = (object) => new HashGridProxy(object, this.gridSize);
    }
  }
  query(boundsOrPoint) {
    const results = /* @__PURE__ */ new Set();
    if (boundsOrPoint instanceof BoundingBox) {
      const bounds = boundsOrPoint;
      const leftX = Math.floor(bounds.left / this.gridSize);
      const rightX = Math.floor(bounds.right / this.gridSize);
      const bottomY = Math.floor(bounds.bottom / this.gridSize);
      const topY = Math.floor(bounds.top / this.gridSize);
      for (let x = leftX; x <= rightX; x++) {
        for (let y = topY; y <= bottomY; y++) {
          const key = HashGridCell.calculateHashKey(x, y);
          const cell = this.sparseHashGrid.get(key);
          if (cell) {
            for (let i = 0; i < cell.proxies.length; i++) {
              cell.proxies[i].updateBounds();
              if (cell.proxies[i].bounds.intersect(bounds)) {
                results.add(cell.proxies[i].object);
              }
            }
          }
        }
      }
    } else {
      const point = boundsOrPoint;
      const key = HashGridCell.calculateHashKey(Math.floor(point.x / this.gridSize), Math.floor(point.y / this.gridSize));
      const cell = this.sparseHashGrid.get(key);
      if (cell) {
        for (let i = 0; i < cell.proxies.length; i++) {
          cell.proxies[i].updateBounds();
          if (cell.proxies[i].bounds.contains(point)) {
            results.add(cell.proxies[i].object);
          }
        }
      }
    }
    return Array.from(results);
  }
  get(xCoord, yCoord) {
    const key = HashGridCell.calculateHashKey(xCoord, yCoord);
    const cell = this.sparseHashGrid.get(key);
    return cell;
  }
  _insert(x, y, proxy) {
    const key = HashGridCell.calculateHashKey(x, y);
    let cell = this.sparseHashGrid.get(key);
    if (!cell) {
      cell = this._hashGridCellPool.rent();
      cell.configure(x, y);
      this.sparseHashGrid.set(cell.key, cell);
    }
    cell.proxies.push(proxy);
    proxy.cells.push(cell);
    this.bounds.combine(proxy.bounds, this.bounds);
  }
  _remove(x, y, proxy) {
    const key = HashGridCell.calculateHashKey(x, y);
    const cell = this.sparseHashGrid.get(key);
    if (cell) {
      const proxies = cell.proxies;
      const proxyIndex = proxies.indexOf(proxy);
      if (proxyIndex > -1) {
        proxies[proxyIndex] = proxies[proxies.length - 1];
        proxies.pop();
      }
      const cells = proxy.cells;
      const cellIndex = cells.indexOf(cell);
      if (cellIndex > -1) {
        cells[cellIndex] = cells[cells.length - 1];
        cells.pop();
      }
      if (cell.proxies.length === 0) {
        this._hashGridCellPool.return(cell);
        this.sparseHashGrid.delete(key);
      }
    }
  }
  /**
   * **WARNING** TObjects must use the same coordPlan on their .bounds to work properly
   */
  track(target) {
    const proxy = this._buildProxy(target);
    this.objectToProxy.set(target, proxy);
    for (let x = proxy.leftX; x <= proxy.rightX; x++) {
      for (let y = proxy.topY; y <= proxy.bottomY; y++) {
        this._insert(x, y, proxy);
      }
    }
  }
  untrack(target) {
    const proxy = this.objectToProxy.get(target);
    if (proxy) {
      proxy.clear();
      this.objectToProxy.delete(target);
    }
  }
  update(targets) {
    let updated = 0;
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      const proxy = this.objectToProxy.get(target);
      if (!proxy) {
        continue;
      }
      if (proxy.refreshAndCheckChanged()) {
        for (let x = proxy.leftX; x <= proxy.rightX; x++) {
          for (let y = proxy.topY; y <= proxy.bottomY; y++) {
            this._remove(x, y, proxy);
          }
        }
        proxy.update();
        for (let x = proxy.leftX; x <= proxy.rightX; x++) {
          for (let y = proxy.topY; y <= proxy.bottomY; y++) {
            this._insert(x, y, proxy);
          }
        }
        updated++;
      }
    }
    return updated;
  }
  debug(ex, elapsed) {
    const color = Color.White;
    for (const cell of this.sparseHashGrid.values()) {
      ex.debug.drawRect(cell.x * this.gridSize, cell.y * this.gridSize, this.gridSize, this.gridSize, { color, lineWidth: 2 });
    }
  }
}
export {
  HashGridCell,
  HashGridProxy,
  SparseHashGrid
};

import { Color } from "../../color.js";
import { BoundingBox } from "../bounding-box.js";
class QuadTree {
  constructor(bounds, options) {
    this.bounds = bounds;
    this._defaultOptions = {
      maxDepth: 10,
      capacity: 10,
      level: 0
    };
    this.items = [];
    this._isDivided = false;
    this.topLeft = null;
    this.topRight = null;
    this.bottomLeft = null;
    this.bottomRight = null;
    this.options = this._defaultOptions;
    this.options = { ...this._defaultOptions, ...options ?? {} };
    this.halfWidth = bounds.width / 2;
    this.halfHeight = bounds.height / 2;
  }
  /**
   * Splits the quad tree one level deeper
   */
  _split() {
    this._isDivided = true;
    const newLevelOptions = {
      maxDepth: this.options.maxDepth,
      capacity: this.options.capacity,
      level: this.options.level + 1
    };
    this.topLeft = new QuadTree(
      new BoundingBox({
        left: this.bounds.left,
        top: this.bounds.top,
        right: this.bounds.left + this.halfWidth,
        bottom: this.bounds.top + this.halfHeight
      }),
      newLevelOptions
    );
    this.topRight = new QuadTree(
      new BoundingBox({
        left: this.bounds.left + this.halfWidth,
        top: this.bounds.top,
        right: this.bounds.right,
        bottom: this.bounds.top + this.halfHeight
      }),
      newLevelOptions
    );
    this.bottomLeft = new QuadTree(
      new BoundingBox({
        left: this.bounds.left,
        top: this.bounds.top + this.halfHeight,
        right: this.bounds.left + this.halfWidth,
        bottom: this.bounds.bottom
      }),
      newLevelOptions
    );
    this.bottomRight = new QuadTree(
      new BoundingBox({
        left: this.bounds.left + this.halfWidth,
        top: this.bounds.top + this.halfHeight,
        right: this.bounds.right,
        bottom: this.bounds.bottom
      }),
      newLevelOptions
    );
  }
  _insertIntoSubNodes(item) {
    if (this.topLeft?.bounds.overlaps(item.bounds)) {
      this.topLeft.insert(item);
    }
    if (this.topRight?.bounds.overlaps(item.bounds)) {
      this.topRight.insert(item);
    }
    if (this.bottomLeft?.bounds.overlaps(item.bounds)) {
      this.bottomLeft.insert(item);
    }
    if (this.bottomRight?.bounds.overlaps(item.bounds)) {
      this.bottomRight.insert(item);
    }
  }
  /**
   * Insert an item to be tracked in the QuadTree
   * @param item
   */
  insert(item) {
    if (this._isDivided) {
      this._insertIntoSubNodes(item);
      return;
    }
    this.items.push(item);
    if (this.items.length > this.options.capacity && this.options.level < this.options.maxDepth) {
      if (!this._isDivided) {
        this._split();
      }
      for (const item2 of this.items) {
        this._insertIntoSubNodes(item2);
      }
      this.items.length = 0;
    }
  }
  /**
   * Remove a tracked item in the QuadTree
   * @param item
   */
  remove(item) {
    if (!this.bounds.overlaps(item.bounds)) {
      return;
    }
    if (!this._isDivided) {
      const index = this.items.indexOf(item);
      if (index > -1) {
        this.items.splice(index, 1);
      }
      return;
    }
    if (this.topLeft?.bounds.overlaps(item.bounds)) {
      this.topLeft.remove(item);
    }
    if (this.topRight?.bounds.overlaps(item.bounds)) {
      this.topRight.remove(item);
    }
    if (this.bottomLeft?.bounds.overlaps(item.bounds)) {
      this.bottomLeft.remove(item);
    }
    if (this.bottomRight?.bounds.overlaps(item.bounds)) {
      this.bottomRight.remove(item);
    }
  }
  /**
   * Query the structure for all objects that intersect the bounding box
   * @param boundingBox
   * @returns items
   */
  query(boundingBox) {
    let results = this.items;
    if (this._isDivided) {
      if (this.topLeft.bounds.overlaps(boundingBox)) {
        results = results.concat(this.topLeft.query(boundingBox));
      }
      if (this.topRight.bounds.overlaps(boundingBox)) {
        results = results.concat(this.topRight.query(boundingBox));
      }
      if (this.bottomLeft.bounds.overlaps(boundingBox)) {
        results = results.concat(this.bottomLeft.query(boundingBox));
      }
      if (this.bottomRight.bounds.overlaps(boundingBox)) {
        results = results.concat(this.bottomRight.query(boundingBox));
      }
    }
    results = results.filter((item, index) => {
      return results.indexOf(item) >= index;
    });
    return results;
  }
  clear() {
    this.items = [];
    this._isDivided = false;
    this.topLeft = null;
    this.topRight = null;
    this.bottomLeft = null;
    this.bottomRight = null;
  }
  getAllItems() {
    let results = this.items;
    if (this._isDivided) {
      results = results.concat(this.topLeft.getAllItems());
      results = results.concat(this.topRight.getAllItems());
      results = results.concat(this.bottomLeft.getAllItems());
      results = results.concat(this.bottomRight.getAllItems());
    }
    results = results.filter((item, index) => {
      return results.indexOf(item) >= index;
    });
    return results;
  }
  getTreeDepth() {
    if (!this._isDivided) {
      return 0;
    }
    return 1 + Math.max(
      this.topLeft.getTreeDepth(),
      this.topRight.getTreeDepth(),
      this.bottomLeft.getTreeDepth(),
      this.bottomRight.getTreeDepth()
    );
  }
  debug(ctx) {
    this.bounds.debug(ctx, { color: Color.Yellow });
    if (this._isDivided) {
      this.topLeft.bounds.debug(ctx, { color: Color.Yellow });
      this.topRight.bounds.debug(ctx, { color: Color.Yellow });
      this.bottomLeft.bounds.debug(ctx, { color: Color.Yellow });
      this.bottomRight.bounds.debug(ctx, { color: Color.Yellow });
    }
  }
}
export {
  QuadTree
};

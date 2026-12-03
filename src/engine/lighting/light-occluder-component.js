import { Component } from "../entity-component-system/component.js";
import { Vector } from "../math/vector.js";
class LightOccluderComponent extends Component {
  constructor(options) {
    super();
    this._localVertices = null;
    this._shape = options.shape;
    this.castShadows = options.castShadows ?? true;
    this._offset = options.offset ?? Vector.Zero;
  }
  static {
    // @ts-ignore
    this._NAME = "LightOccluderComponent";
  }
  get shape() {
    return this._shape;
  }
  set shape(shape) {
    this._shape = shape;
    this._localVertices = null;
  }
  get offset() {
    return this._offset;
  }
  set offset(offset) {
    this._offset = offset;
    this._localVertices = null;
  }
  clone() {
    return new LightOccluderComponent({
      shape: this.shape,
      castShadows: this.castShadows,
      offset: this.offset.clone()
    });
  }
  /**
   * Evaluates the bounding shape vertices in local space, factoring in local offsets.
   * Returns an empty array for circular primitives. Cached until `shape` or `offset` are reassigned.
   */
  localVertices() {
    if (this._localVertices) {
      return this._localVertices;
    }
    if (this._shape.kind === "circle") {
      return this._localVertices = [];
    }
    let baseVerts = [];
    if (this._shape.kind === "polygon") {
      baseVerts = this._shape.vertices;
    } else {
      const anchor = this._shape.anchor ?? Vector.Half;
      const left = -this._shape.width * anchor.x;
      const top = -this._shape.height * anchor.y;
      const right = this._shape.width - this._shape.width * anchor.x;
      const bottom = this._shape.height - this._shape.height * anchor.y;
      baseVerts = [new Vector(left, top), new Vector(right, top), new Vector(right, bottom), new Vector(left, bottom)];
    }
    return this._localVertices = baseVerts.map((v) => v.add(this._offset));
  }
}
export {
  LightOccluderComponent
};

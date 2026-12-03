import { CoordPlane } from "../../math/coord-plane.js";
import { Transform } from "../../math/transform.js";
import { Component } from "../component.js";
import { Observable } from "../../util/observable.js";
import { Logger } from "../../util/log.js";
class TransformComponent extends Component {
  constructor() {
    super(...arguments);
    this._logger = Logger.getInstance();
    this._parentComponent = null;
    this._transform = new Transform();
    this._addChildTransform = (child) => {
      const childTxComponent = child.get(TransformComponent);
      if (childTxComponent) {
        childTxComponent._transform.parent = this._transform;
        childTxComponent._parentComponent = this;
      }
    };
    this._removeChildTransform = (child) => {
      const childTxComponent = child.get(TransformComponent);
      if (childTxComponent) {
        childTxComponent._transform.parent = null;
        childTxComponent._parentComponent = null;
      }
    };
    /**
     * Observable that emits when the z index changes on this component
     */
    this.zIndexChanged$ = new Observable();
    this._coordPlane = CoordPlane.World;
  }
  static {
    // @ts-ignore
    this._NAME = "TransformComponent";
  }
  get() {
    return this._transform;
  }
  onAdd(owner) {
    for (const child of owner.children) {
      this._addChildTransform(child);
    }
    owner.childrenAdded$.subscribe(this._addChildTransform);
    owner.childrenRemoved$.subscribe(this._removeChildTransform);
  }
  onRemove(previousOwner) {
    previousOwner.childrenAdded$.unsubscribe(this._addChildTransform);
    previousOwner.childrenRemoved$.unsubscribe(this._removeChildTransform);
    this._transform.parent = null;
    this._parentComponent = null;
  }
  /**
   * The z-index ordering of the entity, a higher values are drawn on top of lower values.
   * For example z=99 would be drawn on top of z=0.
   */
  get z() {
    return this._transform.z;
  }
  set z(val) {
    const oldz = this._transform.z;
    this._transform.z = val;
    if (oldz !== val) {
      this.zIndexChanged$.notifyAll(val);
    }
  }
  get globalZ() {
    return this._transform.globalZ;
  }
  set globalZ(z) {
    this._transform.globalZ = z;
  }
  /**
   * The {@apilink CoordPlane | `coordinate plane`} for this transform for the entity.
   */
  get coordPlane() {
    if (this._parentComponent) {
      return this._parentComponent.coordPlane;
    }
    return this._coordPlane;
  }
  set coordPlane(value) {
    if (!this._parentComponent) {
      this._coordPlane = value;
    } else {
      this._logger.warn(
        `Cannot set coordinate plane on child entity ${this.owner?.name}, children inherit their coordinate plane from their parents.`
      );
    }
  }
  get pos() {
    return this._transform.pos;
  }
  set pos(v) {
    this._transform.pos = v;
  }
  get globalPos() {
    return this._transform.globalPos;
  }
  set globalPos(v) {
    this._transform.globalPos = v;
  }
  get rotation() {
    return this._transform.rotation;
  }
  set rotation(rotation) {
    this._transform.rotation = rotation;
  }
  get globalRotation() {
    return this._transform.globalRotation;
  }
  set globalRotation(rotation) {
    this._transform.globalRotation = rotation;
  }
  get scale() {
    return this._transform.scale;
  }
  set scale(v) {
    this._transform.scale = v;
  }
  get globalScale() {
    return this._transform.globalScale;
  }
  set globalScale(v) {
    this._transform.globalScale = v;
  }
  applyInverse(v) {
    return this._transform.applyInverse(v);
  }
  apply(v) {
    return this._transform.apply(v);
  }
  clone() {
    const component = new TransformComponent();
    component._transform = this._transform.clone();
    component._coordPlane = this._coordPlane;
    return component;
  }
  /**
   * Custom serialization - only store local transform values
   * Private fields (_transform, _parentComponent) are automatically excluded
   */
  serialize() {
    const type = this.constructor.name;
    const data = {
      type,
      pos: { x: this.pos.x, y: this.pos.y },
      rotation: this.rotation,
      scale: { x: this.scale.x, y: this.scale.y },
      z: this.z
    };
    if (!this._parentComponent) {
      data.coordPlane = this._coordPlane;
    }
    return data;
  }
  /**
   * Restore state from serialized data
   */
  deserialize(data) {
    this.pos = { x: data.pos.x, y: data.pos.y };
    this.rotation = data.rotation;
    this.scale = { x: data.scale.x, y: data.scale.y };
    this.z = data.z;
    if (data.coordPlane !== void 0 && !this._parentComponent) {
      this._coordPlane = data.coordPlane;
    }
  }
}
export {
  TransformComponent
};

import { Component } from "../entity-component-system/component.js";
class PointerComponent extends Component {
  constructor(options) {
    super();
    /**
     * Use any existing Collider component geometry for pointer events. This is useful if you want
     * user pointer events only to trigger on the same collision geometry used in the collider component
     * for collision resolution. Default is `true`.
     */
    this.useColliderShape = true;
    /**
     * Use any existing Graphics component bounds for pointers. This is useful if you want the axis aligned
     * bounds around the graphic to trigger pointer events. Default is `true`.
     */
    this.useGraphicsBounds = true;
    this.useColliderShape = options?.useColliderShape ?? this.useColliderShape;
    this.useGraphicsBounds = options?.useGraphicsBounds ?? this.useGraphicsBounds;
    this.localBounds = options?.localBounds;
  }
  static {
    // @ts-ignore
    this._NAME = "PointerComponent";
  }
}
export {
  PointerComponent
};

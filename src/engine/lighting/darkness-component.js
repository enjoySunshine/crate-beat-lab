import { Component } from "../entity-component-system/component.js";
import { Color } from "../color.js";
class DarknessComponent extends Component {
  static {
    // @ts-ignore
    this._NAME = "DarknessComponent";
  }
  constructor(options) {
    super();
    this.color = options?.color ?? Color.fromRGB(0, 0, 10);
    this.intensity = options?.intensity ?? 0.85;
    this.width = options?.width ?? Infinity;
    this.height = options?.height ?? Infinity;
  }
}
export {
  DarknessComponent
};

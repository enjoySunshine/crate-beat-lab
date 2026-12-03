import { Component } from "../entity-component-system/component.js";
class DebugGraphicsComponent extends Component {
  constructor(draw, useTransform = true) {
    super();
    this.draw = draw;
    this.useTransform = useTransform;
  }
  static {
    // @ts-ignore
    this._NAME = "DebugGraphicsComponent";
  }
}
export {
  DebugGraphicsComponent
};

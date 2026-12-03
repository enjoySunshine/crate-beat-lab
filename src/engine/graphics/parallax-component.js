import { Component } from "../entity-component-system/component.js";
import { vec } from "../math/vector.js";
class ParallaxComponent extends Component {
  constructor(parallaxFactor) {
    super();
    this.parallaxFactor = vec(1, 1);
    this.parallaxFactor = parallaxFactor ?? this.parallaxFactor;
  }
  static {
    // @ts-ignore
    this._NAME = "ParallaxComponent";
  }
}
export {
  ParallaxComponent
};

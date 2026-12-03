import { Vector } from "../../math/vector.js";
import { Component } from "../component.js";
class MotionComponent extends Component {
  constructor() {
    super(...arguments);
    /**
     * The velocity of an entity in pixels per second
     */
    this.vel = Vector.Zero;
    /**
     * The maximum component-wise velocity of an entity in pixels per second
     */
    this.maxVel = Vector.One.scaleEqual(Infinity);
    /**
     * The acceleration of entity in pixels per second^2
     */
    this.acc = Vector.Zero;
    /**
     * The scale rate of change in scale units per second
     */
    this.scaleFactor = Vector.Zero;
    /**
     * The angular velocity which is how quickly the entity is rotating in radians per second
     */
    this.angularVelocity = 0;
    /**
     * The amount of torque applied to the entity, angular acceleration is torque * inertia
     */
    this.torque = 0;
    /**
     * Inertia can be thought of as the resistance to motion
     */
    this.inertia = 1;
    /**
     * Configure per-entity integration systems
     */
    this.integration = {
      onScreenOnly: false
    };
  }
  static {
    // @ts-ignore
    this._NAME = "MotionComponent";
  }
}
export {
  MotionComponent
};

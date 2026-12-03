import { Component } from "../entity-component-system/component.js";
import { Color } from "../color.js";
import { Logger } from "../util/log.js";
class ConeLightComponent extends Component {
  constructor(options) {
    super();
    this._currentIntensity = null;
    this.color = options?.color ?? Color.White;
    this.intensity = options?.intensity ?? 1;
    this.radius = options?.radius ?? 200;
    this.angle = options?.angle ?? Math.PI / 3;
    this.direction = options?.direction ?? 0;
    this.softness = options?.softness ?? 0.25;
    this.flicker = options?.flicker;
    this.enabled = options?.enabled ?? true;
    if (true) {
      if (this.radius < 0 || this.intensity < 0) {
        Logger.getInstance().warn(
          `ConeLightComponent created with negative radius (${this.radius}) or intensity (${this.intensity}), this is likely a bug`
        );
      }
      if (this.softness < 0 || this.softness > 1) {
        Logger.getInstance().warn(`ConeLightComponent softness (${this.softness}) should be between 0.0 and 1.0`);
      }
    }
  }
  static {
    // @ts-ignore
    this._NAME = "ConeLightComponent";
  }
  /**
   * Runtime intensity after flicker calculations are applied, written by the {@apilink FlickerSystem}.
   * Until a {@apilink FlickerSystem} writes a value (e.g. a {@apilink LightingSystem} added manually
   * without one), reads track the live {@apilink ConeLightComponent.intensity} value.
   */
  get currentIntensity() {
    return this._currentIntensity ?? this.intensity;
  }
  set currentIntensity(value) {
    this._currentIntensity = value;
  }
}
export {
  ConeLightComponent
};

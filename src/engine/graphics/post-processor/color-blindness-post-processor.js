import colorBlindCorrectSource from "../../_asset_stub.js";
import { ColorBlindnessMode } from "./color-blindness-mode.js";
import { ShaderPass } from "../context/shader-pipeline/shader-pass.js";
class ColorBlindnessPostProcessor {
  constructor(_colorBlindnessMode, simulate = false) {
    this._colorBlindnessMode = _colorBlindnessMode;
    this._simulate = false;
    this._simulate = simulate;
  }
  initialize(graphicsContext) {
    this._pass = new ShaderPass({
      graphicsContext,
      name: "color blindness",
      fragmentSource: colorBlindCorrectSource
    });
    this.simulate = this._simulate;
    this.colorBlindnessMode = this._colorBlindnessMode;
  }
  process(source, destination) {
    this._pass.draw(source, destination);
  }
  set colorBlindnessMode(colorBlindMode) {
    this._colorBlindnessMode = colorBlindMode;
    if (this._pass) {
      if (this._colorBlindnessMode === ColorBlindnessMode.Protanope) {
        this._pass.uniforms.u_type = 0;
      } else if (this._colorBlindnessMode === ColorBlindnessMode.Deuteranope) {
        this._pass.uniforms.u_type = 1;
      } else if (this._colorBlindnessMode === ColorBlindnessMode.Tritanope) {
        this._pass.uniforms.u_type = 2;
      }
    }
  }
  get colorBlindnessMode() {
    return this._colorBlindnessMode;
  }
  set simulate(value) {
    this._simulate = value;
    if (this._pass) {
      this._pass.uniforms.u_simulate = value;
    }
  }
  get simulate() {
    return this._simulate;
  }
}
export {
  ColorBlindnessPostProcessor
};

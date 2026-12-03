import { AffineMatrix } from "../../math/affine-matrix.js";
import { Color } from "../../color.js";
class DrawCall {
  constructor() {
    this.z = 0;
    this.priority = 0;
    this.renderer = "";
    this.transform = AffineMatrix.identity();
    this.state = {
      z: 0,
      opacity: 1,
      tint: Color.White,
      material: null
    };
    this.args = new Array(10);
  }
}
export {
  DrawCall
};

import { AffineMatrix } from "../../math/affine-matrix.js";
import { RentalPool } from "../../util/rental-pool.js";
class TransformStack {
  constructor() {
    this._pool = new RentalPool(
      () => AffineMatrix.identity(),
      (mat) => mat.reset(),
      100
    );
    this._transforms = [];
    this._currentTransform = this._pool.rent(true);
  }
  save() {
    this._transforms.push(this._currentTransform);
    this._currentTransform = this._currentTransform.clone(this._pool.rent());
  }
  restore() {
    this._pool.return(this._currentTransform);
    this._currentTransform = this._transforms.pop();
  }
  translate(x, y) {
    return this._currentTransform.translate(x, y);
  }
  rotate(angle) {
    return this._currentTransform.rotate(angle);
  }
  scale(x, y) {
    return this._currentTransform.scale(x, y);
  }
  reset() {
    this._currentTransform.reset();
  }
  set current(matrix) {
    this._currentTransform = matrix;
  }
  get current() {
    return this._currentTransform;
  }
}
export {
  TransformStack
};

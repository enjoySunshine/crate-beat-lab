import { Vector } from "./vector.js";
class WatchVector extends Vector {
  constructor(original, change) {
    super(original.x, original.y);
    this.original = original;
    this.change = change;
  }
  get x() {
    return this._x = this.original.x;
  }
  set x(newX) {
    if (newX !== this._x) {
      this.change(newX, this._y);
      this._x = this.original.x = newX;
    }
  }
  get y() {
    return this._y = this.original.y;
  }
  set y(newY) {
    if (newY !== this._y) {
      this.change(this._x, newY);
      this._y = this.original.y = newY;
    }
  }
  setTo(x, y) {
    this.x = x;
    this.y = y;
  }
}
export {
  WatchVector
};

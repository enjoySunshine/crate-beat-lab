import { Color } from "../../color.js";
import { RentalPool } from "../../util/rental-pool.js";
class ContextState {
  constructor() {
    this.opacity = 1;
    this.z = 0;
    this.tint = Color.White;
    this.material = null;
  }
}
class StateStack {
  constructor() {
    this._pool = new RentalPool(
      () => new ContextState(),
      (s) => {
        s.opacity = 1;
        s.z = 0;
        s.tint = Color.White;
        s.material = null;
        return s;
      },
      100
    );
    this.current = this._pool.rent(true);
    this._states = [];
  }
  _cloneState(dest) {
    dest.opacity = this.current.opacity;
    dest.z = this.current.z;
    dest.tint = this.current.tint?.clone();
    dest.material = this.current.material;
    return dest;
  }
  save() {
    this._states.push(this.current);
    this.current = this._cloneState(this._pool.rent());
  }
  restore() {
    this._pool.return(this.current);
    this.current = this._states.pop();
  }
}
export {
  ContextState,
  StateStack
};

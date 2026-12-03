import { nextActionId } from "../action.js";
class Delay {
  constructor(duration) {
    this.id = nextActionId();
    this._elapsedTime = 0;
    this._started = false;
    this._stopped = false;
    this._delay = duration;
  }
  update(elapsed) {
    if (!this._started) {
      this._started = true;
    }
    this._elapsedTime += elapsed;
  }
  isComplete() {
    return this._stopped || this._elapsedTime >= this._delay;
  }
  stop() {
    this._stopped = true;
    this._started = false;
  }
  reset() {
    this._elapsedTime = 0;
    this._started = false;
    this._stopped = false;
  }
}
export {
  Delay
};

import { GraphicsComponent } from "../../graphics/graphics-component.js";
import { nextActionId } from "../action.js";
class Blink {
  constructor(entity, timeVisible, timeNotVisible, numBlinks = 1) {
    this.id = nextActionId();
    this._timeVisible = 0;
    this._timeNotVisible = 0;
    this._elapsedTime = 0;
    this._totalTime = 0;
    this._stopped = false;
    this._started = false;
    this._graphics = entity.get(GraphicsComponent);
    this._timeVisible = timeVisible;
    this._timeNotVisible = timeNotVisible;
    this._duration = (timeVisible + timeNotVisible) * numBlinks;
  }
  update(elapsed) {
    if (!this._started) {
      this._started = true;
      this._elapsedTime = 0;
      this._totalTime = 0;
    }
    if (!this._graphics) {
      return;
    }
    this._elapsedTime += elapsed;
    this._totalTime += elapsed;
    if (this._graphics.isVisible && this._elapsedTime >= this._timeVisible) {
      this._graphics.isVisible = false;
      this._elapsedTime = 0;
    }
    if (!this._graphics.isVisible && this._elapsedTime >= this._timeNotVisible) {
      this._graphics.isVisible = true;
      this._elapsedTime = 0;
    }
    if (this.isComplete()) {
      this._graphics.isVisible = true;
    }
  }
  isComplete() {
    return this._stopped || this._totalTime >= this._duration;
  }
  stop() {
    if (this._graphics) {
      this._graphics.isVisible = true;
    }
    this._stopped = true;
    this._started = false;
  }
  reset() {
    this._started = false;
    this._stopped = false;
    this._elapsedTime = 0;
    this._totalTime = 0;
  }
}
export {
  Blink
};

import { GraphicsComponent } from "../../graphics/graphics-component.js";
import { Logger } from "../../util/log.js";
import { nextActionId } from "../action.js";
class Fade {
  constructor(entity, endOpacity, duration) {
    this.id = nextActionId();
    this._multiplier = 1;
    this._started = false;
    this._stopped = false;
    this._graphics = entity.get(GraphicsComponent);
    this._endOpacity = endOpacity;
    this._remainingTime = this._originalTime = duration;
  }
  update(elapsed) {
    if (!this._graphics) {
      return;
    }
    if (!this._started) {
      this._started = true;
      this._remainingTime = this._originalTime;
      if (this._endOpacity < this._graphics.opacity) {
        this._multiplier = -1;
      } else {
        this._multiplier = 1;
      }
    }
    if (this._remainingTime > 0) {
      this._graphics.opacity += this._multiplier * (Math.abs(this._graphics.opacity - this._endOpacity) * elapsed) / this._remainingTime;
    }
    this._remainingTime -= elapsed;
    if (this.isComplete()) {
      this._graphics.opacity = this._endOpacity;
    }
    Logger.getInstance().debug("[Action fade] Actor opacity:", this._graphics.opacity);
  }
  isComplete() {
    return this._stopped || this._remainingTime <= 0;
  }
  stop() {
    this._stopped = true;
    this._started = false;
  }
  reset() {
    this._started = false;
    this._stopped = false;
    this._remainingTime = this._originalTime;
  }
}
export {
  Fade
};

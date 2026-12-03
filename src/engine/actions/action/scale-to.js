import { vec, Vector } from "../../math/vector.js";
import { MotionComponent } from "../../entity-component-system/components/motion-component.js";
import { TransformComponent } from "../../entity-component-system/components/transform-component.js";
import { nextActionId } from "../action.js";
import { clamp, lerpVector, remap } from "../../math/index.js";
function isScaleToOptions(x) {
  return typeof x.scale === "object" && typeof x.duration === "number";
}
class ScaleToWithOptions {
  constructor(entity, options) {
    this.entity = entity;
    this.id = nextActionId();
    this._started = false;
    this._stopped = false;
    this._endScale = vec(1, 1);
    this._startScale = vec(1, 1);
    this._endScale = options.scale;
    this._tx = entity.get(TransformComponent);
    this._motion = entity.get(MotionComponent);
    if (!this._tx) {
      throw new Error(`Entity ${entity.name} has no TransformComponent, can only ScaleTo on Entities with TransformComponents.`);
    }
    this._durationMs = options.duration;
    this._currentMs = this._durationMs;
  }
  update(elapsed) {
    if (!this._started) {
      this._startScale = this._tx.scale.clone();
      this._started = true;
    }
    this._currentMs -= elapsed;
    const t = clamp(remap(0, this._durationMs, 0, 1, this._durationMs - this._currentMs), 0, 1);
    const newScale = lerpVector(this._startScale, this._endScale, t);
    const currentScale = this._tx.scale;
    const seconds = elapsed / 1e3;
    const sx = newScale.sub(currentScale).scale(seconds === 0 ? 0 : 1 / seconds);
    this._motion.scaleFactor = sx;
    if (this.isComplete()) {
      this._tx.scale = this._endScale;
      this._motion.scaleFactor = Vector.Zero;
    }
  }
  isComplete() {
    return this._stopped || this._currentMs < 0;
  }
  stop() {
    this._motion.scaleFactor = Vector.Zero;
    this._stopped = true;
    this._started = false;
    this._currentMs = 0;
  }
  reset() {
    this._currentMs = this._durationMs;
    this._started = false;
    this._stopped = false;
  }
}
class ScaleTo {
  constructor(entity, scaleX, scaleY, speedX, speedY) {
    this.id = nextActionId();
    this._started = false;
    this._stopped = false;
    this._tx = entity.get(TransformComponent);
    this._motion = entity.get(MotionComponent);
    this._endX = scaleX;
    this._endY = scaleY;
    this._speedX = speedX;
    this._speedY = speedY;
  }
  update(elapsed) {
    if (!this._started) {
      this._started = true;
      this._startX = this._tx.scale.x;
      this._startY = this._tx.scale.y;
      this._distanceX = Math.abs(this._endX - this._startX);
      this._distanceY = Math.abs(this._endY - this._startY);
    }
    if (!(Math.abs(this._tx.scale.x - this._startX) >= this._distanceX)) {
      const directionX = this._endY < this._startY ? -1 : 1;
      this._motion.scaleFactor.x = this._speedX * directionX;
    } else {
      this._motion.scaleFactor.x = 0;
    }
    if (!(Math.abs(this._tx.scale.y - this._startY) >= this._distanceY)) {
      const directionY = this._endY < this._startY ? -1 : 1;
      this._motion.scaleFactor.y = this._speedY * directionY;
    } else {
      this._motion.scaleFactor.y = 0;
    }
    if (this.isComplete()) {
      this._tx.scale = vec(this._endX, this._endY);
      this._motion.scaleFactor.x = 0;
      this._motion.scaleFactor.y = 0;
    }
  }
  isComplete() {
    return this._stopped || Math.abs(this._tx.scale.x - this._startX) >= this._distanceX - 0.01 && Math.abs(this._tx.scale.y - this._startY) >= this._distanceY - 0.01;
  }
  stop() {
    this._motion.scaleFactor.x = 0;
    this._motion.scaleFactor.y = 0;
    this._stopped = true;
    this._started = false;
  }
  reset() {
    this._started = false;
    this._stopped = false;
  }
}
export {
  ScaleTo,
  ScaleToWithOptions,
  isScaleToOptions
};

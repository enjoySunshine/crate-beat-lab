import { MotionComponent } from "../../entity-component-system/components/motion-component.js";
import { TransformComponent } from "../../entity-component-system/components/transform-component.js";
import { clamp, lerp, linear, remap } from "../../math/index.js";
import { Vector, vec } from "../../math/vector.js";
import { nextActionId } from "../action.js";
function isMoveToOptions(x) {
  return x.pos instanceof Vector && typeof x.duration === "number";
}
class MoveToWithOptions {
  constructor(entity, options) {
    this.entity = entity;
    this.id = nextActionId();
    this._started = false;
    this._stopped = false;
    this._easing = linear;
    this._end = options.pos;
    this._easing = options.easing ?? this._easing;
    this._tx = entity.get(TransformComponent);
    this._motion = entity.get(MotionComponent);
    if (!this._tx) {
      throw new Error(`Entity ${entity.name} has no TransformComponent, can only moveTo on Entities with TransformComponents.`);
    }
    this._durationMs = options.duration;
    this._currentMs = this._durationMs;
  }
  update(elapsed) {
    if (!this._started) {
      this._start = this._tx.pos.clone();
      this._started = true;
    }
    this._currentMs -= elapsed;
    const t = clamp(remap(0, this._durationMs, 0, 1, this._durationMs - this._currentMs), 0, 1);
    const currentPos = this._tx.pos;
    const newPosX = lerp(this._start.x, this._end.x, this._easing(t));
    const newPosY = lerp(this._start.y, this._end.y, this._easing(t));
    const seconds = elapsed / 1e3;
    const velX = seconds === 0 ? 0 : (newPosX - currentPos.x) / seconds;
    const velY = seconds === 0 ? 0 : (newPosY - currentPos.y) / seconds;
    this._motion.vel.x = velX;
    this._motion.vel.y = velY;
    if (this.isComplete(this.entity)) {
      this._tx.pos = vec(this._end.x, this._end.y);
      this._motion.vel = vec(0, 0);
    }
  }
  isComplete(entity) {
    return this._stopped || this._currentMs <= 0;
  }
  stop() {
    this._motion.vel = vec(0, 0);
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
class MoveTo {
  constructor(entity, destX, destY, speed) {
    this.entity = entity;
    this.id = nextActionId();
    this._started = false;
    this._stopped = false;
    this._tx = entity.get(TransformComponent);
    this._motion = entity.get(MotionComponent);
    this._end = new Vector(destX, destY);
    this._speed = speed;
  }
  update(elapsed) {
    if (!this._started) {
      this._started = true;
      this._start = new Vector(this._tx.pos.x, this._tx.pos.y);
      this._distance = this._start.distance(this._end);
      this._dir = this._end.sub(this._start).normalize();
    }
    const m = this._dir.scale(this._speed);
    this._motion.vel = vec(m.x, m.y);
    if (this.isComplete(this.entity)) {
      this._tx.pos = vec(this._end.x, this._end.y);
      this._motion.vel = vec(0, 0);
    }
  }
  isComplete(entity) {
    const tx = entity.get(TransformComponent);
    return this._stopped || new Vector(tx.pos.x, tx.pos.y).distance(this._start) >= this._distance;
  }
  stop() {
    this._motion.vel = vec(0, 0);
    this._stopped = true;
    this._started = false;
  }
  reset() {
    this._started = false;
    this._stopped = false;
  }
}
export {
  MoveTo,
  MoveToWithOptions,
  isMoveToOptions
};

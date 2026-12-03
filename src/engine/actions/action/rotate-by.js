import { nextActionId } from "../action.js";
import { TransformComponent } from "../../entity-component-system/components/transform-component.js";
import { MotionComponent } from "../../entity-component-system/components/motion-component.js";
import { canonicalizeAngle, clamp, TwoPI } from "../../math/util.js";
import { remap, RotationType } from "../../math/index.js";
function isRotateByOptions(x) {
  return typeof x.angleRadiansOffset === "number" && typeof x.duration === "number";
}
class RotateByWithOptions {
  constructor(entity, options) {
    this.entity = entity;
    this.id = nextActionId();
    this._started = false;
    this._stopped = false;
    this._offset = 0;
    this._startAngle = 0;
    this._travel = 0;
    this._currentAngle = 0;
    this._offset = options.angleRadiansOffset;
    this._tx = entity.get(TransformComponent);
    this._motion = entity.get(MotionComponent);
    if (!this._tx) {
      throw new Error(`Entity ${entity.name} has no TransformComponent, can only RotateBy on Entities with TransformComponents.`);
    }
    this._durationMs = options.duration;
    this._rotationType = options.rotationType;
    this._currentMs = this._durationMs;
  }
  update(elapsed) {
    if (!this._started) {
      this._startAngle = this._tx.rotation;
      this._currentAngle = this._startAngle;
      const canonicalOffset = canonicalizeAngle(this._offset);
      const isFullTurn = canonicalOffset === 0 && this._offset !== 0;
      const positivePath = isFullTurn ? TwoPI : canonicalOffset;
      const negativePath = isFullTurn ? -TwoPI : canonicalOffset - TwoPI;
      switch (this._rotationType) {
        case void 0:
          this._travel = this._offset;
          break;
        case RotationType.ShortestPath:
          this._travel = isFullTurn ? 0 : Math.abs(positivePath) <= Math.abs(negativePath) ? positivePath : negativePath;
          break;
        case RotationType.LongestPath:
          this._travel = isFullTurn ? Math.sign(this._offset) * TwoPI : Math.abs(positivePath) > Math.abs(negativePath) ? positivePath : negativePath;
          break;
        case RotationType.Clockwise:
          this._travel = positivePath;
          break;
        case RotationType.CounterClockwise:
          this._travel = negativePath;
          break;
      }
      if (this._offset === 0) {
        this._travel = 0;
      }
      this._started = true;
    }
    this._currentMs -= elapsed;
    const t = clamp(remap(0, this._durationMs, 0, 1, this._durationMs - this._currentMs), 0, 1);
    const newAngle = this._startAngle + this._travel * t;
    const seconds = elapsed / 1e3;
    const rx = seconds === 0 ? 0 : (newAngle - this._currentAngle) / seconds;
    this._currentAngle = newAngle;
    this._motion.angularVelocity = rx;
    if (this.isComplete()) {
      this._tx.rotation = canonicalizeAngle(this._startAngle + this._travel);
      this._motion.angularVelocity = 0;
    }
  }
  isComplete() {
    return this._stopped || this._currentMs < 0;
  }
  stop() {
    this._motion.angularVelocity = 0;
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
class RotateBy {
  constructor(entity, angleRadiansOffset, speed, rotationType) {
    this.id = nextActionId();
    this._start = null;
    this._distance = null;
    this._currentNonCannonAngle = null;
    this._started = false;
    this._stopped = false;
    this._tx = entity.get(TransformComponent);
    this._motion = entity.get(MotionComponent);
    this._speed = speed;
    this._offset = angleRadiansOffset;
    this._rotationType = rotationType || RotationType.ShortestPath;
  }
  update(elapsed) {
    if (!this._started) {
      this._started = true;
      this._start = this._tx.rotation;
      this._currentNonCannonAngle = this._tx.rotation;
      this._end = this._start + this._offset;
      const distance1 = Math.abs(this._end - this._start);
      const distance2 = TwoPI - distance1;
      if (distance1 > distance2) {
        this._shortDistance = distance2;
        this._longDistance = distance1;
      } else {
        this._shortDistance = distance1;
        this._longDistance = distance2;
      }
      this._shortestPathIsPositive = (this._start - this._end + TwoPI) % TwoPI >= Math.PI;
      switch (this._rotationType) {
        case RotationType.ShortestPath:
          this._distance = this._shortDistance;
          if (this._shortestPathIsPositive) {
            this._direction = 1;
          } else {
            this._direction = -1;
          }
          break;
        case RotationType.LongestPath:
          this._distance = this._longDistance;
          if (this._shortestPathIsPositive) {
            this._direction = -1;
          } else {
            this._direction = 1;
          }
          break;
        case RotationType.Clockwise:
          this._direction = 1;
          if (this._shortDistance >= 0) {
            this._distance = this._shortDistance;
          } else {
            this._distance = this._longDistance;
          }
          break;
        case RotationType.CounterClockwise:
          this._direction = -1;
          if (this._shortDistance <= 0) {
            this._distance = this._shortDistance;
          } else {
            this._distance = this._longDistance;
          }
          break;
      }
    }
    this._motion.angularVelocity = this._direction * this._speed;
    this._currentNonCannonAngle += this._direction * this._speed * (elapsed / 1e3);
    if (this.isComplete()) {
      this._tx.rotation = this._end;
      this._motion.angularVelocity = 0;
      this._stopped = true;
    }
  }
  isComplete() {
    if (this._distance === null) {
      return this._stopped;
    }
    const distanceTraveled = Math.abs(this._currentNonCannonAngle - this._start);
    return this._stopped || distanceTraveled >= Math.abs(this._distance);
  }
  stop() {
    this._motion.angularVelocity = 0;
    this._stopped = true;
    this._started = false;
  }
  reset() {
    this._started = false;
    this._stopped = false;
    this._start = null;
    this._currentNonCannonAngle = null;
    this._distance = null;
  }
}
export {
  RotateBy,
  RotateByWithOptions,
  isRotateByOptions
};

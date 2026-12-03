import { TransformComponent } from "../../entity-component-system/index.js";
import { BezierCurve, clamp, remap, vec } from "../../math/index.js";
import { nextActionId } from "../action.js";
class CurveBy {
  constructor(entity, options) {
    this.id = nextActionId();
    this._started = false;
    this._stopped = false;
    this._mode = "dynamic";
    this._entity = entity;
    this._tx = this._entity.get(TransformComponent);
    if (!this._tx) {
      throw new Error(`Entity ${entity.name} has no TransformComponent, can only curveTo on Entities with TransformComponents.`);
    }
    this._curve = this._curve = new BezierCurve({
      controlPoints: [vec(0, 0), ...options.controlPoints],
      quality: options.quality
    });
    this._durationMs = options.duration;
    this._mode = options.mode ?? this._mode;
    this._currentMs = this._durationMs;
  }
  update(elapsed) {
    if (!this._started) {
      this._curve.setControlPoint(0, this._tx.globalPos);
      this._curve.setControlPoint(1, this._curve.controlPoints[1].add(this._tx.globalPos));
      this._curve.setControlPoint(2, this._curve.controlPoints[2].add(this._tx.globalPos));
      this._curve.setControlPoint(3, this._curve.controlPoints[3].add(this._tx.globalPos));
      this._started = true;
    }
    this._currentMs -= elapsed;
    const t = clamp(remap(0, this._durationMs, 0, 1, this._durationMs - this._currentMs), 0, 1);
    if (this._mode === "dynamic") {
      this._tx.pos = this._curve.getPoint(t);
    } else {
      this._tx.pos = this._curve.getUniformPoint(t);
    }
    if (this.isComplete(this._entity)) {
      if (this._mode === "dynamic") {
        this._tx.pos = this._curve.getPoint(1);
      } else {
        this._tx.pos = this._curve.getUniformPoint(1);
      }
    }
  }
  isComplete(entity) {
    return this._stopped || this._currentMs < 0;
  }
  reset() {
    this._currentMs = this._durationMs;
    this._started = false;
    this._stopped = false;
  }
  stop() {
    this._stopped = true;
    this._started = false;
  }
}
export {
  CurveBy
};

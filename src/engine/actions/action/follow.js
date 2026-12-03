import { MotionComponent } from "../../entity-component-system/components/motion-component.js";
import { TransformComponent } from "../../entity-component-system/components/transform-component.js";
import { vec, Vector } from "../../math/vector.js";
import { nextActionId } from "../action.js";
class Follow {
  constructor(entity, entityToFollow, followDistance) {
    this.id = nextActionId();
    this._started = false;
    this._stopped = false;
    this._tx = entity.get(TransformComponent);
    this._motion = entity.get(MotionComponent);
    this._followTx = entityToFollow.get(TransformComponent);
    this._followMotion = entityToFollow.get(MotionComponent);
    this._current = new Vector(this._tx.pos.x, this._tx.pos.y);
    this._end = new Vector(this._followTx.pos.x, this._followTx.pos.y);
    this._maximumDistance = followDistance !== void 0 ? followDistance : this._current.distance(this._end);
    this._speed = 0;
  }
  update(elapsed) {
    if (!this._followTx || !this._followMotion) {
      this.stop();
      return;
    }
    if (!this._started) {
      this._started = true;
      this._distanceBetween = this._current.distance(this._end);
      this._dir = this._end.sub(this._current).normalize();
    }
    const actorToFollowSpeed = Math.sqrt(Math.pow(this._followMotion.vel.x, 2) + Math.pow(this._followMotion.vel.y, 2));
    if (actorToFollowSpeed !== 0) {
      this._speed = actorToFollowSpeed;
    }
    this._current = vec(this._tx.pos.x, this._tx.pos.y);
    this._end = vec(this._followTx.pos.x, this._followTx.pos.y);
    this._distanceBetween = this._current.distance(this._end);
    this._dir = this._end.sub(this._current).normalize();
    if (this._distanceBetween >= this._maximumDistance) {
      const m = this._dir.scale(this._speed);
      this._motion.vel = vec(m.x, m.y);
    } else {
      this._motion.vel = vec(0, 0);
    }
    if (this.isComplete()) {
      this._tx.pos = vec(this._end.x, this._end.y);
      this._motion.vel = vec(0, 0);
    }
  }
  stop() {
    this._motion.vel = vec(0, 0);
    this._stopped = true;
    this._started = false;
  }
  isComplete() {
    return this._stopped;
  }
  reset() {
    this._started = false;
    this._stopped = false;
  }
}
export {
  Follow
};

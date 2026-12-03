import { Vector } from "../math/vector.js";
import { clamp } from "../math/index.js";
class EulerIntegrator {
  static {
    // Scratch vectors to avoid allocation
    this._POS = new Vector(0, 0);
  }
  static {
    this._SCALE = new Vector(1, 1);
  }
  static {
    this._ACC = new Vector(0, 0);
  }
  static {
    this._VEL = new Vector(0, 0);
  }
  static {
    this._VEL_ACC = new Vector(0, 0);
  }
  static {
    this._SCALE_FACTOR = new Vector(0, 0);
  }
  static integrate(transform, motion, totalAcc, elapsed) {
    const seconds = elapsed / 1e3;
    motion.vel.addEqual(totalAcc.scale(seconds, EulerIntegrator._ACC));
    motion.vel.setTo(clamp(motion.vel.x, -motion.maxVel.x, motion.maxVel.x), clamp(motion.vel.y, -motion.maxVel.y, motion.maxVel.y));
    transform.pos.add(motion.vel.scale(seconds, EulerIntegrator._VEL), EulerIntegrator._POS).addEqual(totalAcc.scale(0.5 * seconds * seconds, EulerIntegrator._VEL_ACC));
    motion.angularVelocity += motion.torque * (1 / motion.inertia) * seconds;
    const rotation = transform.rotation + motion.angularVelocity * seconds;
    transform.scale.add(motion.scaleFactor.scale(seconds, this._SCALE_FACTOR), EulerIntegrator._SCALE);
    const tx = transform.get();
    tx.setTransform(EulerIntegrator._POS, rotation, EulerIntegrator._SCALE);
  }
}
export {
  EulerIntegrator
};

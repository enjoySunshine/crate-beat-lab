import { Color } from "../color.js";
import { Vector, vec } from "../math/vector.js";
import { TransformComponent } from "../entity-component-system/components/transform-component.js";
import { GraphicsComponent } from "../graphics/graphics-component.js";
import { Entity } from "../entity-component-system/entity.js";
import { BoundingBox } from "../collision/bounding-box.js";
import { clamp } from "../math/util.js";
import { MotionComponent, PauseComponent } from "../entity-component-system/index.js";
import { EulerIntegrator } from "../collision/integrator.js";
class Particle extends Entity {
  constructor(options) {
    super();
    this.beginColor = Color.White;
    this.endColor = Color.White;
    /**
     * Life of the particle in milliseconds
     */
    this.life = 300;
    this.fade = false;
    // Color transitions
    this._rRate = 1;
    this._gRate = 1;
    this._bRate = 1;
    this._aRate = 0;
    this._currentColor = Color.White;
    this.size = 5;
    this.sizeRate = 0;
    this.isVisible = true;
    this.isOffscreen = false;
    this.pauseComponent = new PauseComponent({ canPause: true });
    this.particleTransform = "global" /* Global */;
    this.name = `Particle#${this.id}`;
    this._isDead = false;
    this.addComponent(this.transform = new TransformComponent());
    this.addComponent(this.motion = new MotionComponent());
    this.addComponent(this.graphics = new GraphicsComponent());
    this.addComponent(this.pauseComponent);
    this.configure(options);
  }
  registerEmitter(emitter) {
    this._emitter = emitter;
    if (this.particleTransform === "global" /* Global */) {
      const globalPos = this._emitter.transform.globalPos;
      this.transform.pos = this.transform.pos.add(globalPos);
      this.motion.vel = this.motion.vel.rotate(this._emitter.transform.globalRotation);
    }
  }
  configure(options) {
    this._isDead = false;
    this.particleTransform = options.transform ?? this.particleTransform;
    this.life = options.life ?? this.life;
    this.fade = options.fade ?? this.fade;
    this.size = options.size ?? this.size;
    this.endColor = options.endColor ?? this.endColor.clone();
    this.beginColor = options.beginColor ?? this.beginColor.clone();
    this._currentColor = this.beginColor.clone();
    this.graphic = options.graphic;
    this.graphics.opacity = options.opacity ?? this.graphics.opacity;
    this.transform.pos = options.pos ?? this.transform.pos;
    this.transform.rotation = options.rotation ?? 0;
    this.transform.scale = vec(1, 1);
    this.transform.z = options.z ?? 0;
    this.motion.vel = options.vel ?? this.motion.vel;
    this.motion.angularVelocity = options.angularVelocity ?? 0;
    this.motion.acc = options.acc ?? this.motion.acc;
    this._rRate = (this.endColor.r - this.beginColor.r) / this.life;
    this._gRate = (this.endColor.g - this.beginColor.g) / this.life;
    this._bRate = (this.endColor.b - this.beginColor.b) / this.life;
    this._aRate = this.graphics.opacity / this.life;
    this.startSize = options.startSize ?? 0;
    this.endSize = options.endSize ?? 0;
    if (this.endSize > 0 && this.startSize > 0) {
      this.sizeRate = (this.endSize - this.startSize) / this.life;
      this.size = this.startSize;
    }
    if (this.graphic) {
      this.graphics.use(this.graphic);
      this.graphics.onPostDraw = null;
    } else {
      this.graphics.localBounds = BoundingBox.fromDimension(this.size, this.size, Vector.Half);
      this.graphics.onPostDraw = (ctx) => {
        ctx.save();
        ctx.z = this.transform.z;
        ctx.drawCircle(vec(0, 0), this.size, this._currentColor);
        ctx.restore();
      };
    }
  }
  kill() {
    if (this._isDead) {
      return;
    }
    this._isDead = true;
    if (this._emitter?.isActive) {
      this._emitter.removeParticle(this);
    } else {
      super.kill();
    }
  }
  update(engine, elapsed) {
    this.life = this.life - elapsed;
    if (this.life < 0) {
      this.kill();
    }
    if (this.fade) {
      this.graphics.opacity = clamp(this._aRate * this.life, 1e-4, 1);
    }
    if (this.startSize && this.endSize && this.startSize > 0 && this.endSize > 0) {
      this.size = clamp(
        this.sizeRate * elapsed + this.size,
        Math.min(this.startSize, this.endSize),
        Math.max(this.startSize, this.endSize)
      );
    }
    this._currentColor.r = clamp(this._currentColor.r + this._rRate * elapsed, 0, 255);
    this._currentColor.g = clamp(this._currentColor.g + this._gRate * elapsed, 0, 255);
    this._currentColor.b = clamp(this._currentColor.b + this._bRate * elapsed, 0, 255);
    this._currentColor.a = this.graphics.opacity;
    let accel = this.motion.acc;
    if (this.focus) {
      accel = this.focus.sub(this.transform.pos).normalize().scale(this.focusAccel || 0).scale(elapsed / 1e3);
    }
    EulerIntegrator.integrate(this.transform, this.motion, accel, elapsed);
  }
}
var ParticleTransform = /* @__PURE__ */ ((ParticleTransform2) => {
  ParticleTransform2["Global"] = "global";
  ParticleTransform2["Local"] = "local";
  return ParticleTransform2;
})(ParticleTransform || {});
export {
  Particle,
  ParticleTransform
};

import { Actor } from "../actor.js";
import { vec } from "../math/vector.js";
import { Random } from "../math/random.js";
import { CollisionType } from "../collision/collision-type.js";
import { randomInRange } from "../math/util.js";
import { EmitterType } from "./emitter-type.js";
import { Particle, ParticleTransform } from "./particles.js";
import { RentalPool } from "../util/rental-pool.js";
class ParticleEmitter extends Actor {
  /**
   * @param config particle emitter options bag
   */
  constructor(config) {
    super({ width: config.width ?? 0, height: config.height ?? 0 });
    this._particlesToEmit = 0;
    this._particlePool = new RentalPool(
      () => new Particle({}),
      (p) => p,
      500
    );
    this.numParticles = 0;
    /**
     * Gets or sets the isEmitting flag
     */
    this.isEmitting = true;
    /**
     * Gets or sets the backing deadParticle collection
     */
    this.deadParticles = [];
    /**
     * Gets or sets the emission rate for particles (particles/sec)
     */
    this.emitRate = 1;
    //particles/sec
    /**
     * Gets or sets the emitter type for the particle emitter
     */
    this.emitterType = EmitterType.Rectangle;
    /**
     * Gets or sets the emitter radius, only takes effect when the {@apilink emitterType} is {@apilink EmitterType.Circle}
     */
    this.radius = 0;
    this.particle = {
      /**
       * Gets or sets the life of each particle in milliseconds
       */
      life: 2e3,
      transform: ParticleTransform.Global,
      graphic: void 0,
      opacity: 1,
      angularVelocity: 0,
      focus: void 0,
      focusAccel: void 0,
      randomRotation: false
    };
    this._activeParticles = [];
    const { particle, x, y, z, pos, isEmitting, emitRate, emitterType, radius, random } = { ...config };
    this.particle = { ...this.particle, ...particle };
    this.pos = pos ?? vec(x ?? 0, y ?? 0);
    this.z = z ?? 0;
    this.isEmitting = isEmitting ?? this.isEmitting;
    this.emitRate = emitRate ?? this.emitRate;
    this.emitterType = emitterType ?? this.emitterType;
    this.radius = radius ?? this.radius;
    this.body.collisionType = CollisionType.PreventCollision;
    this.random = random ?? new Random();
  }
  removeParticle(particle) {
    this.deadParticles.push(particle);
  }
  /**
   * Causes the emitter to emit particles
   * @param particleCount  Number of particles to emit right now
   */
  emitParticles(particleCount) {
    if (particleCount <= 0) {
      return;
    }
    particleCount = particleCount | 0;
    for (let i = 0; i < particleCount; i++) {
      const p = this._createParticle();
      if (this?.scene?.world) {
        if (this.particle.transform === ParticleTransform.Global) {
          this.scene.world.add(p);
        } else {
          this.addChild(p);
        }
      }
      this._activeParticles.push(p);
    }
  }
  clearParticles() {
    for (let i = 0; i < this._activeParticles.length; i++) {
      this.removeParticle(this._activeParticles[i]);
    }
  }
  // Creates a new particle given the constraints of the emitter
  _createParticle() {
    let ranX = 0;
    let ranY = 0;
    const angle = randomInRange(this.particle.minAngle || 0, this.particle.maxAngle || Math.PI * 2, this.random);
    const vel = randomInRange(this.particle.minSpeed || 0, this.particle.maxSpeed || 0, this.random);
    const size = this.particle.startSize || randomInRange(this.particle.minSize || 5, this.particle.maxSize || 5, this.random);
    const dx = vel * Math.cos(angle);
    const dy = vel * Math.sin(angle);
    if (this.emitterType === EmitterType.Rectangle) {
      ranX = randomInRange(0, this.width, this.random);
      ranY = randomInRange(0, this.height, this.random);
    } else if (this.emitterType === EmitterType.Circle) {
      const radius = randomInRange(0, this.radius, this.random);
      ranX = radius * Math.cos(angle);
      ranY = radius * Math.sin(angle);
    }
    const p = this._particlePool.rent();
    p.unparent();
    p.configure({
      transform: this.particle.transform,
      life: this.particle.life,
      opacity: this.particle.opacity,
      beginColor: this.particle.beginColor,
      endColor: this.particle.endColor,
      pos: vec(ranX, ranY),
      z: this.particle.transform === ParticleTransform.Global ? this.z : void 0,
      vel: vec(dx, dy),
      acc: this.particle.acc,
      angularVelocity: this.particle.angularVelocity,
      startSize: this.particle.startSize,
      endSize: this.particle.endSize,
      size,
      graphic: this.particle.graphic,
      fade: this.particle.fade
    });
    p.registerEmitter(this);
    if (this.particle.randomRotation) {
      p.transform.rotation = randomInRange(0, Math.PI * 2, this.random);
    }
    if (this.particle.focus) {
      p.focus = this.particle.focus.add(vec(this.pos.x, this.pos.y));
      p.focusAccel = this.particle.focusAccel;
    }
    return p;
  }
  update(engine, elapsed) {
    super.update(engine, elapsed);
    if (this.isEmitting) {
      this._particlesToEmit += this.emitRate * (elapsed / 1e3);
      if (this._particlesToEmit > 1) {
        this.emitParticles(Math.floor(this._particlesToEmit));
        this._particlesToEmit = this._particlesToEmit - Math.floor(this._particlesToEmit);
      }
    }
    for (let i = 0; i < this.deadParticles.length; i++) {
      const p = this.deadParticles[i];
      if (this?.scene?.world) {
        if (p.particleTransform === ParticleTransform.Local) {
          this.removeChild(p);
        }
        this.scene.world.remove(p, false);
        this._particlePool.return(p);
      }
      const index = this._activeParticles.indexOf(p);
      if (index > -1) {
        this._activeParticles.splice(index, 1);
      }
    }
    this.deadParticles.length = 0;
  }
}
export {
  ParticleEmitter
};

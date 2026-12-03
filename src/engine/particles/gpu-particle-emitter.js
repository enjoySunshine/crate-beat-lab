import { Actor } from "../actor.js";
import { EmitterType } from "./emitter-type.js";
import { ParticleTransform } from "./particles.js";
import { GpuParticleRenderer } from "./gpu-particle-renderer.js";
import { GraphicsComponent } from "../graphics/graphics-component.js";
import { Random } from "../math/random.js";
import { vec } from "../math/vector.js";
import { clamp } from "../math/index.js";
class GpuParticleEmitter extends Actor {
  constructor(config) {
    super({ name: `GpuParticleEmitter`, width: config.width, height: config.height });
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
    this.graphics = new GraphicsComponent();
    this.isEmitting = false;
    this.emitRate = 1;
    this.emitterType = EmitterType.Rectangle;
    this.radius = 0;
    this.maxParticles = 2e3;
    this._isCanvasFallback = false;
    this._particlesToEmit = 0;
    this.addComponent(this.graphics, true);
    this.graphics.onPostDraw = this.draw.bind(this);
    const { particle, maxParticles, x, y, z, pos, isEmitting, emitRate, emitterType, radius, random } = { ...config };
    this.maxParticles = clamp(maxParticles ?? this.maxParticles, 0, GpuParticleRenderer.GPU_MAX_PARTICLES);
    this.pos = pos ?? vec(x ?? 0, y ?? 0);
    this.z = z ?? 0;
    this.isEmitting = isEmitting ?? this.isEmitting;
    this.emitRate = emitRate ?? this.emitRate;
    this.emitterType = emitterType ?? this.emitterType;
    this.radius = radius ?? this.radius;
    this.particle = { ...this.particle, ...particle };
    this.random = random ?? new Random();
    this.renderer = new GpuParticleRenderer(this, this.random, this.particle);
  }
  get pos() {
    return this.transform.pos;
  }
  set pos(pos) {
    this.transform.pos = pos;
  }
  get z() {
    return this.transform.z;
  }
  set z(z) {
    this.transform.z = z;
  }
  _initialize(engine) {
    super._initialize(engine);
    const context = engine.graphicsContext.asWebGL("GpuParticleEmitter");
    if (context) {
      this.renderer.initialize(context.__gl, context);
    } else {
      this._isCanvasFallback = true;
    }
  }
  update(engine, elapsed) {
    super.update(engine, elapsed);
    if (this._isCanvasFallback) {
      return;
    }
    if (this.isEmitting) {
      this._particlesToEmit += this.emitRate * (elapsed / 1e3);
      if (this._particlesToEmit > 1) {
        this.emitParticles(Math.floor(this._particlesToEmit));
        this._particlesToEmit = this._particlesToEmit - Math.floor(this._particlesToEmit);
      }
    }
    this.renderer.update(elapsed);
  }
  emitParticles(particleCount) {
    if (particleCount <= 0 || this._isCanvasFallback) {
      return;
    }
    this.renderer.emitParticles(particleCount | 0);
  }
  clearParticles() {
    if (this._isCanvasFallback) {
      return;
    }
    this.renderer.clearParticles();
  }
  draw(ctx, elapsed) {
    if (this._isCanvasFallback) {
      return;
    }
    ctx.draw("ex.particle", this.renderer, elapsed);
  }
}
export {
  GpuParticleEmitter
};

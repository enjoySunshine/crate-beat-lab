import { randomInRange, TwoPI } from "../math/util.js";
import { ParticleTransform } from "./particles.js";
import { EmitterType } from "./emitter-type.js";
import { assert } from "../util/assert.js";
import { vec } from "../math/vector.js";
class GpuParticleRenderer {
  constructor(emitter, random, options) {
    this.emitRate = 1;
    this._initialized = false;
    this._vaos = [];
    this._buffers = [];
    this._drawIndex = 0;
    this._numInputFloats = 2 + 2 + 1 + 1 + 1;
    this._particleIndex = 0;
    this._uploadIndex = 0;
    this._wrappedLife = 0;
    this._wrappedParticles = 0;
    this._particleLife = 0;
    this._clearRequested = false;
    this._emitted = [];
    this.emitter = emitter;
    this.particle = options;
    this._particleData = new Float32Array(this.emitter.maxParticles * this._numInputFloats);
    this._random = random;
    this._particleLife = this.particle.life ?? 2e3;
  }
  static {
    this.GPU_MAX_PARTICLES = 1e5;
  }
  get isInitialized() {
    return this._initialized;
  }
  get maxParticles() {
    return this.emitter.maxParticles;
  }
  initialize(gl, context) {
    if (this._initialized) {
      return;
    }
    const numParticles = this.emitter.maxParticles;
    const numInputFloats = this._numInputFloats;
    const particleData = this._particleData;
    const bytesPerFloat = 4;
    const particleDataBuffer1 = gl.createBuffer();
    const vao1 = gl.createVertexArray();
    gl.bindVertexArray(vao1);
    gl.bindBuffer(gl.ARRAY_BUFFER, particleDataBuffer1);
    gl.bufferData(gl.ARRAY_BUFFER, numParticles * numInputFloats * bytesPerFloat, gl.DYNAMIC_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, particleData);
    let offset = 0;
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, numInputFloats * bytesPerFloat, 0);
    offset += bytesPerFloat * 2;
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, numInputFloats * bytesPerFloat, offset);
    offset += bytesPerFloat * 2;
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, numInputFloats * bytesPerFloat, offset);
    offset += bytesPerFloat * 1;
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, numInputFloats * bytesPerFloat, offset);
    offset += bytesPerFloat * 1;
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, numInputFloats * bytesPerFloat, offset);
    offset += bytesPerFloat * 1;
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.enableVertexAttribArray(2);
    gl.enableVertexAttribArray(3);
    gl.enableVertexAttribArray(4);
    this._vaos.push(vao1);
    this._buffers.push(particleDataBuffer1);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    const particleDataBuffer2 = gl.createBuffer();
    const vao2 = gl.createVertexArray();
    gl.bindVertexArray(vao2);
    gl.bindBuffer(gl.ARRAY_BUFFER, particleDataBuffer2);
    gl.bufferData(gl.ARRAY_BUFFER, numParticles * numInputFloats * bytesPerFloat, gl.DYNAMIC_DRAW);
    offset = 0;
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, numInputFloats * bytesPerFloat, 0);
    offset += bytesPerFloat * 2;
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, numInputFloats * bytesPerFloat, offset);
    offset += bytesPerFloat * 2;
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, numInputFloats * bytesPerFloat, offset);
    offset += bytesPerFloat * 1;
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, numInputFloats * bytesPerFloat, offset);
    offset += bytesPerFloat * 1;
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, numInputFloats * bytesPerFloat, offset);
    offset += bytesPerFloat * 1;
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.enableVertexAttribArray(2);
    gl.enableVertexAttribArray(3);
    gl.enableVertexAttribArray(4);
    this._vaos.push(vao2);
    this._buffers.push(particleDataBuffer2);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    this._currentVao = this._vaos[this._drawIndex % 2];
    this._currentBuffer = this._buffers[(this._drawIndex + 1) % 2];
    this._initialized = true;
  }
  clearParticles() {
    this._particleData.fill(0);
    this._clearRequested = true;
  }
  emitParticles(particleCount) {
    const startIndex = this._particleIndex;
    const maxSize = this.maxParticles * this._numInputFloats;
    const endIndex = particleCount * this._numInputFloats + startIndex;
    let countParticle = 0;
    for (let i = startIndex; i < endIndex; i += this._numInputFloats) {
      let angle = this._random.floating(this.particle.minAngle || 0, this.particle.maxAngle || TwoPI);
      angle += this.particle.transform === ParticleTransform.Local ? this.emitter.transform.rotation : this.emitter.transform.globalRotation;
      const speedX = this._random.floating(this.particle.minSpeed || 0, this.particle.maxSpeed || 0);
      const speedY = this._random.floating(this.particle.minSpeed || 0, this.particle.maxSpeed || 0);
      const dx = speedX * Math.cos(angle);
      const dy = speedY * Math.sin(angle);
      let ranX = 0;
      let ranY = 0;
      if (this.emitter.emitterType === EmitterType.Rectangle) {
        ranX = this._random.floating(-0.5, 0.5) * this.emitter.width;
        ranY = this._random.floating(-0.5, 0.5) * this.emitter.height;
      } else {
        const radius = this._random.floating(0, this.emitter.radius);
        ranX = radius * Math.cos(angle);
        ranY = radius * Math.sin(angle);
      }
      const tx = this.emitter.transform.apply(vec(ranX, ranY));
      const data = [
        this.particle.transform === ParticleTransform.Local ? ranX : tx.x,
        this.particle.transform === ParticleTransform.Local ? ranY : tx.y,
        // pos in world space
        dx,
        dy,
        // velocity
        this.particle.randomRotation ? randomInRange(0, TwoPI, this._random) : this.particle.rotation || 0,
        // rotation
        this.particle.angularVelocity || 0,
        // angular velocity
        this._particleLife
        // life
      ];
      countParticle++;
      this._particleData.set(data, i % this._particleData.length);
    }
    if (endIndex >= maxSize) {
      this._wrappedParticles += (endIndex - maxSize) / this._numInputFloats;
      this._wrappedLife = this._particleLife;
    } else if (this._wrappedLife > 0) {
      this._wrappedParticles += particleCount;
    }
    this._particleIndex = endIndex % maxSize;
    this._emitted.push([this._particleLife, startIndex]);
  }
  _uploadEmitted(gl) {
    if (this._particleIndex !== this._uploadIndex) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this._buffers[(this._drawIndex + 1) % 2]);
      if (this._particleIndex >= this._uploadIndex) {
        gl.bufferSubData(
          gl.ARRAY_BUFFER,
          this._uploadIndex * 4,
          // dst byte offset 4 bytes per float
          this._particleData,
          this._uploadIndex,
          this._particleIndex - this._uploadIndex
        );
      } else {
        gl.bufferSubData(
          gl.ARRAY_BUFFER,
          this._uploadIndex * 4,
          this._particleData,
          this._uploadIndex,
          this._particleData.length - this._uploadIndex
        );
        if (this._wrappedParticles) {
          gl.bufferSubData(
            gl.ARRAY_BUFFER,
            0,
            this._particleData,
            0,
            this._wrappedParticles * this._numInputFloats
          );
        }
        this._wrappedLife = this._particleLife;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
    }
    this._uploadIndex = this._particleIndex % (this.maxParticles * this._numInputFloats);
  }
  update(elapsed) {
    this._particleLife = this.particle.life ?? this._particleLife;
    if (this._wrappedLife > 0) {
      this._wrappedLife -= elapsed;
    } else {
      this._wrappedLife = 0;
      this._wrappedParticles = 0;
    }
    if (!this._emitted.length) {
      return;
    }
    for (let i = this._emitted.length - 1; i >= 0; i--) {
      const particle = this._emitted[i];
      particle[0] -= elapsed;
      const life = particle[0];
      if (life <= 0) {
        this._emitted.splice(i, 1);
      }
    }
    this._emitted.sort((a, b) => a[0] - b[0]);
  }
  draw(gl) {
    if (this._initialized) {
      if (this._clearRequested) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this._buffers[(this._drawIndex + 1) % 2]);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this._particleData);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        this._clearRequested = false;
      } else {
        this._uploadEmitted(gl);
      }
      gl.bindVertexArray(this._currentVao);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, this._currentBuffer);
      if (this._wrappedLife && this._emitted[0] && this._emitted[0][1] > 0) {
        const midpoint = this._emitted[0][1] / this._numInputFloats;
        assert(`midpoint greater than 0, actual: ${midpoint}`, () => midpoint > 0);
        assert(`midpoint is less than max, actual: ${midpoint}`, () => midpoint < this.maxParticles);
        gl.bindBufferRange(
          gl.TRANSFORM_FEEDBACK_BUFFER,
          0,
          this._currentBuffer,
          this._emitted[0][1] * 4,
          (this.maxParticles - midpoint) * this._numInputFloats * 4
        );
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS, midpoint, this.maxParticles - midpoint);
        gl.endTransformFeedback();
        gl.bindBufferRange(gl.TRANSFORM_FEEDBACK_BUFFER, 0, this._currentBuffer, 0, this._emitted[0][1] * 4);
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS, 0, midpoint);
        gl.endTransformFeedback();
      } else {
        gl.bindBufferRange(gl.TRANSFORM_FEEDBACK_BUFFER, 0, this._currentBuffer, 0, this._particleData.length * 4);
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS, 0, this.maxParticles);
        gl.endTransformFeedback();
      }
      gl.bindVertexArray(null);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      this._currentVao = this._vaos[this._drawIndex % 2];
      this._currentBuffer = this._buffers[(this._drawIndex + 1) % 2];
      this._drawIndex = (this._drawIndex + 1) % 2;
    }
  }
}
export {
  GpuParticleRenderer
};

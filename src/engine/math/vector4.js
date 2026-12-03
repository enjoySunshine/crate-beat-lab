import { Vector3 } from "./vector3.js";
import { clamp } from "./util.js";
class Vector4 {
  /**
   * @param x X component
   * @param y Y component
   * @param z Z component
   * @param w W component
   */
  constructor(x, y, z, w) {
    this._x = 0;
    this._y = 0;
    this._z = 0;
    this._w = 0;
    this._x = x;
    this._y = y;
    this._z = z;
    this._w = w;
  }
  static {
    /**
     * Get or set the vector equals epsilon, by default 0.001 meaning vectors within that tolerance will be considered equal.
     */
    this.EQUALS_EPSILON = 1e-3;
  }
  /**
   * A (0, 0, 0, 0) vector
   */
  static get Zero() {
    return new Vector4(0, 0, 0, 0);
  }
  /**
   * A (1, 1, 1, 1) vector
   */
  static get One() {
    return new Vector4(1, 1, 1, 1);
  }
  /**
   * Creates a homogeneous point vector (w = 1) from a Vector3
   */
  static fromPoint(v) {
    return new Vector4(v.x, v.y, v.z, 1);
  }
  /**
   * Creates a homogeneous direction vector (w = 0) from a Vector3
   */
  static fromDirection(v) {
    return new Vector4(v.x, v.y, v.z, 0);
  }
  /**
   * Checks if vector is not null, undefined, or if any of its components are NaN or Infinity.
   */
  static isValid(vec) {
    if (vec === null || vec === void 0) {
      return false;
    }
    if (isNaN(vec.x) || isNaN(vec.y) || isNaN(vec.z) || isNaN(vec.w)) {
      return false;
    }
    if (vec.x === Infinity || vec.y === Infinity || vec.z === Infinity || vec.w === Infinity || vec.x === -Infinity || vec.y === -Infinity || vec.z === -Infinity || vec.w === -Infinity) {
      return false;
    }
    return true;
  }
  /**
   * Calculates distance between two Vectors
   */
  static distance(vec1, vec2) {
    return Math.sqrt(
      Math.pow(vec1.x - vec2.x, 2) + Math.pow(vec1.y - vec2.y, 2) + Math.pow(vec1.z - vec2.z, 2) + Math.pow(vec1.w - vec2.w, 2)
    );
  }
  static min(vec1, vec2) {
    return new Vector4(Math.min(vec1.x, vec2.x), Math.min(vec1.y, vec2.y), Math.min(vec1.z, vec2.z), Math.min(vec1.w, vec2.w));
  }
  static max(vec1, vec2) {
    return new Vector4(Math.max(vec1.x, vec2.x), Math.max(vec1.y, vec2.y), Math.max(vec1.z, vec2.z), Math.max(vec1.w, vec2.w));
  }
  /**
   * Creates a Vector4 from an array [x, y, z, w]
   */
  static fromArray(array, offset = 0) {
    return new Vector4(array[offset], array[offset + 1], array[offset + 2], array[offset + 3]);
  }
  get x() {
    return this._x;
  }
  set x(val) {
    this._x = val;
  }
  get y() {
    return this._y;
  }
  set y(val) {
    this._y = val;
  }
  get z() {
    return this._z;
  }
  set z(val) {
    this._z = val;
  }
  get w() {
    return this._w;
  }
  set w(val) {
    this._w = val;
  }
  /**
   * Sets all 4 components at once, THIS MUTATES the current vector.
   */
  setTo(x, y, z, w) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
  }
  /**
   * Compares this vector against another and tests for equality
   */
  equals(vector, tolerance = Vector4.EQUALS_EPSILON) {
    return Math.abs(this.x - vector.x) <= tolerance && Math.abs(this.y - vector.y) <= tolerance && Math.abs(this.z - vector.z) <= tolerance && Math.abs(this.w - vector.w) <= tolerance;
  }
  /**
   * Distance to another vector or magnitude if omitted
   */
  distance(v) {
    if (!v) {
      return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w);
    }
    const deltaX = this.x - v.x;
    const deltaY = this.y - v.y;
    const deltaZ = this.z - v.z;
    const deltaW = this.w - v.w;
    return Math.sqrt(deltaX * deltaX + deltaY * deltaY + deltaZ * deltaZ + deltaW * deltaW);
  }
  squareDistance(v) {
    if (!v) {
      v = Vector4.Zero;
    }
    const deltaX = this.x - v.x;
    const deltaY = this.y - v.y;
    const deltaZ = this.z - v.z;
    const deltaW = this.w - v.w;
    return deltaX * deltaX + deltaY * deltaY + deltaZ * deltaZ + deltaW * deltaW;
  }
  /**
   * Clamps the current vector's magnitude mutating it
   */
  clampMagnitude(magnitude) {
    const size = this.magnitude;
    const newSize = clamp(size, 0, magnitude);
    this.magnitude = newSize;
    return this;
  }
  /**
   * Magnitude (length) of the Vector
   */
  get magnitude() {
    return this.distance();
  }
  set magnitude(newMagnitude) {
    this.normalize().scale(newMagnitude, this);
  }
  /**
   * Normalizes a non-zero vector. Zero vectors return a new zero vector.
   */
  normalize() {
    const distance = this.distance();
    if (distance === 0) {
      return Vector4.Zero;
    }
    return new Vector4(this.x / distance, this.y / distance, this.z / distance, this.w / distance);
  }
  /**
   * Returns midpoint between this and target point
   */
  average(vec) {
    return this.add(vec).scale(0.5);
  }
  scale(sizeOrScale, dest) {
    const result = dest || new Vector4(0, 0, 0, 0);
    if (sizeOrScale instanceof Vector4) {
      result.x = this.x * sizeOrScale.x;
      result.y = this.y * sizeOrScale.y;
      result.z = this.z * sizeOrScale.z;
      result.w = this.w * sizeOrScale.w;
    } else {
      result.x = this.x * sizeOrScale;
      result.y = this.y * sizeOrScale;
      result.z = this.z * sizeOrScale;
      result.w = this.w * sizeOrScale;
    }
    return result;
  }
  /**
   * Adds one vector to another
   */
  add(v, dest) {
    const result = dest || new Vector4(0, 0, 0, 0);
    result.x = this.x + v.x;
    result.y = this.y + v.y;
    result.z = this.z + v.z;
    result.w = this.w + v.w;
    return result;
  }
  /**
   * Subtracts a vector from another
   */
  sub(v, dest) {
    const result = dest || new Vector4(0, 0, 0, 0);
    result.x = this.x - v.x;
    result.y = this.y - v.y;
    result.z = this.z - v.z;
    result.w = this.w - v.w;
    return result;
  }
  /**
   * Adds one vector to this one modifying the original
   */
  addEqual(v) {
    this.setTo(this.x + v.x, this.y + v.y, this.z + v.z, this.w + v.w);
    return this;
  }
  /**
   * Subtracts a vector from this one modifying the original
   */
  subEqual(v) {
    this.setTo(this.x - v.x, this.y - v.y, this.z - v.z, this.w - v.w);
    return this;
  }
  /**
   * Scales this vector by a factor and modifies the original
   */
  scaleEqual(size) {
    this.setTo(this.x * size, this.y * size, this.z * size, this.w * size);
    return this;
  }
  /**
   * Performs a dot product with another vector
   */
  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z + this.w * v.w;
  }
  /**
   * Negates current vector
   */
  negate() {
    return this.scale(-1);
  }
  /**
   * Transforms this vector using a 4x4 Matrix
   */
  transform(matrix, dest) {
    const result = dest ?? new Vector4(0, 0, 0, 0);
    const d = matrix.data;
    const x = this.x, y = this.y, z = this.z, w = this.w;
    result.x = d[0] * x + d[4] * y + d[8] * z + d[12] * w;
    result.y = d[1] * x + d[5] * y + d[9] * z + d[13] * w;
    result.z = d[2] * x + d[6] * y + d[10] * z + d[14] * w;
    result.w = d[3] * x + d[7] * y + d[11] * z + d[15] * w;
    return result;
  }
  /**
   * Projects back down to 3D via perspective divide (x/w, y/w, z/w)
   */
  toVector3() {
    if (this.w === 0 || this.w === 1) {
      return new Vector3(this.x, this.y, this.z);
    }
    return new Vector3(this.x / this.w, this.y / this.w, this.z / this.w);
  }
  /**
   * Creates new vector that has the same values as the previous.
   */
  clone(dest) {
    const v = dest ?? new Vector4(0, 0, 0, 0);
    v.x = this.x;
    v.y = this.y;
    v.z = this.z;
    v.w = this.w;
    return v;
  }
  /**
   * Returns a string representation of the vector.
   */
  toString(fixed) {
    if (fixed !== void 0) {
      return `(${this.x.toFixed(fixed)}, ${this.y.toFixed(fixed)}, ${this.z.toFixed(fixed)}, ${this.w.toFixed(fixed)})`;
    }
    return `(${this.x}, ${this.y}, ${this.z}, ${this.w})`;
  }
  /**
   * Linearly interpolates between current vector and target vector.
   */
  lerp(target, t) {
    t = clamp(t, 0, 1);
    return new Vector4(
      this.x + (target.x - this.x) * t,
      this.y + (target.y - this.y) * t,
      this.z + (target.z - this.z) * t,
      this.w + (target.w - this.w) * t
    );
  }
  toArray(dest = [], offset = 0) {
    dest[offset] = this.x;
    dest[offset + 1] = this.y;
    dest[offset + 2] = this.z;
    dest[offset + 3] = this.w;
    return dest;
  }
  /**
   * Converts to a Float32Array suitable for WebGL uniforms
   */
  toFloat32Array() {
    return new Float32Array([this.x, this.y, this.z, this.w]);
  }
}
function vec4(x, y, z, w) {
  return new Vector4(x, y, z, w);
}
export {
  Vector4,
  vec4
};

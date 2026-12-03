import { clamp } from "./util.js";
class Vector3 {
  /**
   * @param x X component of the Vector
   * @param y Y component of the Vector
   * @param z Z component of the Vector
   */
  constructor(x, y, z) {
    this._x = 0;
    this._y = 0;
    this._z = 0;
    this._x = x;
    this._y = y;
    this._z = z;
  }
  static {
    /**
     * Get or set the vector equals epsilon, by default 0.001 meaning vectors within that tolerance on x, y, or z will be considered equal.
     */
    this.EQUALS_EPSILON = 1e-3;
  }
  /**
   * A (0, 0, 0) vector
   */
  static get Zero() {
    return new Vector3(0, 0, 0);
  }
  /**
   * A (1, 1, 1) vector
   */
  static get One() {
    return new Vector3(1, 1, 1);
  }
  /**
   * A unit vector pointing right (1, 0, 0)
   */
  static get Right() {
    return new Vector3(1, 0, 0);
  }
  /**
   * A unit vector pointing left (-1, 0, 0)
   */
  static get Left() {
    return new Vector3(-1, 0, 0);
  }
  /**
   * A unit vector pointing up (0, -1, 0)
   */
  static get Up() {
    return new Vector3(0, -1, 0);
  }
  /**
   * A unit vector pointing down (0, 1, 0)
   */
  static get Down() {
    return new Vector3(0, 1, 0);
  }
  /**
   * A unit vector pointing forward/out (0, 0, 1)
   */
  static get Forward() {
    return new Vector3(0, 0, 1);
  }
  /**
   * A unit vector pointing backward/in (0, 0, -1)
   */
  static get Back() {
    return new Vector3(0, 0, -1);
  }
  /**
   * Checks if vector is not null, undefined, or if any of its components are NaN or Infinity.
   */
  static isValid(vec) {
    if (vec === null || vec === void 0) {
      return false;
    }
    if (isNaN(vec.x) || isNaN(vec.y) || isNaN(vec.z)) {
      return false;
    }
    if (vec.x === Infinity || vec.y === Infinity || vec.z === Infinity || vec.x === -Infinity || vec.y === -Infinity || vec.z === -Infinity) {
      return false;
    }
    return true;
  }
  /**
   * Calculates distance between two Vectors
   */
  static distance(vec1, vec2) {
    return Math.sqrt(Math.pow(vec1.x - vec2.x, 2) + Math.pow(vec1.y - vec2.y, 2) + Math.pow(vec1.z - vec2.z, 2));
  }
  static min(vec1, vec2) {
    return new Vector3(Math.min(vec1.x, vec2.x), Math.min(vec1.y, vec2.y), Math.min(vec1.z, vec2.z));
  }
  static max(vec1, vec2) {
    return new Vector3(Math.max(vec1.x, vec2.x), Math.max(vec1.y, vec2.y), Math.max(vec1.z, vec2.z));
  }
  /**
   * Creates a Vector3 from an array [x, y, z]
   */
  static fromArray(array, offset = 0) {
    return new Vector3(array[offset], array[offset + 1], array[offset + 2]);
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
  /**
   * Sets the x, y, and z components at once, THIS MUTATES the current vector.
   */
  setTo(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
  /**
   * Compares this vector against another and tests for equality
   */
  equals(vector, tolerance = Vector3.EQUALS_EPSILON) {
    return Math.abs(this.x - vector.x) <= tolerance && Math.abs(this.y - vector.y) <= tolerance && Math.abs(this.z - vector.z) <= tolerance;
  }
  /**
   * The distance to another vector. If no other Vector is specified, this will return magnitude.
   */
  distance(v) {
    if (!v) {
      return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z);
    }
    const deltaX = this.x - v.x;
    const deltaY = this.y - v.y;
    const deltaZ = this.z - v.z;
    return Math.sqrt(deltaX * deltaX + deltaY * deltaY + deltaZ * deltaZ);
  }
  squareDistance(v) {
    if (!v) {
      v = Vector3.Zero;
    }
    const deltaX = this.x - v.x;
    const deltaY = this.y - v.y;
    const deltaZ = this.z - v.z;
    return deltaX * deltaX + deltaY * deltaY + deltaZ * deltaZ;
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
   * The magnitude (length) of the Vector
   */
  get magnitude() {
    return this.distance();
  }
  set magnitude(newMagnitude) {
    this.normalize().scale(newMagnitude, this);
  }
  /**
   * Normalizes a non-zero vector to have a magnitude of 1. Zero vectors return a new zero vector.
   */
  normalize() {
    const distance = this.distance();
    if (distance === 0) {
      return Vector3.Zero;
    }
    return new Vector3(this.x / distance, this.y / distance, this.z / distance);
  }
  /**
   * Returns the average (midpoint) between the current point and the specified point
   */
  average(vec) {
    return this.add(vec).scale(0.5);
  }
  scale(sizeOrScale, dest) {
    const result = dest || new Vector3(0, 0, 0);
    if (sizeOrScale instanceof Vector3) {
      result.x = this.x * sizeOrScale.x;
      result.y = this.y * sizeOrScale.y;
      result.z = this.z * sizeOrScale.z;
    } else {
      result.x = this.x * sizeOrScale;
      result.y = this.y * sizeOrScale;
      result.z = this.z * sizeOrScale;
    }
    return result;
  }
  /**
   * Adds one vector to another
   */
  add(v, dest) {
    const result = dest || new Vector3(0, 0, 0);
    result.x = this.x + v.x;
    result.y = this.y + v.y;
    result.z = this.z + v.z;
    return result;
  }
  /**
   * Subtracts a vector from another
   */
  sub(v, dest) {
    const result = dest || new Vector3(0, 0, 0);
    result.x = this.x - v.x;
    result.y = this.y - v.y;
    result.z = this.z - v.z;
    return result;
  }
  /**
   * Adds one vector to this one modifying the original
   */
  addEqual(v) {
    this.setTo(this.x + v.x, this.y + v.y, this.z + v.z);
    return this;
  }
  /**
   * Subtracts a vector from this one modifying the original
   */
  subEqual(v) {
    this.setTo(this.x - v.x, this.y - v.y, this.z - v.z);
    return this;
  }
  /**
   * Scales this vector by a factor and modifies the original
   */
  scaleEqual(size) {
    this.setTo(this.x * size, this.y * size, this.z * size);
    return this;
  }
  /**
   * Performs a dot product with another vector
   */
  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }
  /**
   * Performs a 3D cross product with another vector
   */
  cross(v, dest) {
    const result = dest || new Vector3(0, 0, 0);
    const x = this.y * v.z - this.z * v.y;
    const y = this.z * v.x - this.x * v.z;
    const z = this.x * v.y - this.y * v.x;
    result.x = x;
    result.y = y;
    result.z = z;
    return result;
  }
  /**
   * Negate the current vector
   */
  negate() {
    return this.scale(-1);
  }
  /**
   * Creates new vector that has the same values as the previous.
   */
  clone(dest) {
    const v = dest ?? new Vector3(0, 0, 0);
    v.x = this.x;
    v.y = this.y;
    v.z = this.z;
    return v;
  }
  /**
   * Returns a string representation of the vector.
   */
  toString(fixed) {
    if (fixed !== void 0) {
      return `(${this.x.toFixed(fixed)}, ${this.y.toFixed(fixed)}, ${this.z.toFixed(fixed)})`;
    }
    return `(${this.x}, ${this.y}, ${this.z})`;
  }
  /**
   * Linearly interpolates between current vector and target vector.
   */
  lerp(target, t) {
    t = clamp(t, 0, 1);
    return new Vector3(this.x + (target.x - this.x) * t, this.y + (target.y - this.y) * t, this.z + (target.z - this.z) * t);
  }
  toArray(dest = [], offset = 0) {
    dest[offset] = this.x;
    dest[offset + 1] = this.y;
    dest[offset + 2] = this.z;
    return dest;
  }
  /**
   * Converts to a Float32Array suitable for WebGL uniforms
   */
  toFloat32Array() {
    return new Float32Array([this.x, this.y, this.z]);
  }
}
function vec3(x, y, z) {
  return new Vector3(x, y, z);
}
export {
  Vector3,
  vec3
};

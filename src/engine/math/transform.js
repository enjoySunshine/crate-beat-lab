import { AffineMatrix } from "./affine-matrix.js";
import { canonicalizeAngle, sign } from "./util.js";
import { vec } from "./vector.js";
import { VectorView } from "./vector-view.js";
import { WatchVector } from "./watch-vector.js";
class Transform {
  constructor() {
    this._parent = null;
    this._children = [];
    this._pos = new WatchVector(vec(0, 0), () => {
      this.flagDirty();
    });
    this._globalPos = new VectorView({
      getX: () => this.matrix.data[4],
      getY: () => this.matrix.data[5],
      setX: (x) => {
        if (this.parent) {
          const { x: newX } = this.parent.inverse.multiply(vec(x, this.pos.y));
          this.pos.x = newX;
        } else {
          this.pos.x = x;
        }
        if (x !== this.matrix.data[4]) {
          this.flagDirty();
        }
      },
      setY: (y) => {
        if (this.parent) {
          const { y: newY } = this.parent.inverse.multiply(vec(this.pos.x, y));
          this.pos.y = newY;
        } else {
          this.pos.y = y;
        }
        if (y !== this.matrix.data[5]) {
          this.flagDirty();
        }
      }
    });
    this._rotation = 0;
    this._scale = new WatchVector(vec(1, 1), () => {
      this.flagDirty();
    });
    this._globalScale = new VectorView({
      getX: () => this.parent ? this.matrix.getScaleX() : this.scale.x,
      getY: () => this.parent ? this.matrix.getScaleY() : this.scale.y,
      setX: (x) => {
        if (this.parent) {
          const globalScaleX = this.parent.globalScale.x;
          this.scale.x = x / globalScaleX;
        } else {
          this.scale.x = x;
        }
      },
      setY: (y) => {
        if (this.parent) {
          const globalScaleY = this.parent.globalScale.y;
          this.scale.y = y / globalScaleY;
        } else {
          this.scale.y = y;
        }
      }
    });
    this._z = 0;
    this._isDirty = false;
    this._isInverseDirty = false;
    this._matrix = AffineMatrix.identity();
    this._inverse = AffineMatrix.identity();
    this._scratch = AffineMatrix.identity();
    // sin/cos of the last rotation the matrix was built with, position only changes (the common case in the
    // collision position solver) rebuild the matrix without touching trig
    this._trigRotation = NaN;
    this._cos = 1;
    this._sin = 0;
    this._version = 0;
  }
  get parent() {
    return this._parent;
  }
  set parent(transform) {
    if (this._parent) {
      const index = this._parent._children.indexOf(this);
      if (index > -1) {
        this._parent._children.splice(index, 1);
      }
    }
    this._parent = transform;
    if (this._parent) {
      this._parent._children.push(this);
    }
    this.flagDirty();
  }
  get children() {
    return this._children;
  }
  set pos(v) {
    this._pos.x = v.x;
    this._pos.y = v.y;
  }
  get pos() {
    return this._pos;
  }
  set globalPos(v) {
    let localPos = v.clone();
    if (this.parent) {
      localPos = this.parent.inverse.multiply(v);
    }
    if (!localPos.equals(this._pos)) {
      this._pos = localPos;
      this.flagDirty();
    }
  }
  get globalPos() {
    return this._globalPos;
  }
  set rotation(rotation) {
    const canonRotation = canonicalizeAngle(rotation);
    if (canonRotation !== this._rotation) {
      this.flagDirty();
    }
    this._rotation = canonRotation;
  }
  get rotation() {
    return this._rotation;
  }
  set globalRotation(rotation) {
    let inverseRotation = 0;
    if (this.parent) {
      inverseRotation = this.parent.globalRotation;
    }
    const canonRotation = canonicalizeAngle(rotation + inverseRotation);
    if (canonRotation !== this._rotation) {
      this.flagDirty();
    }
    this._rotation = canonRotation;
  }
  get globalRotation() {
    if (this.parent) {
      return this.matrix.getRotation();
    }
    return this.rotation;
  }
  set scale(v) {
    this._scale.x = v.x;
    this._scale.y = v.y;
  }
  get scale() {
    return this._scale;
  }
  set globalScale(v) {
    let inverseScale = vec(1, 1);
    if (this.parent) {
      inverseScale = this.parent.globalScale;
    }
    this.scale = v.scale(vec(1 / inverseScale.x, 1 / inverseScale.y));
  }
  get globalScale() {
    return this._globalScale;
  }
  set z(z) {
    this._z = z;
    this.flagDirty();
  }
  get z() {
    return this._z;
  }
  set globalZ(z) {
    if (this.parent) {
      this.z = z - this.parent.globalZ;
    } else {
      this.z = z;
    }
  }
  get globalZ() {
    if (this.parent) {
      return this.z + this.parent.globalZ;
    }
    return this.z;
  }
  /**
   * Calculates and returns the matrix representation of this transform
   *
   * Avoid mutating the matrix to update the transform, it is not the source of truth.
   * Update the transform pos, rotation, scale.
   */
  get matrix() {
    if (this._isDirty) {
      if (this.parent === null) {
        this._calculateMatrix().clone(this._matrix);
      } else {
        this.parent.matrix.multiply(this._calculateMatrix()).clone(this._matrix);
      }
      this._isDirty = false;
    }
    return this._matrix;
  }
  /**
   * Calculates and returns the inverse matrix representation of this transform
   */
  get inverse() {
    if (this._isInverseDirty) {
      this.matrix.inverse(this._inverse);
      this._isInverseDirty = false;
    }
    return this._inverse;
  }
  _calculateMatrix() {
    if (this._rotation !== this._trigRotation) {
      this._trigRotation = this._rotation;
      this._cos = Math.cos(this._rotation);
      this._sin = Math.sin(this._rotation);
    }
    this._scratch.data[0] = this._cos;
    this._scratch.data[1] = this._sin;
    this._scratch.data[2] = -this._sin;
    this._scratch.data[3] = this._cos;
    this._scratch.data[4] = this._pos.x;
    this._scratch.data[5] = this._pos.y;
    this._scratch.scale(this._scale.x, this._scale.y);
    return this._scratch;
  }
  /**
   * Increments every time this transform (or one of its parents) changes, cheap change detection for caches built
   * from this transform
   */
  get version() {
    return this._version;
  }
  flagDirty() {
    this._version++;
    this._isDirty = true;
    this._isInverseDirty = true;
    for (let i = 0; i < this._children.length; i++) {
      this._children[i].flagDirty();
    }
  }
  apply(point) {
    return this.matrix.multiply(point);
  }
  applyInverse(point) {
    return this.inverse.multiply(point);
  }
  setTransform(pos, rotation, scale) {
    this._pos.x = pos.x;
    this._pos.y = pos.y;
    this._rotation = canonicalizeAngle(rotation);
    this._scale.x = scale.x;
    this._scale.y = scale.y;
    this.flagDirty();
  }
  /**
   * Returns true if the transform has a negative x scale or y scale, but not both
   */
  get isMirrored() {
    const signBitX = sign(this.scale.x) >>> 31;
    const signBitY = sign(this.scale.y) >>> 31;
    const mirrored = signBitX ^ signBitY;
    return !!mirrored;
  }
  /**
   * Clones the current transform
   * **Warning does not clone the parent**
   * @param dest
   */
  clone(dest) {
    const target = dest ?? new Transform();
    this._pos.clone(target._pos);
    target._z = this._z;
    target._rotation = this._rotation;
    this._scale.clone(target._scale);
    target.flagDirty();
    return target;
  }
  /**
   * Clones but keeps the same parent reference
   */
  cloneWithParent(dest) {
    const target = dest ?? new Transform();
    this._pos.clone(target._pos);
    target._z = this._z;
    target._rotation = this._rotation;
    this._scale.clone(target._scale);
    target.parent = this.parent;
    target.flagDirty();
    return target;
  }
  toString() {
    return this.matrix.toString();
  }
}
export {
  Transform
};

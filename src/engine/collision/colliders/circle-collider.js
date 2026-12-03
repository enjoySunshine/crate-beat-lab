import { BoundingBox } from "../bounding-box.js";
import { CollisionJumpTable } from "./collision-jump-table.js";
import { PolygonCollider } from "./polygon-collider.js";
import { EdgeCollider } from "./edge-collider.js";
import { Projection } from "../../math/projection.js";
import { Vector } from "../../math/vector.js";
import { Color } from "../../color.js";
import { Collider } from "./collider.js";
import { ClosestLineJumpTable } from "./closest-line-jump-table.js";
import { AffineMatrix } from "../../math/affine-matrix.js";
import { BodyComponent } from "../index.js";
import { approximatelyEqual } from "../../math/util.js";
class CircleCollider extends Collider {
  constructor(options) {
    super();
    /**
     * Position of the circle relative to the collider, by default (0, 0).
     */
    this.offset = Vector.Zero;
    this._globalMatrix = AffineMatrix.identity();
    this._syncedVersion = -1;
    this._syncedOffsetX = null;
    this._syncedOffsetY = null;
    this._radius = null;
    this._localBoundsDirty = true;
    this.offset = options.offset || Vector.Zero;
    this.radius = options.radius || 0;
    this._globalMatrix.translate(this.offset.x, this.offset.y);
  }
  /**
   * Rebuilds the world matrix from the owner transform if it (or the offset) changed since the last sync
   */
  _ensureWorld() {
    const tx = this._transform;
    if (!tx) {
      return;
    }
    const version = tx.version;
    if (version === this._syncedVersion && this.offset.x === this._syncedOffsetX && this.offset.y === this._syncedOffsetY) {
      return;
    }
    this._syncedVersion = version;
    this._syncedOffsetX = this.offset.x;
    this._syncedOffsetY = this.offset.y;
    tx.matrix.clone(this._globalMatrix);
    this._globalMatrix.translate(this.offset.x, this.offset.y);
    this._radius = null;
    this._worldVersion++;
  }
  get worldVersion() {
    this._ensureWorld();
    return this._worldVersion;
  }
  get worldPos() {
    this._ensureWorld();
    return this._globalMatrix.getPosition();
  }
  /**
   * Get the radius of the circle
   */
  get radius() {
    this._ensureWorld();
    if (this._radius !== null) {
      return this._radius;
    }
    const tx = this._transform;
    const scale = tx?.globalScale ?? Vector.One;
    return this._radius = this._naturalRadius * Math.min(Math.abs(scale.x), Math.abs(scale.y));
  }
  /**
   * Set the radius of the circle
   */
  set radius(val) {
    const tx = this._transform;
    const scale = tx?.globalScale ?? Vector.One;
    this._naturalRadius = val / Math.min(Math.abs(scale.x), Math.abs(scale.y));
    this._localBoundsDirty = true;
    this._radius = val;
  }
  /**
   * Returns a clone of this shape, not associated with any collider
   */
  clone() {
    return new CircleCollider({
      offset: this.offset.clone(),
      radius: this.radius
    });
  }
  /**
   * Get the center of the collider in world coordinates
   */
  get center() {
    this._ensureWorld();
    return this._globalMatrix.getPosition();
  }
  /**
   * Tests if a point is contained in this collider
   */
  contains(point) {
    const pos = this._transform?.pos ?? this.offset;
    const distance = pos.distance(point);
    if (distance <= this.radius) {
      return true;
    }
    return false;
  }
  /**
   * Casts a ray at the Circle collider and returns the nearest point of collision
   * @param ray
   */
  rayCast(ray, max = Infinity) {
    const c = this.center;
    const dir = ray.dir;
    const orig = ray.pos;
    const u = c.sub(orig);
    const u1 = dir.scale(u.dot(dir));
    const u2 = u.sub(u1);
    const d = u2.magnitude;
    if (d > this.radius) {
      return null;
    } else {
      let toi = 0;
      if (approximatelyEqual(d, this.radius, 1e-4)) {
        toi = -dir.dot(orig.sub(c));
        if (toi > 0 && toi < max) {
          const point = ray.getPoint(toi);
          return {
            point,
            normal: point.sub(c).normalize(),
            collider: this,
            body: this.owner?.get(BodyComponent),
            distance: toi
          };
        }
        return null;
      } else {
        const discriminant = Math.sqrt(Math.pow(dir.dot(orig.sub(c)), 2) - Math.pow(orig.sub(c).distance(), 2) + Math.pow(this.radius, 2));
        const toi1 = -dir.dot(orig.sub(c)) + discriminant;
        const toi2 = -dir.dot(orig.sub(c)) - discriminant;
        const positiveToi = [];
        if (toi1 >= 0) {
          positiveToi.push(toi1);
        }
        if (toi2 >= 0) {
          positiveToi.push(toi2);
        }
        const minToi = Math.min(...positiveToi);
        if (minToi <= max) {
          const point = ray.getPoint(minToi);
          return {
            point,
            normal: point.sub(c).normalize(),
            collider: this,
            body: this.owner?.get(BodyComponent),
            distance: minToi
          };
        }
        return null;
      }
    }
  }
  getClosestLineBetween(shape) {
    if (shape instanceof CircleCollider) {
      return ClosestLineJumpTable.CircleCircleClosestLine(this, shape);
    } else if (shape instanceof PolygonCollider) {
      return ClosestLineJumpTable.PolygonCircleClosestLine(shape, this).flip();
    } else if (shape instanceof EdgeCollider) {
      return ClosestLineJumpTable.CircleEdgeClosestLine(this, shape).flip();
    } else {
      throw new Error(`Polygon could not collide with unknown CollisionShape ${typeof shape}`);
    }
  }
  /**
   * @inheritdoc
   */
  collide(collider) {
    if (collider instanceof CircleCollider) {
      return CollisionJumpTable.CollideCircleCircle(this, collider);
    } else if (collider instanceof PolygonCollider) {
      return CollisionJumpTable.CollideCirclePolygon(this, collider);
    } else if (collider instanceof EdgeCollider) {
      return CollisionJumpTable.CollideCircleEdge(this, collider);
    } else {
      throw new Error(`Circle could not collide with unknown CollisionShape ${typeof collider}`);
    }
  }
  /**
   * Find the point on the collider furthest in the direction specified
   */
  getFurthestPoint(direction) {
    return this.center.add(direction.normalize().scale(this.radius));
  }
  /**
   * Find the local point on the shape in the direction specified
   * @param direction
   */
  getFurthestLocalPoint(direction) {
    const dir = direction.normalize();
    return dir.scale(this.radius);
  }
  /**
   * Get the axis aligned bounding box for the circle collider in world coordinates
   */
  get bounds() {
    this._ensureWorld();
    return this.localBounds.transform(this._globalMatrix);
  }
  /**
   * Get the axis aligned bounding box for the circle collider in local coordinates
   */
  get localBounds() {
    if (this._localBoundsDirty) {
      this._localBounds = new BoundingBox(-this._naturalRadius, -this._naturalRadius, +this._naturalRadius, +this._naturalRadius);
      this._localBoundsDirty = false;
    }
    return this._localBounds;
  }
  /**
   * Get axis not implemented on circles, since there are infinite axis in a circle
   */
  get axes() {
    return [];
  }
  /**
   * Returns the moment of inertia of a circle given it's mass
   * https://en.wikipedia.org/wiki/List_of_moments_of_inertia
   */
  getInertia(mass) {
    return mass * this.radius * this.radius / 2;
  }
  /* istanbul ignore next */
  update(transform) {
    if (transform !== this._transform) {
      this._transform = transform;
      this._syncedVersion = -1;
    }
    this._ensureWorld();
  }
  /**
   * Project the circle along a specified axis
   */
  project(axis) {
    const scalars = [];
    const point = this.center;
    const dotProduct = point.dot(axis);
    scalars.push(dotProduct);
    scalars.push(dotProduct + this.radius);
    scalars.push(dotProduct - this.radius);
    return new Projection(Math.min.apply(Math, scalars), Math.max.apply(Math, scalars));
  }
  debug(ex, color, options) {
    const { lineWidth } = { ...{ lineWidth: 1 }, ...options };
    const tx = this._transform;
    const scale = tx?.globalScale ?? Vector.One;
    const rotation = tx?.globalRotation ?? 0;
    const pos = tx?.globalPos ?? Vector.Zero;
    ex.save();
    ex.translate(pos.x, pos.y);
    ex.rotate(rotation);
    ex.scale(scale.x, scale.y);
    ex.debug.drawCircle(this.offset ?? Vector.Zero, this._naturalRadius, Color.Transparent, color, lineWidth);
    ex.restore();
  }
}
export {
  CircleCollider
};

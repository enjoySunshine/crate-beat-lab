import { BoundingBox } from "../bounding-box.js";
import { CollisionJumpTable } from "./collision-jump-table.js";
import { CircleCollider } from "./circle-collider.js";
import { PolygonCollider } from "./polygon-collider.js";
import { Projection } from "../../math/projection.js";
import { LineSegment } from "../../math/line-segment.js";
import { Vector } from "../../math/vector.js";
import { Collider } from "./collider.js";
import { ClosestLineJumpTable } from "./closest-line-jump-table.js";
import { Transform } from "../../math/transform.js";
import { AffineMatrix } from "../../math/affine-matrix.js";
import { BodyComponent } from "../index.js";
class EdgeCollider extends Collider {
  constructor(options) {
    super();
    this._transform = new Transform();
    this._globalMatrix = AffineMatrix.identity();
    this._syncedVersion = -1;
    this._syncedOffsetX = null;
    this._syncedOffsetY = null;
    // Two point / two normal convex shape view of the edge used by the separating axis test
    this._satPoints = [];
    this._satNormals = [];
    this._satCacheKey = "";
    this.begin = options.begin || Vector.Zero;
    this.end = options.end || Vector.Zero;
    this.offset = options.offset ?? Vector.Zero;
  }
  /**
   * Rebuilds the world matrix from the owner transform if it (or the offset) changed since the last sync
   */
  _ensureWorld() {
    const tx = this._transform;
    const version = tx.version;
    if (version === this._syncedVersion && this.offset.x === this._syncedOffsetX && this.offset.y === this._syncedOffsetY) {
      return;
    }
    this._syncedVersion = version;
    this._syncedOffsetX = this.offset.x;
    this._syncedOffsetY = this.offset.y;
    tx.matrix.clone(this._globalMatrix);
    this._globalMatrix.translate(this.offset.x, this.offset.y);
    this._worldVersion++;
  }
  get worldVersion() {
    this._ensureWorld();
    return this._worldVersion;
  }
  /**
   * The transform from local edge space to world space, offset is baked into {@apilink EdgeCollider.points}
   */
  get transform() {
    return this._transform;
  }
  _updateSatShape() {
    const key = `${this.begin.x},${this.begin.y},${this.end.x},${this.end.y},${this.offset.x},${this.offset.y}`;
    if (key === this._satCacheKey) {
      return;
    }
    this._satCacheKey = key;
    const begin = this.begin.add(this.offset);
    const end = this.end.add(this.offset);
    this._satPoints = [begin, end];
    const normal = end.sub(begin).normal();
    this._satNormals = [normal, normal.negate()];
  }
  /**
   * The edge as two points in local space (offset applied), ordered begin -> end
   */
  get points() {
    this._updateSatShape();
    return this._satPoints;
  }
  /**
   * Outward normals for the two sides (begin -> end and end -> begin) of the edge in local space
   */
  get normals() {
    this._updateSatShape();
    return this._satNormals;
  }
  /**
   * Returns a clone of this Edge, not associated with any collider
   */
  clone() {
    return new EdgeCollider({
      begin: this.begin.clone(),
      end: this.end.clone(),
      offset: this.offset.clone()
    });
  }
  get worldPos() {
    const tx = this._transform;
    return tx?.globalPos.add(this.offset) ?? this.offset;
  }
  /**
   * Get the center of the collision area in world coordinates
   */
  get center() {
    const begin = this._getTransformedBegin();
    const end = this._getTransformedEnd();
    const pos = begin.average(end);
    return pos;
  }
  _getTransformedBegin() {
    this._ensureWorld();
    return this._globalMatrix.multiply(this.begin);
  }
  _getTransformedEnd() {
    this._ensureWorld();
    return this._globalMatrix.multiply(this.end);
  }
  /**
   * Returns the slope of the line in the form of a vector
   */
  getSlope() {
    const begin = this._getTransformedBegin();
    const end = this._getTransformedEnd();
    const distance = begin.distance(end);
    return end.sub(begin).scale(1 / distance);
  }
  /**
   * Returns the length of the line segment in pixels
   */
  getLength() {
    const begin = this._getTransformedBegin();
    const end = this._getTransformedEnd();
    const distance = begin.distance(end);
    return distance;
  }
  /**
   * Tests if a point is contained in this collision area
   */
  contains() {
    return false;
  }
  /**
   * @inheritdoc
   */
  rayCast(ray, max = Infinity) {
    const numerator = this._getTransformedBegin().sub(ray.pos);
    if (ray.dir.cross(this.getSlope()) === 0 && numerator.cross(ray.dir) !== 0) {
      return null;
    }
    const divisor = ray.dir.cross(this.getSlope());
    if (divisor === 0) {
      return null;
    }
    const t = numerator.cross(this.getSlope()) / divisor;
    if (t >= 0 && t <= max) {
      const u = numerator.cross(ray.dir) / divisor / this.getLength();
      if (u >= 0 && u <= 1) {
        return {
          distance: t,
          normal: this.asLine().normal(),
          collider: this,
          body: this.owner?.get(BodyComponent),
          point: ray.getPoint(t)
        };
      }
    }
    return null;
  }
  /**
   * Returns the closes line between this and another collider, from this -> collider
   * @param shape
   */
  getClosestLineBetween(shape) {
    if (shape instanceof CircleCollider) {
      return ClosestLineJumpTable.CircleEdgeClosestLine(shape, this);
    } else if (shape instanceof PolygonCollider) {
      return ClosestLineJumpTable.PolygonEdgeClosestLine(shape, this).flip();
    } else if (shape instanceof EdgeCollider) {
      return ClosestLineJumpTable.EdgeEdgeClosestLine(this, shape);
    } else {
      throw new Error(`Polygon could not collide with unknown CollisionShape ${typeof shape}`);
    }
  }
  /**
   * @inheritdoc
   */
  collide(shape) {
    if (shape instanceof CircleCollider) {
      return CollisionJumpTable.CollideCircleEdge(shape, this);
    } else if (shape instanceof PolygonCollider) {
      return CollisionJumpTable.CollidePolygonEdge(shape, this);
    } else if (shape instanceof EdgeCollider) {
      return CollisionJumpTable.CollideEdgeEdge();
    } else {
      throw new Error(`Edge could not collide with unknown CollisionShape ${typeof shape}`);
    }
  }
  /**
   * Find the point on the collider furthest in the direction specified
   */
  getFurthestPoint(direction) {
    const transformedBegin = this._getTransformedBegin();
    const transformedEnd = this._getTransformedEnd();
    if (direction.dot(transformedBegin) > 0) {
      return transformedBegin;
    } else {
      return transformedEnd;
    }
  }
  _boundsFromBeginEnd(begin, end, padding = 10) {
    return new BoundingBox(
      Math.min(begin.x, end.x) - padding,
      Math.min(begin.y, end.y) - padding,
      Math.max(begin.x, end.x) + padding,
      Math.max(begin.y, end.y) + padding
    );
  }
  /**
   * Get the axis aligned bounding box for the edge collider in world space
   */
  get bounds() {
    const transformedBegin = this._getTransformedBegin();
    const transformedEnd = this._getTransformedEnd();
    return this._boundsFromBeginEnd(transformedBegin, transformedEnd);
  }
  /**
   * Get the axis aligned bounding box for the edge collider in local space
   */
  get localBounds() {
    return this._boundsFromBeginEnd(this.begin, this.end);
  }
  /**
   * Returns this edge represented as a line in world coordinates
   */
  asLine() {
    return new LineSegment(this._getTransformedBegin(), this._getTransformedEnd());
  }
  /**
   * Return this edge as a line in local line coordinates (relative to the position)
   */
  asLocalLine() {
    return new LineSegment(this.begin, this.end);
  }
  /**
   * Get the axis associated with the edge
   */
  get axes() {
    const e = this._getTransformedEnd().sub(this._getTransformedBegin());
    const edgeNormal = e.normal();
    const axes = [];
    axes.push(edgeNormal);
    axes.push(edgeNormal.negate());
    axes.push(edgeNormal.normal());
    axes.push(edgeNormal.normal().negate());
    return axes;
  }
  /**
   * Get the moment of inertia for an edge
   * https://en.wikipedia.org/wiki/List_of_moments_of_inertia
   */
  getInertia(mass) {
    const length = this.end.sub(this.begin).distance() / 2;
    return mass * length * length;
  }
  /**
   * @inheritdoc
   */
  update(transform) {
    if (transform !== this._transform) {
      this._transform = transform;
      this._syncedVersion = -1;
    }
    this._ensureWorld();
  }
  /**
   * Project the edge along a specified axis
   */
  project(axis) {
    const scalars = [];
    const points = [this._getTransformedBegin(), this._getTransformedEnd()];
    const len = points.length;
    for (let i = 0; i < len; i++) {
      scalars.push(points[i].dot(axis));
    }
    return new Projection(Math.min.apply(Math, scalars), Math.max.apply(Math, scalars));
  }
  debug(ex, color) {
    const begin = this._getTransformedBegin();
    const end = this._getTransformedEnd();
    ex.debug.drawLine(begin, end, { color, lineWidth: 2 });
    ex.debug.drawCircle(begin, 2, color);
    ex.debug.drawCircle(end, 2, color);
  }
}
export {
  EdgeCollider
};

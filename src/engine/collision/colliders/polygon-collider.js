import { BoundingBox } from "../bounding-box.js";
import { EdgeCollider } from "./edge-collider.js";
import { CollisionJumpTable } from "./collision-jump-table.js";
import { CircleCollider } from "./circle-collider.js";
import { Projection } from "../../math/projection.js";
import { LineSegment } from "../../math/line-segment.js";
import { Vector, vec } from "../../math/vector.js";
import { Ray } from "../../math/ray.js";
import { ClosestLineJumpTable } from "./closest-line-jump-table.js";
import { Collider } from "./collider.js";
import { BodyComponent, Debug, Logger, sign } from "../../index.js";
import { CompositeCollider } from "./composite-collider.js";
import { Colliders } from "./colliders.js";
import { Transform } from "../../math/transform.js";
class PolygonCollider extends Collider {
  constructor(options) {
    super();
    this._logger = Logger.getInstance();
    this._transform = new Transform();
    this._transformedPoints = [];
    this._sides = [];
    this._localSides = [];
    this._transformedPointsDirty = true;
    this._sidesDirty = true;
    this._localSidesDirty = true;
    // Colliders keep only local geometry, the owner transform is referenced and world space caches are rebuilt lazily
    // whenever it (or the offset) changes
    this._ownerTransform = null;
    this._syncedVersion = -1;
    this._syncedOffsetX = null;
    this._syncedOffsetY = null;
    // sign flips currently applied to the local points to undo a mirrored owner transform
    this._appliedMirrorX = 1;
    this._appliedMirrorY = 1;
    /**
     * Get the axis aligned bounding box for the polygon collider in world coordinates
     */
    this._boundsDirty = true;
    this._bounds = new BoundingBox();
    this._localBoundsDirty = true;
    this.offset = options.offset ?? Vector.Zero;
    this._transform.pos.x += this.offset.x;
    this._transform.pos.y += this.offset.y;
    this.points = options.points;
    if (!this.checkConvex()) {
      if (!options.suppressConvexWarning) {
        this._logger.warn(
          "Excalibur only supports convex polygon colliders and will not behave properly.Call PolygonCollider.triangulate() to build a new collider composed of smaller convex triangles"
        );
      }
    }
    this._calculateTransformation();
  }
  flagDirty() {
    this._worldVersion++;
    this._boundsDirty = true;
    this._localBoundsDirty = true;
    this._localSidesDirty = true;
    this._transformedPointsDirty = true;
    this._sidesDirty = true;
  }
  get normals() {
    return this._normals;
  }
  /**
   * Points in the polygon in order around the perimeter in local coordinates. These are relative from the body transform position.
   * Excalibur stores these in counter-clockwise order
   */
  set points(points) {
    if (points.length < 3) {
      throw new Error("PolygonCollider cannot be created with less that 3 points");
    }
    this._points = points;
    this._checkAndUpdateWinding(this._points);
    this._calculateNormals();
    this.flagDirty();
  }
  _calculateNormals() {
    const normals = [];
    for (let i = 0; i < this._points.length; i++) {
      normals.push(this._points[(i + 1) % this._points.length].sub(this._points[i]).normal());
    }
    this._normals = normals;
  }
  /**
   * Points in the polygon in order around the perimeter in local coordinates. These are relative from the body transform position.
   * Excalibur stores these in counter-clockwise order
   */
  get points() {
    return this._points;
  }
  /**
   * The world transform snapshot, synced with the owner transform on access
   */
  get transform() {
    this._sync();
    return this._transform;
  }
  _checkAndUpdateWinding(points) {
    const counterClockwise = this._isCounterClockwiseWinding(points);
    if (!counterClockwise) {
      points.reverse();
    }
  }
  _isCounterClockwiseWinding(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      sum += (points[(i + 1) % points.length].x - points[i].x) * (points[(i + 1) % points.length].y + points[i].y);
    }
    return sum < 0;
  }
  /**
   * Returns if the polygon collider is convex, Excalibur does not handle non-convex collision shapes.
   * Call {@apilink Polygon.triangulate} to generate a {@apilink CompositeCollider} from this non-convex shape
   */
  checkConvex() {
    if (this.points.length < 3) {
      return false;
    }
    let oldPoint = this.points[this.points.length - 2];
    let newPoint = this.points[this.points.length - 1];
    let direction = Math.atan2(newPoint.y - oldPoint.y, newPoint.x - oldPoint.x);
    let oldDirection = 0;
    let orientation = 0;
    let angleSum = 0;
    for (const [i, point] of this.points.entries()) {
      oldPoint = newPoint;
      oldDirection = direction;
      newPoint = point;
      direction = Math.atan2(newPoint.y - oldPoint.y, newPoint.x - oldPoint.x);
      if (oldPoint.equals(newPoint)) {
        return false;
      }
      let angle = direction - oldDirection;
      if (angle <= -Math.PI) {
        angle += Math.PI * 2;
      } else if (angle > Math.PI) {
        angle -= Math.PI * 2;
      }
      if (i === 0) {
        if (angle === 0) {
          return false;
        }
        orientation = angle > 0 ? 1 : -1;
      } else {
        if (orientation * angle <= 0) {
          return false;
        }
      }
      angleSum += angle;
    }
    return Math.abs(Math.round(angleSum / (Math.PI * 2))) === 1;
  }
  /**
   * Tessellates the polygon into a triangle fan as a {@apilink CompositeCollider} of triangle polygons
   */
  tessellate() {
    const polygons = [];
    for (let i = 1; i < this.points.length - 2; i++) {
      polygons.push([this.points[0], this.points[i + 1], this.points[i + 2]]);
    }
    polygons.push([this.points[0], this.points[1], this.points[2]]);
    return new CompositeCollider(polygons.map((points) => Colliders.Polygon(points)));
  }
  /**
   * Triangulate the polygon collider using the "Ear Clipping" algorithm.
   * Returns a new {@apilink CompositeCollider} made up of smaller triangles.
   */
  triangulate() {
    if (this.points.length < 3) {
      throw Error("Invalid polygon");
    }
    const triangles = [];
    const vertices = [...this.points].reverse();
    let vertexCount = vertices.length;
    function getPrevIndex(index) {
      return index === 0 ? vertexCount - 1 : index - 1;
    }
    function getNextIndex(index) {
      return index === vertexCount - 1 ? 0 : index + 1;
    }
    function isConvex(index) {
      const prev = getPrevIndex(index);
      const next = getNextIndex(index);
      const va = vertices[prev];
      const vb = vertices[index];
      const vc = vertices[next];
      const leftArm = va.sub(vb);
      const rightArm = vc.sub(vb);
      if (leftArm.cross(rightArm) < 0) {
        return false;
      }
      return true;
    }
    const convexVertices = vertices.map((_, i) => isConvex(i));
    function isPointInTriangle(point, a, b, c) {
      const ab = b.sub(a);
      const bc = c.sub(b);
      const ca = a.sub(c);
      const ap = point.sub(a);
      const bp = point.sub(b);
      const cp = point.sub(c);
      const cross1 = ab.cross(ap);
      const cross2 = bc.cross(bp);
      const cross3 = ca.cross(cp);
      if (cross1 > 0 || cross2 > 0 || cross3 > 0) {
        return false;
      }
      return true;
    }
    function findEarTip() {
      for (let i = 0; i < vertexCount; i++) {
        if (convexVertices[i]) {
          const prev = getPrevIndex(i);
          const next = getNextIndex(i);
          const va = vertices[prev];
          const vb = vertices[i];
          const vc = vertices[next];
          let isEar = true;
          for (let j = 0; j < vertexCount; j++) {
            if (j === i || j === prev || j === next) {
              continue;
            }
            const point = vertices[j];
            if (isPointInTriangle(point, va, vb, vc)) {
              isEar = false;
              break;
            }
          }
          if (isEar) {
            return i;
          }
        }
      }
      for (let i = 0; i < vertexCount; i++) {
        if (convexVertices[i]) {
          return i;
        }
      }
      return 0;
    }
    function cutEarTip(index) {
      const prev = getPrevIndex(index);
      const next = getNextIndex(index);
      const va = vertices[prev];
      const vb = vertices[index];
      const vc = vertices[next];
      triangles.push([va, vb, vc]);
      vertices.splice(index, 1);
      convexVertices.splice(index, 1);
      vertexCount--;
    }
    while (vertexCount > 3) {
      const earIndex = findEarTip();
      cutEarTip(earIndex);
      for (let i = 0; i < vertexCount; i++) {
        convexVertices[i] = isConvex(i);
      }
    }
    triangles.push([vertices[0], vertices[1], vertices[2]]);
    return new CompositeCollider(triangles.map((points) => Colliders.Polygon(points, Vector.Zero, true)));
  }
  /**
   * Returns a clone of this ConvexPolygon, not associated with any collider
   */
  clone() {
    return new PolygonCollider({
      offset: this.offset.clone(),
      points: this.points.map((p) => p.clone())
    });
  }
  /**
   * Returns the world position of the collider, which is the current body transform plus any defined offset
   */
  get worldPos() {
    return this.transform.pos;
  }
  /**
   * Get the center of the collider in world coordinates
   */
  get center() {
    const bounds = this._getWorldBounds();
    return new Vector((bounds.left + bounds.right) / 2, (bounds.top + bounds.bottom) / 2);
  }
  /**
   * Calculates the underlying transformation from the body relative space to world space
   */
  _calculateTransformation() {
    const transform = this.transform;
    const points = this.points;
    const len = points.length;
    this._transformedPoints.length = 0;
    for (let i = 0; i < len; i++) {
      this._transformedPoints[i] = transform.apply(points[i].clone());
    }
  }
  /**
   * Gets the points that make up the polygon in world space, from actor relative space (if specified)
   */
  getTransformedPoints() {
    this._sync();
    if (this._transformedPointsDirty) {
      this._calculateTransformation();
      this._transformedPointsDirty = false;
    }
    return this._transformedPoints;
  }
  /**
   * Gets the sides of the polygon in world space
   */
  getSides() {
    this._sync();
    if (this._sidesDirty) {
      const lines = [];
      const points = this.getTransformedPoints();
      const len = points.length;
      for (let i = 0; i < len; i++) {
        lines.push(new LineSegment(points[i], points[(i + 1) % len]));
      }
      this._sides = lines;
      this._sidesDirty = false;
    }
    return this._sides;
  }
  /**
   * Returns the local coordinate space sides
   */
  getLocalSides() {
    if (this._localSidesDirty) {
      const lines = [];
      const points = this.points;
      const len = points.length;
      for (let i = 0; i < len; i++) {
        lines.push(new LineSegment(points[i], points[(i + 1) % len]));
      }
      this._localSides = lines;
      this._localSidesDirty = false;
    }
    return this._localSides;
  }
  /**
   * Given a direction vector find the world space side that is most in that direction
   * @param direction
   */
  findSide(direction) {
    const sides = this.getSides();
    let bestSide = sides[0];
    let maxDistance = -Number.MAX_VALUE;
    for (let side = 0; side < sides.length; side++) {
      const currentSide = sides[side];
      const sideNormal = currentSide.normal();
      const mostDirection = sideNormal.dot(direction);
      if (mostDirection > maxDistance) {
        bestSide = currentSide;
        maxDistance = mostDirection;
      }
    }
    return bestSide;
  }
  /**
   * Given a direction vector find the local space side that is most in that direction
   * @param direction
   */
  findLocalSide(direction) {
    const sides = this.getLocalSides();
    let bestSide = sides[0];
    let maxDistance = -Number.MAX_VALUE;
    for (let side = 0; side < sides.length; side++) {
      const currentSide = sides[side];
      const sideNormal = currentSide.normal();
      const mostDirection = sideNormal.dot(direction);
      if (mostDirection > maxDistance) {
        bestSide = currentSide;
        maxDistance = mostDirection;
      }
    }
    return bestSide;
  }
  /**
   * Get the axis associated with the convex polygon
   */
  get axes() {
    const axes = [];
    const sides = this.getSides();
    for (let i = 0; i < sides.length; i++) {
      axes.push(sides[i].normal());
    }
    return axes;
  }
  /**
   * Updates the transform for the collision geometry
   *
   * Collision geometry (points/bounds) will not change until this is called.
   * @param transform
   */
  update(transform) {
    if (transform) {
      if (transform !== this._ownerTransform) {
        this._ownerTransform = transform;
        this._syncedVersion = -1;
      }
      this._sync();
    }
  }
  /**
   * Rebuilds the world transform snapshot from the owner transform if anything changed since the last sync
   */
  _sync() {
    const owner = this._ownerTransform;
    if (!owner) {
      return;
    }
    const version = owner.version;
    if (version === this._syncedVersion && this.offset.x === this._syncedOffsetX && this.offset.y === this._syncedOffsetY) {
      return;
    }
    this._syncedVersion = version;
    this._syncedOffsetX = this.offset.x;
    this._syncedOffsetY = this.offset.y;
    owner.cloneWithParent(this._transform);
    this._boundsDirty = true;
    this._transformedPointsDirty = true;
    this._sidesDirty = true;
    if (this.offset.x !== 0 || this.offset.y !== 0) {
      this._transform.pos.x += this.offset.x;
      this._transform.pos.y += this.offset.y;
    }
    const mirrorX = sign(this._transform.scale.x) || 1;
    const mirrorY = sign(this._transform.scale.y) || 1;
    if (mirrorX !== this._appliedMirrorX || mirrorY !== this._appliedMirrorY) {
      const flipX = mirrorX * this._appliedMirrorX;
      const flipY = mirrorY * this._appliedMirrorY;
      this.points = this.points.map((p) => vec(p.x * flipX, p.y * flipY));
      this._appliedMirrorX = mirrorX;
      this._appliedMirrorY = mirrorY;
    }
    if (this._transform.isMirrored) {
      this._transform.scale.x = Math.abs(this._transform.scale.x);
      this._transform.scale.y = Math.abs(this._transform.scale.y);
    }
    this._worldVersion++;
  }
  get worldVersion() {
    this._sync();
    return this._worldVersion;
  }
  /**
   * Tests if a point is contained in this collider in world space
   */
  contains(point) {
    const localPoint = this.transform.applyInverse(point);
    const testRay = new Ray(localPoint, new Vector(1, 0));
    let intersectCount = 0;
    const sides = this.getLocalSides();
    for (let sideIndex = 0; sideIndex < sides.length; sideIndex++) {
      const side = sides[sideIndex];
      if (testRay.intersect(side) >= 0) {
        intersectCount++;
      }
    }
    if (intersectCount % 2 === 0) {
      return false;
    }
    return true;
  }
  getClosestLineBetween(collider) {
    if (collider instanceof CircleCollider) {
      return ClosestLineJumpTable.PolygonCircleClosestLine(this, collider);
    } else if (collider instanceof PolygonCollider) {
      return ClosestLineJumpTable.PolygonPolygonClosestLine(this, collider);
    } else if (collider instanceof EdgeCollider) {
      return ClosestLineJumpTable.PolygonEdgeClosestLine(this, collider);
    } else {
      throw new Error(`Polygon could not collide with unknown CollisionShape ${typeof collider}`);
    }
  }
  /**
   * Returns a collision contact if the 2 colliders collide, otherwise collide will
   * return null.
   * @param collider
   */
  collide(collider) {
    if (collider instanceof CircleCollider) {
      return CollisionJumpTable.CollideCirclePolygon(collider, this);
    } else if (collider instanceof PolygonCollider) {
      return CollisionJumpTable.CollidePolygonPolygon(this, collider);
    } else if (collider instanceof EdgeCollider) {
      return CollisionJumpTable.CollidePolygonEdge(this, collider);
    } else {
      throw new Error(`Polygon could not collide with unknown CollisionShape ${typeof collider}`);
    }
  }
  /**
   * Find the point on the collider furthest in the direction specified
   */
  getFurthestPoint(direction) {
    const pts = this.getTransformedPoints();
    let furthestPoint = null;
    let maxDistance = -Number.MAX_VALUE;
    for (let i = 0; i < pts.length; i++) {
      const distance = direction.dot(pts[i]);
      if (distance > maxDistance) {
        maxDistance = distance;
        furthestPoint = pts[i];
      }
    }
    return furthestPoint;
  }
  /**
   * Find the local point on the collider furthest in the direction specified
   * @param direction
   */
  getFurthestLocalPoint(direction) {
    const pts = this.points;
    let furthestPoint = pts[0];
    let maxDistance = -Number.MAX_VALUE;
    for (let i = 0; i < pts.length; i++) {
      const distance = direction.dot(pts[i]);
      if (distance > maxDistance) {
        maxDistance = distance;
        furthestPoint = pts[i];
      }
    }
    return furthestPoint;
  }
  /**
   * Finds the closes face to the point using perpendicular distance
   * @param point point to test against polygon
   */
  getClosestFace(point) {
    const sides = this.getSides();
    let min = Number.POSITIVE_INFINITY;
    let faceIndex = -1;
    let distance = -1;
    for (let i = 0; i < sides.length; i++) {
      const dist = sides[i].distanceToPoint(point);
      if (dist < min) {
        min = dist;
        faceIndex = i;
        distance = dist;
      }
    }
    if (faceIndex !== -1) {
      return {
        distance: sides[faceIndex].normal().scale(distance),
        face: sides[faceIndex]
      };
    }
    return null;
  }
  /**
   * World space bounds cached until the collider is updated, internal so callers can't mutate the cache
   */
  _getWorldBounds() {
    this._sync();
    if (this._boundsDirty) {
      this.localBounds.transform(this.transform.matrix, this._bounds);
      this._boundsDirty = false;
    }
    return this._bounds;
  }
  /**
   * Get the axis aligned bounding box for the polygon collider in world coordinates
   */
  get bounds() {
    const bounds = this._getWorldBounds();
    return new BoundingBox({ left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom });
  }
  /**
   * Get the axis aligned bounding box for the polygon collider in local coordinates
   */
  get localBounds() {
    if (this._localBoundsDirty) {
      this._localBounds = BoundingBox.fromPoints(this.points);
      this._localBoundsDirty = false;
    }
    return this._localBounds;
  }
  /**
   * Get the moment of inertia for an arbitrary polygon
   * https://en.wikipedia.org/wiki/List_of_moments_of_inertia
   */
  getInertia(mass) {
    if (this._cachedMass === mass && this._cachedInertia) {
      return this._cachedInertia;
    }
    let numerator = 0;
    let denominator = 0;
    const points = this.points;
    for (let i = 0; i < points.length; i++) {
      const iplusone = (i + 1) % points.length;
      const crossTerm = points[iplusone].cross(points[i]);
      numerator += crossTerm * (points[i].dot(points[i]) + points[i].dot(points[iplusone]) + points[iplusone].dot(points[iplusone]));
      denominator += crossTerm;
    }
    this._cachedMass = mass;
    return this._cachedInertia = mass / 6 * (numerator / denominator);
  }
  /**
   * Casts a ray into the polygon and returns a vector representing the point of contact (in world space) or null if no collision.
   */
  rayCast(ray, max = Infinity) {
    const sides = this.getSides();
    const len = sides.length;
    let minContactTime = Number.MAX_VALUE;
    let contactSide;
    let contactIndex = -1;
    for (let i = 0; i < len; i++) {
      const contactTime = ray.intersect(sides[i]);
      if (contactTime >= 0 && contactTime < minContactTime && contactTime <= max) {
        minContactTime = contactTime;
        contactSide = sides[i];
        contactIndex = i;
      }
    }
    if (contactIndex >= 0) {
      return {
        collider: this,
        distance: minContactTime,
        body: this.owner?.get(BodyComponent),
        point: ray.getPoint(minContactTime),
        normal: contactSide.normal()
      };
    }
    return null;
  }
  /**
   * Project the edges of the polygon along a specified axis
   */
  project(axis) {
    const points = this.getTransformedPoints();
    const len = points.length;
    let min = Number.MAX_VALUE;
    let max = -Number.MAX_VALUE;
    for (let i = 0; i < len; i++) {
      const scalar = points[i].dot(axis);
      min = Math.min(min, scalar);
      max = Math.max(max, scalar);
    }
    return new Projection(min, max);
  }
  debug(ex, color, options) {
    const points = this.getTransformedPoints();
    Debug.drawPolygon(points, { color });
  }
}
export {
  PolygonCollider
};

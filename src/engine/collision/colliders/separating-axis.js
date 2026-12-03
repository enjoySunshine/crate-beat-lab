import { LineSegment } from "../../math/line-segment.js";
import { vec } from "../../math/vector.js";
import { AffineMatrix } from "../../math/affine-matrix.js";
import { ArenaPool } from "../../util/arena-pool.js";
const HASH_RANGE = 1 << 25;
const SEPARATION_CACHE_MAX_ENTRIES = 1e4;
function cloneSeparationInfo(info) {
  const copy = new SeparationInfo();
  copy.collider = info.collider;
  copy.separation = info.separation;
  copy.axis = info.axis ? info.axis.clone() : copy.axis;
  copy.localAxis = info.localAxis ? info.localAxis.clone() : void 0;
  copy.side = info.side ? new LineSegment(info.side.begin.clone(), info.side.end.clone()) : void 0;
  copy.localSide = info.localSide ? new LineSegment(info.localSide.begin.clone(), info.localSide.end.clone()) : void 0;
  copy.sideId = info.sideId;
  copy.point = info.point ? info.point.clone() : copy.point;
  copy.localPoint = info.localPoint ? info.localPoint.clone() : void 0;
  return copy;
}
function isPolygonCollider(shape) {
  return typeof shape.getLocalSides === "function";
}
class SeparationInfo {
  constructor() {
    /**
     * Axis of separation from the collider's perspective
     */
    this.axis = vec(0, 0);
    /**
     * Local axis of separation from the collider's perspective
     */
    this.localAxis = vec(0, 0);
    /**
     * Side of separation (reference) from the collider's perspective
     */
    this.side = new LineSegment(vec(0, 0), vec(0, 0));
    /**
     * Local side of separation (reference) from the collider's perspective
     */
    this.localSide = new LineSegment(vec(0, 0), vec(0, 0));
    /**
     * Point on collider B (incident point)
     */
    this.point = vec(0, 0);
    /**
     * Local point on collider B (incident point)
     */
    this.localPoint = vec(0, 0);
  }
}
class SeparatingAxis {
  static {
    this.SeparationPool = new ArenaPool(
      () => new SeparationInfo(),
      (i) => i,
      // no recycle
      500
    );
  }
  static {
    this._ZERO = vec(0, 0);
  }
  static {
    // inlined
    // private static _SCRATCH_POINT = vec(0, 0);
    // private static _SCRATCH_SUB_POINT = vec(0, 0);
    // private static _SCRATCH_NORMAL = vec(0, 0);
    this._SCRATCH_MATRIX = AffineMatrix.identity();
  }
  static {
    // warming trick to start with the last separating axis, take advantage of frame->frame coherency
    // usually the separating axis doesnt change allowing us to save work on non-colliding pairs
    this._SEPARATION_CACHE = /* @__PURE__ */ new Map();
  }
  static findPolygonPolygonSeparation(polyA, polyB) {
    const matrixA = polyA.transform.matrix;
    const matrixB = polyB.transform.matrix;
    if (matrixB.determinant() === 0 && isPolygonCollider(polyA) && isPolygonCollider(polyB)) {
      return SeparatingAxis.findPolygonPolygonSeparationDegenerate(polyA, polyB);
    }
    let bestSeparation = -Number.MAX_VALUE;
    let bestSideIndex = -1;
    let localPoint;
    const toPolyBSpace = polyB.transform.inverse.multiply(matrixA, SeparatingAxis._SCRATCH_MATRIX);
    const polyBSpaceData = toPolyBSpace.data;
    const rotDiff = polyA.transform.globalRotation - polyB.transform.globalRotation;
    const _cos = Math.cos(rotDiff);
    const _sin = Math.sin(rotDiff);
    const normalsA = polyA.normals;
    const pointsA = polyA.points;
    const pointsB = polyB.points;
    const _pairKey = polyA.id.value * HASH_RANGE + polyB.id.value;
    const _cachedAxis = SeparatingAxis._SEPARATION_CACHE.get(_pairKey);
    if (_cachedAxis !== void 0 && _cachedAxis < normalsA.length) {
      const normalA = normalsA[_cachedAxis];
      const _normalX = normalA._x * _cos - normalA._y * _sin;
      const _normalY = normalA._x * _sin + normalA._y * _cos;
      const _pointA = pointsA[_cachedAxis];
      const _pointX = polyBSpaceData[0] * _pointA._x + polyBSpaceData[2] * _pointA._y + polyBSpaceData[4];
      const _pointY = polyBSpaceData[1] * _pointA._x + polyBSpaceData[3] * _pointA._y + polyBSpaceData[5];
      let smallestPointDistance = Number.MAX_VALUE;
      for (let pointsBIndex = 0; pointsBIndex < pointsB.length; pointsBIndex++) {
        const _pointB = pointsB[pointsBIndex];
        const distance = _normalX * (_pointB._x - _pointX) + _normalY * (_pointB._y - _pointY);
        if (distance < smallestPointDistance) {
          smallestPointDistance = distance;
        }
      }
      if (smallestPointDistance > 0) {
        const separationInfo2 = SeparatingAxis.SeparationPool.get();
        separationInfo2.collider = polyA;
        separationInfo2.separation = smallestPointDistance;
        return separationInfo2;
      }
    }
    for (let pointsAIndex = 0; pointsAIndex < pointsA.length; pointsAIndex++) {
      const normalA = normalsA[pointsAIndex];
      const _normalX = normalA._x * _cos - normalA._y * _sin;
      const _normalY = normalA._x * _sin + normalA._y * _cos;
      const _pointA = pointsA[pointsAIndex];
      const _pointX = polyBSpaceData[0] * _pointA._x + polyBSpaceData[2] * _pointA._y + polyBSpaceData[4];
      const _pointY = polyBSpaceData[1] * _pointA._x + polyBSpaceData[3] * _pointA._y + polyBSpaceData[5];
      let smallestPointDistance = Number.MAX_VALUE;
      let smallestLocalPoint;
      for (let pointsBIndex = 0; pointsBIndex < pointsB.length; pointsBIndex++) {
        const _pointB = pointsB[pointsBIndex];
        const distance = _normalX * (_pointB._x - _pointX) + _normalY * (_pointB._y - _pointY);
        if (distance < smallestPointDistance) {
          smallestPointDistance = distance;
          smallestLocalPoint = _pointB;
        }
      }
      if (smallestPointDistance > 0) {
        const separationInfo2 = SeparatingAxis.SeparationPool.get();
        separationInfo2.collider = polyA;
        separationInfo2.separation = smallestPointDistance;
        return separationInfo2;
      }
      if (smallestPointDistance > bestSeparation) {
        bestSeparation = smallestPointDistance;
        bestSideIndex = pointsAIndex;
        localPoint = smallestLocalPoint;
      }
    }
    const bestSide2 = (bestSideIndex + 1) % pointsA.length;
    const separationInfo = SeparatingAxis.SeparationPool.get();
    separationInfo.collider = polyA;
    separationInfo.separation = bestSeparation;
    if (bestSeparation > 0) {
      return separationInfo;
    }
    normalsA[bestSideIndex].clone(separationInfo.localAxis);
    normalsA[bestSideIndex].rotate(polyA.transform.globalRotation, SeparatingAxis._ZERO, separationInfo.axis);
    matrixA.multiply(pointsA[bestSideIndex], separationInfo.side.begin);
    matrixA.multiply(pointsA[bestSide2], separationInfo.side.end);
    matrixB.multiply(localPoint, separationInfo.point);
    separationInfo.sideId = bestSideIndex;
    if (SeparatingAxis._SEPARATION_CACHE.size >= SEPARATION_CACHE_MAX_ENTRIES) {
      SeparatingAxis._SEPARATION_CACHE.clear();
    }
    SeparatingAxis._SEPARATION_CACHE.set(_pairKey, bestSideIndex);
    localPoint.clone(separationInfo.localPoint);
    pointsA[bestSideIndex].clone(separationInfo.localSide.begin);
    pointsA[bestSide2].clone(separationInfo.localSide.end);
    return separationInfo;
  }
  static findCirclePolygonSeparation(circle, polygon) {
    const axes = polygon.axes;
    const pc = polygon.center;
    const polyDir = pc.sub(circle.worldPos);
    const closestPointOnPoly = polygon.getFurthestPoint(polyDir.negate());
    axes.push(closestPointOnPoly.sub(circle.worldPos).normalize());
    let minOverlap = Number.MAX_VALUE;
    let minAxis = null;
    let minIndex = -1;
    for (let i = 0; i < axes.length; i++) {
      const proj1 = polygon.project(axes[i]);
      const proj2 = circle.project(axes[i]);
      const overlap = proj1.getOverlap(proj2);
      if (overlap <= 0) {
        return null;
      } else {
        if (overlap < minOverlap) {
          minOverlap = overlap;
          minAxis = axes[i];
          minIndex = i;
        }
      }
    }
    if (minIndex < 0) {
      return null;
    }
    return minAxis.normalize().scale(minOverlap);
  }
  static findPolygonPolygonSeparationDegenerate(polyA, polyB) {
    let bestSeparation = -Number.MAX_VALUE;
    let bestSide = null;
    let bestAxis = null;
    let bestSideIndex = -1;
    let bestOtherPoint = null;
    const sides = polyA.getSides();
    const localSides = polyA.getLocalSides();
    for (let i = 0; i < sides.length; i++) {
      const side = sides[i];
      const axis = side.normal();
      const vertB = polyB.getFurthestPoint(axis.negate());
      const vertSeparation = side.distanceToPoint(vertB, true);
      if (vertSeparation > bestSeparation) {
        bestSeparation = vertSeparation;
        bestSide = side;
        bestAxis = axis;
        bestSideIndex = i;
        bestOtherPoint = vertB;
      }
    }
    return {
      collider: polyA,
      separation: bestAxis ? bestSeparation : 99,
      axis: bestAxis,
      side: bestSide,
      localSide: localSides[bestSideIndex],
      sideId: bestSideIndex,
      point: bestOtherPoint,
      localPoint: bestAxis ? polyB.getFurthestLocalPoint(bestAxis.negate()) : null
    };
  }
}
SeparatingAxis.SeparationPool.disableWarnings = true;
export {
  SeparatingAxis,
  SeparationInfo,
  cloneSeparationInfo
};

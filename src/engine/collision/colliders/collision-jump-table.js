import { CircleCollider } from "./circle-collider.js";
import { CollisionContact } from "../detection/collision-contact.js";
import { PolygonCollider } from "./polygon-collider.js";
import { EdgeCollider } from "./edge-collider.js";
import { SeparatingAxis } from "./separating-axis.js";
import { Vector } from "../../math/vector.js";
import { TransformComponent } from "../../entity-component-system/index.js";
import { AffineMatrix } from "../../math/affine-matrix.js";
const ScratchZero = Vector.Zero;
const ClipScratch = { x0: 0, y0: 0, x1: 0, y1: 0 };
function clipScratchSegment(dirX, dirY, length) {
  const s = ClipScratch;
  const near = dirX * s.x0 + dirY * s.y0 - length;
  const far = dirX * s.x1 + dirY * s.y1 - length;
  let count = 0;
  let ax = 0;
  let ay = 0;
  let bx = 0;
  let by = 0;
  if (near <= 0) {
    ax = s.x0;
    ay = s.y0;
    count++;
  }
  if (far <= 0) {
    if (count === 0) {
      ax = s.x1;
      ay = s.y1;
    } else {
      bx = s.x1;
      by = s.y1;
    }
    count++;
  }
  if (near * far < 0) {
    const t = near / (near - far);
    const ix = s.x0 + (s.x1 - s.x0) * t;
    const iy = s.y0 + (s.y1 - s.y0) * t;
    if (count === 0) {
      ax = ix;
      ay = iy;
    } else {
      bx = ix;
      by = iy;
    }
    count++;
  }
  if (count !== 2) {
    return false;
  }
  s.x0 = ax;
  s.y0 = ay;
  s.x1 = bx;
  s.y1 = by;
  return true;
}
const ScratchNormal = Vector.Zero;
const ScratchMatrix = AffineMatrix.identity();
const CollisionJumpTable = {
  CollideCircleCircle(circleA, circleB) {
    const circleAPos = circleA.worldPos;
    const circleBPos = circleB.worldPos;
    const combinedRadius = circleA.radius + circleB.radius;
    const distance = circleAPos.distance(circleBPos);
    if (distance > combinedRadius) {
      return [];
    }
    const separation = combinedRadius - distance;
    const normal = circleBPos.sub(circleAPos).normalize();
    const tangent = normal.perpendicular();
    const mvt = normal.scale(separation);
    const point = circleA.getFurthestPoint(normal);
    const local = circleA.getFurthestLocalPoint(normal);
    const info = {
      collider: circleA,
      separation,
      axis: normal,
      point
    };
    return [new CollisionContact(circleA, circleB, mvt, normal, tangent, [point], [local], info)];
  },
  CollideCirclePolygon(circle, polygon) {
    let minAxis = SeparatingAxis.findCirclePolygonSeparation(circle, polygon);
    if (!minAxis) {
      return [];
    }
    const sameDir = minAxis.dot(polygon.center.sub(circle.center));
    minAxis = sameDir < 0 ? minAxis.negate() : minAxis;
    const point = circle.getFurthestPoint(minAxis);
    const xf = circle.owner?.get(TransformComponent) ?? new TransformComponent();
    const local = xf.applyInverse(point);
    const normal = minAxis.normalize();
    const info = {
      collider: circle,
      separation: -minAxis.magnitude,
      axis: normal,
      point,
      localPoint: local,
      side: polygon.findSide(normal.negate()),
      localSide: polygon.findLocalSide(normal.negate())
    };
    return [new CollisionContact(circle, polygon, minAxis, normal, normal.perpendicular(), [point], [local], info)];
  },
  CollideCircleEdge(circle, edge) {
    const cc = circle.center;
    const edgeWorld = edge.asLine();
    const e = edgeWorld.end.sub(edgeWorld.begin);
    const u = e.dot(edgeWorld.end.sub(cc));
    const v = e.dot(cc.sub(edgeWorld.begin));
    const side = edge.asLine();
    const localSide = edge.asLocalLine();
    if (v <= 0) {
      const da = edgeWorld.begin.sub(cc);
      const dda = da.dot(da);
      if (dda > circle.radius * circle.radius) {
        return [];
      }
      const normal2 = da.normalize();
      const separation2 = circle.radius - Math.sqrt(dda);
      const info2 = {
        collider: circle,
        separation: separation2,
        axis: normal2,
        point: side.begin,
        side,
        localSide
      };
      return [
        new CollisionContact(circle, edge, normal2.scale(separation2), normal2, normal2.perpendicular(), [side.begin], [localSide.begin], info2)
      ];
    }
    if (u <= 0) {
      const db = edgeWorld.end.sub(cc);
      const ddb = db.dot(db);
      if (ddb > circle.radius * circle.radius) {
        return [];
      }
      const normal2 = db.normalize();
      const separation2 = circle.radius - Math.sqrt(ddb);
      const info2 = {
        collider: circle,
        separation: separation2,
        axis: normal2,
        point: side.end,
        side,
        localSide
      };
      return [
        new CollisionContact(circle, edge, normal2.scale(separation2), normal2, normal2.perpendicular(), [side.end], [localSide.end], info2)
      ];
    }
    const den = e.dot(e);
    const pointOnEdge = edgeWorld.begin.scale(u).add(edgeWorld.end.scale(v)).scale(1 / den);
    const d = cc.sub(pointOnEdge);
    const dd = d.dot(d);
    if (dd > circle.radius * circle.radius) {
      return [];
    }
    let normal = e.perpendicular();
    if (normal.dot(cc.sub(edgeWorld.begin)) < 0) {
      normal.x = -normal.x;
      normal.y = -normal.y;
    }
    normal = normal.normalize();
    const separation = circle.radius - Math.sqrt(dd);
    const mvt = normal.scale(separation);
    const info = {
      collider: circle,
      separation,
      axis: normal,
      point: pointOnEdge,
      side,
      localSide
    };
    return [
      new CollisionContact(
        circle,
        edge,
        mvt,
        normal.negate(),
        normal.negate().perpendicular(),
        [pointOnEdge],
        [pointOnEdge.sub(edge.worldPos)],
        info
      )
    ];
  },
  CollideEdgeEdge() {
    return [];
  },
  CollidePolygonEdge(polygon, edge) {
    return this.CollidePolygonPolygon(polygon, edge);
  },
  CollidePolygonPolygon(polyA, polyB) {
    const colliderA = polyA;
    const colliderB = polyB;
    const separationA = SeparatingAxis.findPolygonPolygonSeparation(polyA, polyB);
    if (separationA.separation > 0) {
      return [];
    }
    const separationB = SeparatingAxis.findPolygonPolygonSeparation(polyB, polyA);
    if (separationB.separation > 0) {
      return [];
    }
    const separation = separationA.separation > separationB.separation ? separationA : separationB;
    const other = separation.collider === colliderA ? polyB : polyA;
    const main = separation.collider === colliderA ? polyA : polyB;
    const toIncidentFrame = other.transform.inverse.multiply(main.transform.matrix, ScratchMatrix);
    const toIncidentFrameRotation = toIncidentFrame.getRotation();
    const referenceEdgeNormal = main.normals[separation.sideId].rotate(toIncidentFrameRotation, ScratchZero, ScratchNormal);
    let minEdge = Number.MAX_VALUE;
    let incidentEdgeIndex = 0;
    for (let i = 0; i < other.normals.length; i++) {
      const value = referenceEdgeNormal.dot(other.normals[i]);
      if (value < minEdge) {
        minEdge = value;
        incidentEdgeIndex = i;
      }
    }
    if (!separation.localSide || !separation.localAxis || !separation.axis) {
      return [];
    }
    const incidentFrameData = toIncidentFrame.data;
    const localBegin = separation.localSide.begin;
    const localEnd = separation.localSide.end;
    const refBeginX = incidentFrameData[0] * localBegin._x + incidentFrameData[2] * localBegin._y + incidentFrameData[4];
    const refBeginY = incidentFrameData[1] * localBegin._x + incidentFrameData[3] * localBegin._y + incidentFrameData[5];
    const refEndX = incidentFrameData[0] * localEnd._x + incidentFrameData[2] * localEnd._y + incidentFrameData[4];
    const refEndY = incidentFrameData[1] * localEnd._x + incidentFrameData[3] * localEnd._y + incidentFrameData[5];
    const localAxis = separation.localAxis;
    const cos = Math.cos(toIncidentFrameRotation);
    const sin = Math.sin(toIncidentFrameRotation);
    const refDirX = -localAxis._y * cos - localAxis._x * sin;
    const refDirY = -localAxis._y * sin + localAxis._x * cos;
    const incidentPoints = other.points;
    const incidentBegin = incidentPoints[incidentEdgeIndex];
    const incidentEnd = incidentPoints[(incidentEdgeIndex + 1) % incidentPoints.length];
    const clip = ClipScratch;
    clip.x0 = incidentBegin._x;
    clip.y0 = incidentBegin._y;
    clip.x1 = incidentEnd._x;
    clip.y1 = incidentEnd._y;
    if (!clipScratchSegment(-refDirX, -refDirY, -(refDirX * refBeginX + refDirY * refBeginY))) {
      return [];
    }
    if (!clipScratchSegment(refDirX, refDirY, refDirX * refEndX + refDirY * refEndY)) {
      return [];
    }
    const localPoints = [];
    const points = [];
    const otherMatrixData = other.transform.matrix.data;
    const refDX = refEndX - refBeginX;
    const refDY = refEndY - refBeginY;
    for (let i = 0; i < 2; i++) {
      const cx = i === 0 ? clip.x0 : clip.x1;
      const cy = i === 0 ? clip.y0 : clip.y1;
      if (refDX * (cy - refBeginY) - refDY * (cx - refBeginX) >= 0) {
        localPoints.push(new Vector(cx, cy));
        points.push(
          new Vector(
            otherMatrixData[0] * cx + otherMatrixData[2] * cy + otherMatrixData[4],
            otherMatrixData[1] * cx + otherMatrixData[3] * cy + otherMatrixData[5]
          )
        );
      }
    }
    let normal = separation.axis.clone();
    const centerA = polyA.center;
    const centerB = polyB.center;
    if ((centerB.x - centerA.x) * normal.x + (centerB.y - centerA.y) * normal.y < 0) {
      normal = normal.negate();
    }
    const tangent = normal.perpendicular();
    return [
      new CollisionContact(colliderA, colliderB, normal.scale(-separation.separation), normal, tangent, points, localPoints, separation)
    ];
  },
  FindContactSeparation(contact, localPoint) {
    const shapeA = contact.colliderA;
    const txA = contact.bodyA?.transform ?? new TransformComponent();
    const shapeB = contact.colliderB;
    const txB = contact.bodyB?.transform ?? new TransformComponent();
    if (shapeA instanceof CircleCollider && shapeB instanceof CircleCollider) {
      const combinedRadius = shapeA.radius + shapeB.radius;
      const distance = txA.pos.distance(txB.pos);
      const separation = combinedRadius - distance;
      return -separation;
    }
    if (shapeA instanceof PolygonCollider && shapeB instanceof PolygonCollider) {
      if (contact.info.localSide) {
        let sideMatrix;
        let sideOffset;
        let pointMatrix;
        let pointOffset;
        if (contact.info.collider === shapeA) {
          sideMatrix = txA._transform.matrix.data;
          sideOffset = shapeA.offset;
          pointMatrix = txB._transform.matrix.data;
          pointOffset = shapeB.offset;
        } else {
          sideMatrix = txB._transform.matrix.data;
          sideOffset = shapeB.offset;
          pointMatrix = txA._transform.matrix.data;
          pointOffset = shapeA.offset;
        }
        const _localSide = contact.info.localSide;
        const _localBegin = _localSide.begin;
        const _localEnd = _localSide.end;
        const _sideBeginX = sideMatrix[0] * _localBegin._x + sideMatrix[2] * _localBegin._y + sideMatrix[4] + sideOffset._x;
        const _sideBeginY = sideMatrix[1] * _localBegin._x + sideMatrix[3] * _localBegin._y + sideMatrix[5] + sideOffset._y;
        const _sideEndX = sideMatrix[0] * _localEnd._x + sideMatrix[2] * _localEnd._y + sideMatrix[4] + sideOffset._x;
        const _sideEndY = sideMatrix[1] * _localEnd._x + sideMatrix[3] * _localEnd._y + sideMatrix[5] + sideOffset._y;
        const _worldPointX = pointMatrix[0] * localPoint._x + pointMatrix[2] * localPoint._y + pointMatrix[4] + pointOffset._x;
        const _worldPointY = pointMatrix[1] * localPoint._x + pointMatrix[3] * localPoint._y + pointMatrix[5] + pointOffset._y;
        const _dx = _sideEndX - _sideBeginX;
        const _dy = _sideEndY - _sideBeginY;
        const _l = Math.sqrt(_dx * _dx + _dy * _dy);
        return (_dy * _worldPointX - _dx * _worldPointY + _sideEndX * _sideBeginY - _sideEndY * _sideBeginX) / _l;
      }
    }
    if (shapeA instanceof PolygonCollider && shapeB instanceof CircleCollider || shapeB instanceof PolygonCollider && shapeA instanceof CircleCollider) {
      const worldPoint = txA.apply(localPoint);
      if (contact.info.side) {
        return contact.info.side.distanceToPoint(worldPoint, true);
      }
    }
    if (shapeA instanceof EdgeCollider && shapeB instanceof PolygonCollider || shapeB instanceof EdgeCollider && shapeA instanceof PolygonCollider) {
      let worldPoint;
      if (contact.info.collider === shapeA) {
        worldPoint = txB.apply(localPoint);
      } else {
        worldPoint = txA.apply(localPoint);
      }
      if (contact.info.side) {
        return contact.info.side.distanceToPoint(worldPoint, true);
      }
    }
    if (shapeA instanceof CircleCollider && shapeB instanceof EdgeCollider || shapeB instanceof CircleCollider && shapeA instanceof EdgeCollider) {
      const worldPoint = txB.apply(localPoint);
      let circlePoint;
      if (shapeA instanceof CircleCollider) {
        circlePoint = shapeA.getFurthestPoint(contact.normal);
      }
      const dist = worldPoint.distance(circlePoint);
      if (contact.info.side) {
        return dist > 0 ? -dist : 0;
      }
    }
    return 0;
  }
};
export {
  CollisionJumpTable
};

import { LineSegment } from "../../math/line-segment.js";
import { Vector } from "../../math/vector.js";
import { Ray } from "../../math/ray.js";
import { clamp } from "../../math/util.js";
function ClosestLine(line1, line2) {
  const EPSILON = 1e-9;
  const line1Dir = line1.dir();
  const line2Dir = line2.dir();
  const d1Squared = line1Dir.dot(line1Dir);
  const d2Squared = line2Dir.dot(line2Dir);
  if (d1Squared < EPSILON && d2Squared < EPSILON) {
    return new LineSegment(line1.begin, line2.begin);
  }
  if (d1Squared < EPSILON) {
    const t2 = clamp(line2Dir.dot(line1.begin.sub(line2.begin)) / d2Squared, 0, 1);
    const closestPoint = line2.begin.add(line2Dir.scale(t2));
    return new LineSegment(line1.begin, closestPoint);
  }
  if (d2Squared < EPSILON) {
    const t2 = clamp(line1Dir.dot(line2.begin.sub(line1.begin)) / d1Squared, 0, 1);
    const closestPoint = line1.begin.add(line1Dir.scale(t2));
    return new LineSegment(closestPoint, line2.begin);
  }
  const r = line1.begin.sub(line2.begin);
  const a = d1Squared;
  const e = d2Squared;
  const f = line2Dir.dot(r);
  const denom = a * e - Math.pow(line1Dir.dot(line2Dir), 2);
  let s = 0;
  let t = 0;
  if (Math.abs(denom) > EPSILON) {
    s = clamp((line1Dir.dot(line2Dir) * f - e * line1Dir.dot(r)) / denom, 0, 1);
  } else {
    s = clamp(line1Dir.dot(r) / a, 0, 1);
  }
  if (Math.abs(e) > EPSILON) {
    const b = line1Dir.dot(line2Dir);
    const c = line1Dir.dot(r);
    const tNumerator = b * s + f;
    if (tNumerator < 0) {
      t = 0;
      s = clamp(-c / a, 0, 1);
    } else if (tNumerator > e) {
      t = 1;
      s = clamp((b - c) / a, 0, 1);
    } else {
      t = tNumerator / e;
    }
  } else {
    t = 0;
  }
  const closestPointOnLine1 = line1.begin.add(line1Dir.scale(s));
  const closestPointOnLine2 = line2.begin.add(line2Dir.scale(t));
  return new LineSegment(closestPointOnLine1, closestPointOnLine2);
}
const ClosestLineJumpTable = {
  PolygonPolygonClosestLine(polygonA, polygonB) {
    const aSides = polygonA.getSides();
    const bSides = polygonB.getSides();
    let minDistance = Number.MAX_VALUE;
    let closestLine = null;
    for (let i = 0; i < aSides.length; i++) {
      for (let j = 0; j < bSides.length; j++) {
        const line = ClosestLine(aSides[i], bSides[j]);
        const distance = line.getLength();
        if (distance < minDistance) {
          minDistance = distance;
          closestLine = line;
        }
      }
    }
    return closestLine;
  },
  PolygonEdgeClosestLine(polygon, edge) {
    const otherWorldPos = edge.worldPos;
    const otherDirection = otherWorldPos.sub(polygon.worldPos);
    const rayTowardsOther = new Ray(polygon.worldPos, otherDirection);
    const thisPoint = polygon.rayCast(rayTowardsOther).point.add(rayTowardsOther.dir.scale(0.1));
    const thisFace = polygon.getClosestFace(thisPoint);
    const edgeLine = edge.asLine();
    return ClosestLine(thisFace.face, edgeLine);
  },
  PolygonCircleClosestLine(polygon, circle) {
    const otherWorldPos = circle.worldPos;
    const otherDirection = otherWorldPos.sub(polygon.worldPos);
    const rayTowardsOther = new Ray(polygon.worldPos, otherDirection.normalize());
    const thisPoint = polygon.rayCast(rayTowardsOther).point.add(rayTowardsOther.dir.scale(0.1));
    const thisFace = polygon.getClosestFace(thisPoint);
    const p0 = thisFace.face.begin;
    const u = thisFace.face.getEdge();
    let t = (u.x * (otherWorldPos.x - p0.x) + u.y * (otherWorldPos.y - p0.y)) / (u.x * u.x + u.y * u.y);
    if (t > 1) {
      t = 1;
    } else if (t < 0) {
      t = 0;
    }
    const d = Math.sqrt(Math.pow(p0.x + u.x * t - otherWorldPos.x, 2) + Math.pow(p0.y + u.y * t - otherWorldPos.y, 2)) - circle.radius;
    const circlex = (p0.x + u.x * t - otherWorldPos.x) * circle.radius / (circle.radius + d);
    const circley = (p0.y + u.y * t - otherWorldPos.y) * circle.radius / (circle.radius + d);
    return new LineSegment(u.scale(t).add(p0), new Vector(otherWorldPos.x + circlex, otherWorldPos.y + circley));
  },
  CircleCircleClosestLine(circleA, circleB) {
    const otherWorldPos = circleB.worldPos;
    const otherDirection = otherWorldPos.sub(circleA.worldPos);
    const thisWorldPos = circleA.worldPos;
    const thisDirection = thisWorldPos.sub(circleB.worldPos);
    const rayTowardsOther = new Ray(circleA.worldPos, otherDirection);
    const rayTowardsThis = new Ray(circleB.worldPos, thisDirection);
    const thisPoint = circleA.rayCast(rayTowardsOther);
    const otherPoint = circleB.rayCast(rayTowardsThis);
    return new LineSegment(thisPoint.point, otherPoint.point);
  },
  CircleEdgeClosestLine(circle, edge) {
    const circleWorldPos = circle.worldPos;
    const edgeLine = edge.asLine();
    const edgeStart = edgeLine.begin;
    const edgeVector = edgeLine.getEdge();
    const p0 = edgeStart;
    const u = edgeVector;
    let t = (u.x * (circleWorldPos.x - p0.x) + u.y * (circleWorldPos.y - p0.y)) / (u.x * u.x + u.y * u.y);
    if (t > 1) {
      t = 1;
    } else if (t < 0) {
      t = 0;
    }
    const d = Math.sqrt(Math.pow(p0.x + u.x * t - circleWorldPos.x, 2) + Math.pow(p0.y + u.y * t - circleWorldPos.y, 2)) - circle.radius;
    const circlex = (p0.x + u.x * t - circleWorldPos.x) * circle.radius / (circle.radius + d);
    const circley = (p0.y + u.y * t - circleWorldPos.y) * circle.radius / (circle.radius + d);
    return new LineSegment(u.scale(t).add(p0), new Vector(circleWorldPos.x + circlex, circleWorldPos.y + circley));
  },
  EdgeEdgeClosestLine(edgeA, edgeB) {
    const edgeLineA = edgeA.asLine();
    const edgeLineB = edgeB.asLine();
    return ClosestLine(edgeLineA, edgeLineB);
  }
};
export {
  ClosestLineJumpTable
};

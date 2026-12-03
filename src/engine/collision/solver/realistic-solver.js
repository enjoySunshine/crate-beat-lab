import { CollisionPostSolveEvent, CollisionPreSolveEvent, PostCollisionEvent, PreCollisionEvent } from "../../events.js";
import { clamp } from "../../math/util.js";
import { vec } from "../../math/vector.js";
import { CollisionType } from "../collision-type.js";
import { ContactConstraintPoint } from "./contact-constraint-point.js";
import { Side } from "../side.js";
import { DegreeOfFreedom } from "../body-component.js";
import { CollisionJumpTable } from "../colliders/collision-jump-table.js";
import { Pair } from "../detection/pair.js";
import { ContactSolveBias, HorizontalFirst, None, VerticalFirst } from "./contact-bias.js";
class RealisticSolver {
  constructor(config) {
    this.config = config;
    this.directionMap = /* @__PURE__ */ new Map();
    this.distanceMap = /* @__PURE__ */ new Map();
    this._currentContactIds = /* @__PURE__ */ new Set();
    this.lastFrameContacts = /* @__PURE__ */ new Map();
    // map contact id to contact points
    this.idToContactConstraint = /* @__PURE__ */ new Map();
  }
  getContactConstraints(id) {
    return this.idToContactConstraint.get(id) ?? [];
  }
  /**
   * Solve the contacts for one physics (sub)step
   * @param contacts
   * @param _duration length of the step in ms, unused but kept so `substep`/`substepCount` line up positionally with
   * the {@apilink CollisionSolver} interface
   * @param substep index of the substep within the frame, collision events are emitted on the first and last substep only
   * @param substepCount total substeps in the frame
   */
  solve(contacts, _duration, substep = 0, substepCount = 1) {
    this.preSolve(contacts, substep);
    contacts = contacts.filter((c) => !c.isCanceled && !Pair.isDormant(c.bodyA, c.bodyB));
    let bias;
    switch (this.config.contactSolveBias) {
      case ContactSolveBias.HorizontalFirst: {
        bias = HorizontalFirst;
        break;
      }
      case ContactSolveBias.VerticalFirst: {
        bias = VerticalFirst;
        break;
      }
      default: {
        bias = None;
      }
    }
    contacts.sort((a, b) => {
      const aDir = this.directionMap.get(a.id);
      const bDir = this.directionMap.get(b.id);
      const aDist = this.distanceMap.get(a.id);
      const bDist = this.distanceMap.get(b.id);
      return bias[aDir] - bias[bDir] || aDist - bDist;
    });
    this.solveVelocity(contacts);
    this.solvePosition(contacts);
    const emitEventsLastSubstep = substep === substepCount - 1;
    this.postSolve(contacts, emitEventsLastSubstep);
    return contacts;
  }
  /**
   * Prepares the contact constraints (effective masses, lever arms, restitution targets) and warm starts them
   * @param contacts
   * @param substep index of the substep within the frame, `precollision`/`beforecollisionresolve` are only emitted on the first
   */
  preSolve(contacts, substep = 0) {
    const epsilon = 1e-4;
    const emitEventsOnFirstSubstep = substep === 0;
    this.distanceMap.clear();
    this.directionMap.clear();
    for (let i = 0; i < contacts.length; i++) {
      const contact = contacts[i];
      if (Pair.isDormant(contact.bodyA, contact.bodyB)) {
        continue;
      }
      if (Math.abs(contact.mtv.x) < epsilon && Math.abs(contact.mtv.y) < epsilon) {
        contact.cancel();
        continue;
      }
      const side = Side.fromDirection(contact.mtv);
      const distance = Math.abs(contact?.info?.separation || 0);
      this.distanceMap.set(contact.id, distance);
      this.directionMap.set(contact.id, side === Side.Left || side === Side.Right ? "horizontal" : "vertical");
      if (emitEventsOnFirstSubstep) {
        contact.colliderA.events.emit(
          "precollision",
          new PreCollisionEvent(contact.colliderA, contact.colliderB, side, contact.mtv, contact)
        );
        contact.colliderA.events.emit(
          "beforecollisionresolve",
          new CollisionPreSolveEvent(contact.colliderA, contact.colliderB, side, contact.mtv, contact)
        );
        contact.colliderB.events.emit(
          "precollision",
          new PreCollisionEvent(contact.colliderB, contact.colliderA, Side.getOpposite(side), contact.mtv.negate(), contact)
        );
        contact.colliderB.events.emit(
          "beforecollisionresolve",
          new CollisionPreSolveEvent(contact.colliderB, contact.colliderA, Side.getOpposite(side), contact.mtv.negate(), contact)
        );
      }
    }
    const currentIds = this._currentContactIds;
    currentIds.clear();
    for (let i = 0; i < contacts.length; i++) {
      const contact = contacts[i];
      currentIds.add(contact.id);
      const bodyA = contact.bodyA;
      const bodyB = contact.bodyB;
      if (Pair.isDormant(bodyA, bodyB)) {
        continue;
      }
      const contactPoints = this.idToContactConstraint.get(contact.id) ?? [];
      if (bodyA && bodyB && !bodyA.isSleeping && !bodyB.isSleeping) {
        const colliderA = contact.colliderA;
        const colliderB = contact.colliderB;
        const normal = contact.normal;
        const tangent = contact.tangent;
        const nX = normal._x;
        const nY = normal._y;
        const tX = tangent._x;
        const tY = tangent._y;
        const centerA = colliderA.center;
        const centerB = colliderB.center;
        const cAX = centerA._x;
        const cAY = centerA._y;
        const cBX = centerB._x;
        const cBY = centerB._y;
        const invMassA = bodyA.inverseMass;
        const invMassB = bodyB.inverseMass;
        const invInertiaA = bodyA.inverseInertia;
        const invInertiaB = bodyB.inverseInertia;
        const velA = bodyA.vel;
        const velB = bodyB.vel;
        const wA = bodyA.angularVelocity;
        const wB = bodyB.angularVelocity;
        const restitution = bodyA.bounciness > bodyB.bounciness ? bodyA.bounciness : bodyB.bounciness;
        let pointIndex = 0;
        for (let j = 0; j < contact.points.length; j++) {
          const point = contact.points[j];
          let constraint = contactPoints[pointIndex];
          if (constraint && constraint.point.squareDistance(point) < 4) {
            constraint.point = point;
            constraint.local = contact.localPoints[j];
            constraint.contact = contact;
          } else {
            constraint = contactPoints[pointIndex] = new ContactConstraintPoint(point, contact.localPoints[j], contact);
          }
          const p = point;
          const rAX = p._x - cAX;
          const rAY = p._y - cAY;
          const rBX = p._x - cBX;
          const rBY = p._y - cBY;
          constraint.aToContact.setTo(rAX, rAY);
          constraint.bToContact.setTo(rBX, rBY);
          const rAN = rAX * nY - rAY * nX;
          const rBN = rBX * nY - rBY * nX;
          constraint.normalMass = 1 / (invMassA + invMassB + invInertiaA * rAN * rAN + invInertiaB * rBN * rBN);
          const rAT = rAX * tY - rAY * tX;
          const rBT = rBX * tY - rBY * tX;
          constraint.tangentMass = 1 / (invMassA + invMassB + invInertiaA * rAT * rAT + invInertiaB * rBT * rBT);
          const relX = velB._x - wB * rBY - (velA._x - wA * rAY);
          const relY = velB._y + wB * rBX - (velA._y + wA * rAX);
          const relativeNormalVelocity = relX * nX + relY * nY;
          constraint.originalVelocityAndRestitution = relativeNormalVelocity < -0.1 ? -restitution * relativeNormalVelocity : 0;
          pointIndex++;
        }
        contactPoints.length = pointIndex;
      }
      this.idToContactConstraint.set(contact.id, contactPoints);
    }
    for (const id of this.idToContactConstraint.keys()) {
      if (!currentIds.has(id)) {
        this.idToContactConstraint.delete(id);
      }
    }
    if (this.config.warmStart) {
      this.warmStart(contacts);
    } else {
      for (let i = 0; i < contacts.length; i++) {
        const contact = contacts[i];
        const contactPoints = this.getContactConstraints(contact.id);
        for (const point of contactPoints) {
          point.normalImpulse = 0;
          point.tangentImpulse = 0;
        }
      }
    }
  }
  /**
   * @param contacts
   * @param emitEvents whether `postcollision`/`aftercollisionresolve` fire, only the last substep of a frame does
   */
  postSolve(contacts, emitEvents = true) {
    if (!emitEvents) {
      return;
    }
    for (let i = 0; i < contacts.length; i++) {
      const contact = contacts[i];
      const bodyA = contact.bodyA;
      const bodyB = contact.bodyB;
      if (bodyA && bodyB) {
        if (bodyA.collisionType === CollisionType.Passive || bodyB.collisionType === CollisionType.Passive) {
          continue;
        }
      }
      const side = Side.fromDirection(contact.mtv);
      contact.colliderA.events.emit(
        "postcollision",
        new PostCollisionEvent(contact.colliderA, contact.colliderB, side, contact.mtv, contact)
      );
      contact.colliderA.events.emit(
        "aftercollisionresolve",
        new CollisionPostSolveEvent(contact.colliderA, contact.colliderB, side, contact.mtv, contact)
      );
      contact.colliderB.events.emit(
        "postcollision",
        new PostCollisionEvent(contact.colliderB, contact.colliderA, Side.getOpposite(side), contact.mtv.negate(), contact)
      );
      contact.colliderB.events.emit(
        "aftercollisionresolve",
        new CollisionPostSolveEvent(contact.colliderB, contact.colliderA, Side.getOpposite(side), contact.mtv.negate(), contact)
      );
    }
    this.lastFrameContacts.clear();
    for (let i = 0; i < contacts.length; i++) {
      const c = contacts[i];
      this.lastFrameContacts.set(c.id, c);
    }
  }
  /**
   * Warm up body's based on previous frame contact points
   * @param contacts
   */
  warmStart(contacts) {
    const warm = this.config.warmStart;
    for (let i = 0; i < contacts.length; i++) {
      const contact = contacts[i];
      const bodyA = contact.bodyA;
      const bodyB = contact.bodyB;
      if (!bodyA || !bodyB || bodyA.isSleeping || bodyB.isSleeping) {
        continue;
      }
      const contactPoints = this.idToContactConstraint.get(contact.id);
      if (!contactPoints) {
        continue;
      }
      const normal = contact.normal;
      const tangent = contact.tangent;
      for (let j = 0; j < contactPoints.length; j++) {
        const point = contactPoints[j];
        if (warm) {
          const impulseX = normal._x * point.normalImpulse + tangent._x * point.tangentImpulse;
          const impulseY = normal._y * point.normalImpulse + tangent._y * point.tangentImpulse;
          const rA = point.aToContact;
          const rB = point.bToContact;
          bodyA.applyImpulseAtOffset(rA._x, rA._y, -impulseX, -impulseY);
          bodyB.applyImpulseAtOffset(rB._x, rB._y, impulseX, impulseY);
        } else {
          point.normalImpulse = 0;
          point.tangentImpulse = 0;
        }
      }
    }
  }
  /**
   * Iteratively solve the position overlap constraint
   * @param contacts
   */
  solvePosition(contacts) {
    const steeringConstant = this.config.steeringFactor;
    const slop = this.config.slop;
    for (let i = 0; i < this.config.positionIterations; i++) {
      for (let j = 0; j < contacts.length; j++) {
        const contact = contacts[j];
        const bodyA = contact.bodyA;
        const bodyB = contact.bodyB;
        if (!bodyA || !bodyB || bodyA.isSleeping || bodyB.isSleeping) {
          continue;
        }
        if (bodyA.collisionType === CollisionType.Passive || bodyB.collisionType === CollisionType.Passive) {
          continue;
        }
        const constraints = this.idToContactConstraint.get(contact.id);
        if (!constraints) {
          continue;
        }
        const normal = contact.normal;
        for (let k = 0; k < constraints.length; k++) {
          const point = constraints[k];
          const separation = CollisionJumpTable.FindContactSeparation(contact, point.local);
          const steeringForce = clamp(steeringConstant * (separation + slop), this.config.maxPositionCorrection, 0);
          if (steeringForce === 0) {
            continue;
          }
          const impulse = -steeringForce * point.normalMass;
          const impulseX = normal._x * impulse;
          const impulseY = normal._y * impulse;
          if (bodyA.collisionType === CollisionType.Active) {
            this._applyPositionCorrection(bodyA, point.aToContact, -impulseX, -impulseY);
          }
          if (bodyB.collisionType === CollisionType.Active) {
            this._applyPositionCorrection(bodyB, point.bToContact, impulseX, impulseY);
          }
        }
      }
    }
  }
  /**
   * Moves and rotates a body by a pseudo impulse applied at a lever arm from its center, honoring the limited degrees of freedom
   */
  _applyPositionCorrection(body, offset, impulseX, impulseY) {
    const dof = body.limitDegreeOfFreedom;
    const inverseMass = body.inverseMass;
    let dx = impulseX * inverseMass;
    let dy = impulseY * inverseMass;
    if (dof.length > 0) {
      if (dof.includes(DegreeOfFreedom.X)) {
        dx = 0;
      }
      if (dof.includes(DegreeOfFreedom.Y)) {
        dy = 0;
      }
    }
    const transform = body.transform.get();
    if (transform.parent) {
      body.globalPos = body.globalPos.add(vec(dx, dy));
    } else {
      const pos = transform.pos;
      pos.x += dx;
      pos.y += dy;
    }
    if (!dof.includes(DegreeOfFreedom.Rotation)) {
      const r = offset;
      const deltaRotation = body.inverseInertia * (r._x * impulseY - r._y * impulseX);
      if (transform.parent) {
        body.rotation += deltaRotation;
      } else {
        transform.rotation += deltaRotation;
      }
    }
  }
  solveVelocity(contacts) {
    for (let i = 0; i < this.config.velocityIterations; i++) {
      for (let j = 0; j < contacts.length; j++) {
        const contact = contacts[j];
        const bodyA = contact.bodyA;
        const bodyB = contact.bodyB;
        if (!bodyA || !bodyB || bodyA.isSleeping || bodyB.isSleeping) {
          continue;
        }
        if (bodyA.collisionType === CollisionType.Passive || bodyB.collisionType === CollisionType.Passive) {
          continue;
        }
        const constraints = this.idToContactConstraint.get(contact.id);
        if (!constraints || constraints.length === 0) {
          continue;
        }
        const friction = Math.min(bodyA.friction, bodyB.friction);
        const normal = contact.normal;
        const tangent = contact.tangent;
        const nX = normal._x;
        const nY = normal._y;
        const tX = tangent._x;
        const tY = tangent._y;
        const velA = bodyA.vel;
        const velB = bodyB.vel;
        for (let k = 0; k < constraints.length; k++) {
          const point = constraints[k];
          const rA = point.aToContact;
          const rB = point.bToContact;
          const wA = bodyA.angularVelocity;
          const wB = bodyB.angularVelocity;
          const relX = velB._x - wB * rB._y - (velA._x - wA * rA._y);
          const relY = velB._y + wB * rB._x - (velA._y + wA * rA._x);
          const tangentVelocity = -(relX * tX + relY * tY);
          let impulseDelta = tangentVelocity * point.tangentMass;
          const maxFriction = friction * point.normalImpulse;
          const newImpulse = clamp(point.tangentImpulse + impulseDelta, -maxFriction, maxFriction);
          impulseDelta = newImpulse - point.tangentImpulse;
          point.tangentImpulse = newImpulse;
          const impulseX = tX * impulseDelta;
          const impulseY = tY * impulseDelta;
          bodyA.applyImpulseAtOffset(rA._x, rA._y, -impulseX, -impulseY);
          bodyB.applyImpulseAtOffset(rB._x, rB._y, impulseX, impulseY);
        }
        for (let k = 0; k < constraints.length; k++) {
          const point = constraints[k];
          const rA = point.aToContact;
          const rB = point.bToContact;
          const wA = bodyA.angularVelocity;
          const wB = bodyB.angularVelocity;
          const relX = velB._x - wB * rB._y - (velA._x - wA * rA._y);
          const relY = velB._y + wB * rB._x - (velA._y + wA * rA._x);
          const normalVelocity = relX * nX + relY * nY;
          let impulseDelta = -point.normalMass * (normalVelocity - point.originalVelocityAndRestitution);
          const newImpulse = Math.max(point.normalImpulse + impulseDelta, 0);
          impulseDelta = newImpulse - point.normalImpulse;
          point.normalImpulse = newImpulse;
          const impulseX = nX * impulseDelta;
          const impulseY = nY * impulseDelta;
          bodyA.applyImpulseAtOffset(rA._x, rA._y, -impulseX, -impulseY);
          bodyB.applyImpulseAtOffset(rB._x, rB._y, impulseX, impulseY);
        }
      }
    }
  }
}
export {
  RealisticSolver
};

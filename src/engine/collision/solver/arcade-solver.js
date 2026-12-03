import { PostCollisionEvent, PreCollisionEvent } from "../../events.js";
import { CollisionType } from "../collision-type.js";
import { Side } from "../side.js";
import { BodyComponent } from "../body-component.js";
import { ContactSolveBias, HorizontalFirst, None, VerticalFirst } from "./contact-bias.js";
class ArcadeSolver {
  constructor(config) {
    this.config = config;
    this.directionMap = /* @__PURE__ */ new Map();
    this.distanceMap = /* @__PURE__ */ new Map();
    this._compositeContactsIds = /* @__PURE__ */ new Set();
  }
  solve(contacts) {
    this.preSolve(contacts);
    contacts = contacts.filter((c) => !c.isCanceled);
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
    for (const contact of contacts) {
      this.solvePosition(contact);
      this.solveVelocity(contact);
    }
    this.postSolve(contacts);
    return contacts;
  }
  preSolve(contacts) {
    const epsilon = 1e-4;
    for (let i = 0; i < contacts.length; i++) {
      const contact = contacts[i];
      const index = contact.id.indexOf("|");
      if (index > 0) {
        const compositeId = contact.id.substring(index + 1);
        if (this._compositeContactsIds.has(compositeId)) {
          contact.cancel();
          continue;
        }
        this._compositeContactsIds.add(compositeId);
      }
      if (Math.abs(contact.mtv.x) < epsilon && Math.abs(contact.mtv.y) < epsilon) {
        contact.cancel();
        continue;
      }
      const side = Side.fromDirection(contact.mtv);
      const mtv = contact.mtv.negate();
      const distance = Math.abs(contact.info.separation);
      this.distanceMap.set(contact.id, distance);
      this.directionMap.set(contact.id, side === Side.Left || side === Side.Right ? "horizontal" : "vertical");
      contact.colliderA.events.emit("precollision", new PreCollisionEvent(contact.colliderA, contact.colliderB, side, mtv, contact));
      contact.colliderB.events.emit(
        "precollision",
        new PreCollisionEvent(contact.colliderB, contact.colliderA, Side.getOpposite(side), mtv.negate(), contact)
      );
    }
    this._compositeContactsIds.clear();
  }
  postSolve(contacts) {
    for (let i = 0; i < contacts.length; i++) {
      const contact = contacts[i];
      if (contact.isCanceled) {
        continue;
      }
      const colliderA = contact.colliderA;
      const colliderB = contact.colliderB;
      const bodyA = colliderA.owner?.get(BodyComponent);
      const bodyB = colliderB.owner?.get(BodyComponent);
      if (bodyA && bodyB) {
        if (bodyA.collisionType === CollisionType.Passive || bodyB.collisionType === CollisionType.Passive) {
          continue;
        }
      }
      const side = Side.fromDirection(contact.mtv);
      const mtv = contact.mtv.negate();
      contact.colliderA.events.emit("postcollision", new PostCollisionEvent(contact.colliderA, contact.colliderB, side, mtv, contact));
      contact.colliderB.events.emit(
        "postcollision",
        new PostCollisionEvent(contact.colliderB, contact.colliderA, Side.getOpposite(side), mtv.negate(), contact)
      );
    }
  }
  solvePosition(contact) {
    const epsilon = 1e-4;
    if (!contact.colliderA.bounds.overlaps(contact.colliderB.bounds, epsilon)) {
      contact.cancel();
      return;
    }
    if (Math.abs(contact.mtv.x) < epsilon && Math.abs(contact.mtv.y) < epsilon) {
      contact.cancel();
      return;
    }
    let mtv = contact.mtv;
    const colliderA = contact.colliderA;
    const colliderB = contact.colliderB;
    const bodyA = colliderA.owner?.get(BodyComponent);
    const bodyB = colliderB.owner?.get(BodyComponent);
    if (bodyA && bodyB) {
      if (bodyA.collisionType === CollisionType.Passive || bodyB.collisionType === CollisionType.Passive) {
        return;
      }
      if (bodyA.collisionType === CollisionType.Active && bodyB.collisionType === CollisionType.Active) {
        mtv = mtv.scale(0.5);
      }
      if (bodyA.collisionType === CollisionType.Active) {
        bodyA.globalPos.x -= mtv.x;
        bodyA.globalPos.y -= mtv.y;
        colliderA.update(bodyA.transform.get());
      }
      if (bodyB.collisionType === CollisionType.Active) {
        bodyB.globalPos.x += mtv.x;
        bodyB.globalPos.y += mtv.y;
        colliderB.update(bodyB.transform.get());
      }
    }
  }
  solveVelocity(contact) {
    if (contact.isCanceled) {
      return;
    }
    const colliderA = contact.colliderA;
    const colliderB = contact.colliderB;
    const bodyA = colliderA.owner?.get(BodyComponent);
    const bodyB = colliderB.owner?.get(BodyComponent);
    if (bodyA && bodyB) {
      if (bodyA.collisionType === CollisionType.Passive || bodyB.collisionType === CollisionType.Passive) {
        return;
      }
      const normal = contact.normal;
      const opposite = normal.negate();
      if (bodyA.collisionType === CollisionType.Active) {
        if (bodyA.vel.normalize().dot(opposite) < 0) {
          const velAdj = normal.scale(normal.dot(bodyA.vel.negate()));
          bodyA.vel = bodyA.vel.add(velAdj);
        }
      }
      if (bodyB.collisionType === CollisionType.Active) {
        if (bodyB.vel.normalize().dot(normal) < 0) {
          const velAdj = opposite.scale(opposite.dot(bodyB.vel.negate()));
          bodyB.vel = bodyB.vel.add(velAdj);
        }
      }
    }
  }
}
export {
  ArcadeSolver
};

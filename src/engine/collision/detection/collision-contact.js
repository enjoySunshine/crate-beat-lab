import { Pair } from "./pair.js";
import { cloneSeparationInfo } from "../colliders/separating-axis.js";
import { BodyComponent } from "../body-component.js";
class CollisionContact {
  constructor(colliderA, colliderB, mtv, normal, tangent, points, localPoints, info) {
    this._canceled = false;
    this.bodyA = null;
    this.bodyB = null;
    this._persisted = false;
    this.colliderA = colliderA;
    this.colliderB = colliderB;
    this.mtv = mtv;
    this.normal = normal;
    this.tangent = tangent;
    this.points = points;
    this.localPoints = localPoints;
    this.info = info;
    this.id = Pair.calculatePairHash(colliderA.id, colliderB.id);
    if (colliderA.composite || colliderB.composite) {
      const colliderAId = colliderA.composite?.compositeStrategy === "separate" ? colliderA.id : colliderA.composite?.id ?? colliderA.id;
      const colliderBId = colliderB.composite?.compositeStrategy === "separate" ? colliderB.id : colliderB.composite?.id ?? colliderB.id;
      this.id += "|" + Pair.calculatePairHash(colliderAId, colliderBId);
    }
    if (this.colliderA.owner) {
      this.bodyA = this.colliderA.owner.get(BodyComponent);
    }
    if (this.colliderB.owner) {
      this.bodyB = this.colliderB.owner.get(BodyComponent);
    }
  }
  /**
   * Takes ownership of the pooled narrowphase data so this contact can be carried across frames without being
   * detected again, used for contacts between bodies that can't move (asleep, or asleep against fixed geometry)
   */
  persist() {
    if (this._persisted) {
      return;
    }
    this._persisted = true;
    if (this.info) {
      this.info = cloneSeparationInfo(this.info);
    }
  }
  get isCanceled() {
    return this._canceled;
  }
  cancel() {
    this._canceled = true;
  }
  /**
   * Biases the contact so that the given collider is colliderA
   */
  bias(collider) {
    if (collider !== this.colliderA && collider !== this.colliderB) {
      throw new Error("Collider must be either colliderA or colliderB from this contact");
    }
    if (collider === this.colliderA) {
      return this;
    }
    const colliderA = this.colliderA;
    const colliderB = this.colliderB;
    this.colliderB = colliderA;
    this.colliderA = colliderB;
    this.mtv = this.mtv.negate();
    this.normal = this.normal.negate();
    this.tangent = this.tangent.negate();
    return this;
  }
}
export {
  CollisionContact
};

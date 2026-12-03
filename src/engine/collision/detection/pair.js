import { CollisionType } from "../collision-type.js";
import { BodyComponent } from "../body-component.js";
class Pair {
  constructor(colliderA, colliderB) {
    this.colliderA = colliderA;
    this.colliderB = colliderB;
    this.id = Pair.calculatePairHash(colliderA.id, colliderB.id);
  }
  /**
   * Returns whether a it is allowed for 2 colliders in a Pair to collide
   * @param colliderA
   * @param colliderB
   */
  static canCollide(colliderA, colliderB) {
    if (colliderA.id === colliderB.id) {
      return false;
    }
    if (colliderA.owner && colliderB.owner && colliderA.owner.id === colliderB.owner.id) {
      return false;
    }
    if (colliderA.localBounds.hasZeroDimensions || colliderB.localBounds.hasZeroDimensions) {
      return false;
    }
    const bodyA = colliderA?.owner?.get(BodyComponent);
    const bodyB = colliderB?.owner?.get(BodyComponent);
    if (!bodyA || !bodyB) {
      return false;
    }
    if (!bodyA.group.canCollide(bodyB.group)) {
      return false;
    }
    if (bodyA.collisionType === CollisionType.Fixed && bodyB.collisionType === CollisionType.Fixed) {
      return false;
    }
    if (bodyB.collisionType === CollisionType.PreventCollision || bodyA.collisionType === CollisionType.PreventCollision) {
      return false;
    }
    if (!bodyA.isActive || !bodyB.isActive) {
      return false;
    }
    if (Pair.isDormant(bodyA, bodyB)) {
      return false;
    }
    return true;
  }
  /**
   * A pair is dormant when neither body can move: both are asleep, or one is asleep against a
   * {@apilink CollisionType.Fixed} body. Dormant pairs need no collision detection, the collision system
   * carries their last contact over unchanged until one of them wakes.
   * @param bodyA
   * @param bodyB
   */
  static isDormant(bodyA, bodyB) {
    if (!bodyA || !bodyB) {
      return false;
    }
    const aSleeping = bodyA.isSleeping;
    const bSleeping = bodyB.isSleeping;
    if (aSleeping && bSleeping) {
      return true;
    }
    if (aSleeping && bodyB.collisionType === CollisionType.Fixed) {
      return true;
    }
    if (bSleeping && bodyA.collisionType === CollisionType.Fixed) {
      return true;
    }
    return false;
  }
  /**
   * Returns whether or not it is possible for the pairs to collide
   */
  get canCollide() {
    const colliderA = this.colliderA;
    const colliderB = this.colliderB;
    return Pair.canCollide(colliderA, colliderB);
  }
  /**
   * Runs the collision intersection logic on the members of this pair
   */
  collide() {
    return this.colliderA.collide(this.colliderB);
  }
  /**
   * Check if the collider is part of the pair
   * @param collider
   */
  hasCollider(collider) {
    return collider === this.colliderA || collider === this.colliderB;
  }
  /**
   * Calculates the unique pair hash id for this collision pair (owning id)
   */
  static calculatePairHash(idA, idB) {
    if (idA.value < idB.value) {
      return `#${idA.value}+${idB.value}`;
    } else {
      return `#${idB.value}+${idA.value}`;
    }
  }
}
export {
  Pair
};

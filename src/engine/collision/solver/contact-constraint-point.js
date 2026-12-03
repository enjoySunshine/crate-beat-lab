import { Vector } from "../../math/vector.js";
class ContactConstraintPoint {
  constructor(point, local, contact) {
    this.point = point;
    this.local = local;
    this.contact = contact;
    /**
     * Impulse accumulated over time in normal direction
     */
    this.normalImpulse = 0;
    /**
     * Impulse accumulated over time in the tangent direction
     */
    this.tangentImpulse = 0;
    /**
     * Effective mass seen in the normal direction
     */
    this.normalMass = 0;
    /**
     * Effective mass seen in the tangent direction
     */
    this.tangentMass = 0;
    /**
     * Direction from center of mass of bodyA to contact point
     */
    this.aToContact = new Vector(0, 0);
    /**
     * Direction from center of mass of bodyB to contact point
     */
    this.bToContact = new Vector(0, 0);
    /**
     * Original contact velocity combined with bounciness
     */
    this.originalVelocityAndRestitution = 0;
    this.update();
  }
  /**
   * Updates the contact information
   */
  update() {
    const bodyA = this.contact.bodyA;
    const colliderA = this.contact.colliderA;
    const bodyB = this.contact.bodyB;
    const colliderB = this.contact.colliderB;
    if (bodyA && bodyB) {
      const normal = this.contact.normal;
      const tangent = this.contact.tangent;
      this.aToContact = this.point.sub(colliderA.center);
      this.bToContact = this.point.sub(colliderB.center);
      const aToContactNormal = this.aToContact.cross(normal);
      const bToContactNormal = this.bToContact.cross(normal);
      this.normalMass = bodyA.inverseMass + bodyB.inverseMass + bodyA.inverseInertia * aToContactNormal * aToContactNormal + bodyB.inverseInertia * bToContactNormal * bToContactNormal;
      const aToContactTangent = this.aToContact.cross(tangent);
      const bToContactTangent = this.bToContact.cross(tangent);
      this.tangentMass = bodyA.inverseMass + bodyB.inverseMass + bodyA.inverseInertia * aToContactTangent * aToContactTangent + bodyB.inverseInertia * bToContactTangent * bToContactTangent;
    }
    return this;
  }
  /**
   * Returns the relative velocity between bodyA and bodyB
   */
  getRelativeVelocity() {
    const bodyA = this.contact.bodyA;
    const bodyB = this.contact.bodyB;
    if (bodyA && bodyB) {
      const velA = bodyA.vel.add(Vector.cross(bodyA.angularVelocity, this.aToContact));
      const velB = bodyB.vel.add(Vector.cross(bodyB.angularVelocity, this.bToContact));
      return velB.sub(velA);
    }
    return Vector.Zero;
  }
}
export {
  ContactConstraintPoint
};

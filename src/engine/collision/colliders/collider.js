import { Vector } from "../../math/vector.js";
import { createId } from "../../id.js";
import { EventEmitter } from "../../event-emitter.js";
const ColliderEvents = {
  PreCollision: "precollision",
  PostCollision: "postcollision",
  CollisionStart: "collisionstart",
  CollisionEnd: "collisionend",
  ContactStart: "contactstart",
  ContactEnd: "contactend",
  BeforeCollisionResolve: "beforecollisionresolve",
  AfterCollisionResolve: "aftercollisionresolve"
};
class Collider {
  constructor() {
    this.id = createId("collider", Collider._ID++);
    /**
     * Composite collider if any this collider is attached to
     *
     * **WARNING** do not tamper with this property
     */
    this.composite = null;
    this.events = new EventEmitter();
    this._worldVersion = 0;
    this.owner = null;
    /**
     * Pixel offset of the collision collider relative to the collider, by default (0, 0) meaning the collider is positioned
     * on top of the collider.
     */
    this.offset = Vector.Zero;
  }
  static {
    this._ID = 0;
  }
  /**
   * Increments whenever this collider's world space geometry changes (owner transform, offset or shape), cheap change
   * detection for spatial data structures
   */
  get worldVersion() {
    return this._worldVersion;
  }
  /**
   * Returns a boolean indicating whether this body collided with
   * or was in stationary contact with
   * the body of the other {@apilink Collider}
   */
  touching(other) {
    const contact = this.collide(other);
    if (contact && contact.length > 0) {
      return true;
    }
    return false;
  }
}
export {
  Collider,
  ColliderEvents
};

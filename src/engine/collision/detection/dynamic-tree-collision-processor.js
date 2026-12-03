import { DynamicTree } from "./dynamic-tree.js";
import { Pair } from "./pair.js";
import { Vector } from "../../math/vector.js";
import { Ray } from "../../math/ray.js";
import { Logger } from "../../util/log.js";
import { CollisionType } from "../collision-type.js";
import { BodyComponent } from "../body-component.js";
import { CompositeCollider } from "../colliders/composite-collider.js";
import { CollisionGroup } from "../group/collision-group.js";
import { BoundingBox } from "../bounding-box.js";
import { createId } from "../../id.js";
class DynamicTreeCollisionProcessor {
  constructor(_config) {
    this._config = _config;
    this._pairs = /* @__PURE__ */ new Set();
    this._collisionPairCache = [];
    this._colliders = [];
    this._dynamicCollisionTree = new DynamicTree(_config.dynamicTree);
  }
  getColliders() {
    return this._colliders;
  }
  query(pointOrBounds) {
    const results = [];
    if (pointOrBounds instanceof BoundingBox) {
      this._dynamicCollisionTree.query(
        {
          id: createId("collider", -1),
          owner: null,
          bounds: pointOrBounds
        },
        (other) => {
          results.push(other);
          return false;
        }
      );
    } else {
      this._dynamicCollisionTree.query(
        {
          id: createId("collider", -1),
          owner: null,
          bounds: new BoundingBox(pointOrBounds.x, pointOrBounds.y, pointOrBounds.x, pointOrBounds.y)
        },
        (other) => {
          results.push(other);
          return false;
        }
      );
    }
    return results;
  }
  rayCast(ray, options) {
    const results = [];
    const maxDistance = options?.maxDistance ?? Infinity;
    const collisionGroup = options?.collisionGroup;
    const collisionMask = !collisionGroup ? options?.collisionMask ?? CollisionGroup.All.category : collisionGroup.category;
    const searchAllColliders = options?.searchAllColliders ?? false;
    this._dynamicCollisionTree.rayCastQuery(ray, maxDistance, (collider) => {
      const owner = collider.owner;
      const maybeBody = owner.get(BodyComponent);
      if (options?.ignoreCollisionGroupAll && maybeBody.group === CollisionGroup.All) {
        return false;
      }
      const canCollide = (collisionMask & maybeBody.group.category) !== 0;
      if (maybeBody?.group && !canCollide) {
        return false;
      }
      const hit = collider.rayCast(ray, maxDistance);
      if (hit) {
        if (options?.filter) {
          if (options.filter(hit)) {
            results.push(hit);
            if (!searchAllColliders) {
              return true;
            }
          }
        } else {
          results.push(hit);
          if (!searchAllColliders) {
            return true;
          }
        }
      }
      return false;
    });
    return results;
  }
  /**
   * Tracks a physics body for collisions
   */
  track(target) {
    if (!target) {
      Logger.getInstance().warn("Cannot track null collider");
      return;
    }
    if (target instanceof CompositeCollider) {
      const colliders = target.getColliders();
      for (const c of colliders) {
        c.owner = target.owner;
        this._colliders.push(c);
        this._dynamicCollisionTree.trackCollider(c);
      }
    } else {
      this._colliders.push(target);
      this._dynamicCollisionTree.trackCollider(target);
    }
  }
  /**
   * Untracks a physics body
   */
  untrack(target) {
    if (!target) {
      Logger.getInstance().warn("Cannot untrack a null collider");
      return;
    }
    if (target instanceof CompositeCollider) {
      const colliders = target.getColliders();
      for (const c of colliders) {
        const index = this._colliders.indexOf(c);
        if (index !== -1) {
          this._colliders.splice(index, 1);
        }
        this._dynamicCollisionTree.untrackCollider(c);
      }
    } else {
      const index = this._colliders.indexOf(target);
      if (index !== -1) {
        this._colliders.splice(index, 1);
      }
      this._dynamicCollisionTree.untrackCollider(target);
    }
  }
  _pairExists(colliderA, colliderB) {
    const hash = Pair.calculatePairHash(colliderA.id, colliderB.id);
    return this._pairs.has(hash);
  }
  /**
   * Detects potential collision pairs in a broadphase approach with the dynamic AABB tree strategy
   */
  broadphase(targets, elapsed, stats) {
    const seconds = elapsed / 1e3;
    const potentialColliders = targets.filter((other) => {
      const body = other.owner?.get(BodyComponent);
      return other.owner?.isActive && body.collisionType !== CollisionType.PreventCollision;
    });
    this._collisionPairCache = [];
    this._pairs.clear();
    let collider;
    for (let j = 0, l = potentialColliders.length; j < l; j++) {
      collider = potentialColliders[j];
      this._dynamicCollisionTree.query(collider, (other) => {
        if (!this._pairExists(collider, other) && Pair.canCollide(collider, other)) {
          const pair = new Pair(collider, other);
          this._pairs.add(pair.id);
          this._collisionPairCache.push(pair);
        }
        return false;
      });
    }
    if (stats) {
      stats.physics.pairs = this._collisionPairCache.length;
    }
    if (this._config.continuous.checkForFastBodies) {
      for (const collider2 of potentialColliders) {
        const body = collider2.owner.get(BodyComponent);
        if (body?.collisionType !== CollisionType.Active) {
          continue;
        }
        const updateDistance = body.vel.magnitude * seconds + // velocity term
        body.acc.magnitude * 0.5 * seconds * seconds;
        const minDimension = Math.min(collider2.bounds.height, collider2.bounds.width);
        if (this._config.continuous.disableMinimumSpeedForFastBody || updateDistance > minDimension / 2) {
          if (stats) {
            stats.physics.fastBodies++;
          }
          const updateVec = body.globalPos.sub(body.oldPos);
          const centerPoint = collider2.center;
          const furthestPoint = collider2.getFurthestPoint(body.vel);
          const origin = furthestPoint.sub(updateVec);
          const ray = new Ray(origin, body.vel);
          ray.pos = ray.pos.add(ray.dir.scale(-2 * this._config.continuous.surfaceEpsilon));
          let minCollider;
          let minTranslate = new Vector(Infinity, Infinity);
          this._dynamicCollisionTree.rayCastQuery(ray, updateDistance + this._config.continuous.surfaceEpsilon * 2, (other) => {
            if (!this._pairExists(collider2, other) && Pair.canCollide(collider2, other)) {
              const hit = other.rayCast(ray, updateDistance + this._config.continuous.surfaceEpsilon * 10);
              if (hit) {
                const translate = hit.point.sub(origin);
                if (translate.magnitude < minTranslate.magnitude) {
                  minTranslate = translate;
                  minCollider = other;
                }
              }
            }
            return false;
          });
          if (minCollider && Vector.isValid(minTranslate)) {
            const pair = new Pair(collider2, minCollider);
            if (!this._pairs.has(pair.id)) {
              this._pairs.add(pair.id);
              this._collisionPairCache.push(pair);
            }
            const shift = centerPoint.sub(furthestPoint);
            body.globalPos = origin.add(shift).add(minTranslate).add(ray.dir.scale(10 * this._config.continuous.surfaceEpsilon));
            collider2.update(body.transform.get());
            if (stats) {
              stats.physics.fastBodyCollisions++;
            }
          }
        }
      }
    }
    return this._collisionPairCache;
  }
  /**
   * Applies narrow phase on collision pairs to find actual area intersections
   * Adds actual colliding pairs to stats' Frame data
   */
  narrowphase(pairs, stats) {
    let contacts = [];
    for (let i = 0; i < pairs.length; i++) {
      const newContacts = pairs[i].collide();
      contacts = contacts.concat(newContacts);
      if (stats && newContacts.length > 0) {
        for (const c of newContacts) {
          stats.physics.contacts.set(c.id, c);
        }
      }
    }
    if (stats) {
      stats.physics.collisions += contacts.length;
    }
    return contacts;
  }
  /**
   * Update the dynamic tree positions
   */
  update(targets) {
    let updated = 0;
    const len = targets.length;
    for (let i = 0; i < len; i++) {
      if (this._dynamicCollisionTree.updateCollider(targets[i])) {
        updated++;
      }
    }
    return updated;
  }
  debug(ex) {
    this._dynamicCollisionTree.debug(ex);
  }
}
export {
  DynamicTreeCollisionProcessor
};

import { createId } from "../../id.js";
import { vec } from "../../math/vector.js";
import { ArenaPool } from "../../util/arena-pool.js";
import { BodyComponent } from "../body-component.js";
import { CompositeCollider } from "../colliders/composite-collider.js";
import { CollisionType } from "../collision-type.js";
import { CollisionGroup } from "../group/collision-group.js";
import { Pair } from "./pair.js";
import { HashGridCell, HashGridProxy, SparseHashGrid } from "./sparse-hash-grid.js";
function calculateHash(idA, idB) {
  const PAIR_KEY_RANGE = 1 << 26;
  return idA < idB ? idA * PAIR_KEY_RANGE + idB : idB * PAIR_KEY_RANGE + idA;
}
class HashColliderProxy extends HashGridProxy {
  constructor(collider, gridSize) {
    super(collider, gridSize);
    this.collider = collider;
    this.id = -1;
    this.hasZeroBounds = false;
    /**
     * References to the hash cell the collider is a current member of
     */
    this.cells = [];
    this._lastWorldVersion = -1;
    this.gridSize = gridSize;
    const bounds = collider.bounds;
    this.hasZeroBounds = bounds.hasZeroDimensions;
    this.leftX = Math.floor(bounds.left / this.gridSize);
    this.rightX = Math.floor(bounds.right / this.gridSize);
    this.bottomY = Math.floor(bounds.bottom / this.gridSize);
    this.topY = Math.floor(bounds.top / this.gridSize);
    this.owner = collider.owner;
    this.body = this.owner?.get(BodyComponent);
    this.collisionType = this.body?.collisionType ?? CollisionType.PreventCollision;
  }
  /**
   * Skips the bounds refresh and cell comparison entirely when the collider's world geometry hasn't changed
   */
  refreshAndCheckChanged() {
    const version = this.collider.worldVersion;
    if (version === this._lastWorldVersion) {
      return false;
    }
    this._lastWorldVersion = version;
    return super.refreshAndCheckChanged();
  }
  /**
   * Updates the hashed bounds coordinates
   */
  update() {
    super.update();
    this.owner = this.collider.owner;
    this.body = this.owner?.get(BodyComponent);
    this.collisionType = this.body?.collisionType ?? CollisionType.PreventCollision;
    this.hasZeroBounds = this.collider.localBounds.hasZeroDimensions;
  }
}
class SparseHashGridCollisionProcessor {
  constructor(options) {
    this._pairs = /* @__PURE__ */ new Set();
    this._nonPairs = /* @__PURE__ */ new Set();
    this._pairPool = new ArenaPool(
      () => new Pair({ id: createId("collider", 0) }, { id: createId("collider", 0) }),
      (instance) => {
        instance.colliderA = null;
        instance.colliderB = null;
        return instance;
      },
      200
    );
    this.gridSize = options.size;
    this.hashGrid = new SparseHashGrid({
      size: this.gridSize,
      proxyFactory: (collider, size) => new HashColliderProxy(collider, size)
    });
    this._pairPool.disableWarnings = true;
  }
  getColliders() {
    return Array.from(this.hashGrid.objectToProxy.keys());
  }
  query(boundsOrPoint) {
    return this.hashGrid.query(boundsOrPoint);
  }
  rayCast(ray, options) {
    const results = [];
    const maxDistance = options?.maxDistance ?? Infinity;
    const collisionGroup = options?.collisionGroup;
    const collisionMask = !collisionGroup ? options?.collisionMask ?? CollisionGroup.All.category : collisionGroup.category;
    const searchAllColliders = options?.searchAllColliders ?? false;
    const unitRay = ray.dir.normalize();
    const dydx = unitRay.y / unitRay.x;
    const dxdy = unitRay.x / unitRay.y;
    const unitStepX = Math.sqrt(1 + dydx * dydx) * this.gridSize;
    const unitStepY = Math.sqrt(1 + dxdy * dxdy) * this.gridSize;
    const startXCoord = ray.pos.x / this.gridSize;
    const startYCoord = ray.pos.y / this.gridSize;
    const stepDir = vec(1, 1);
    let currentXCoord = ~~startXCoord;
    let currentYCoord = ~~startYCoord;
    let currentRayLengthX = 0;
    let currentRayLengthY = 0;
    if (unitRay.x < 0) {
      stepDir.x = -1;
      currentRayLengthX = (startXCoord - currentXCoord) * unitStepX;
    } else {
      stepDir.x = 1;
      currentRayLengthX = (currentXCoord + 1 - startXCoord) * unitStepX;
    }
    if (unitRay.y < 0) {
      stepDir.y = -1;
      currentRayLengthY = (startYCoord - currentYCoord) * unitStepY;
    } else {
      stepDir.y = 1;
      currentRayLengthY = (currentYCoord + 1 - startYCoord) * unitStepY;
    }
    const collidersVisited = /* @__PURE__ */ new Set();
    let done = false;
    let maxIterations = 9999;
    while (!done && maxIterations > 0) {
      maxIterations--;
      if (!this.hashGrid.bounds.contains(vec(currentXCoord * this.gridSize, currentYCoord * this.gridSize))) {
        break;
      }
      const key = HashGridCell.calculateHashKey(currentXCoord, currentYCoord);
      const cell = this.hashGrid.sparseHashGrid.get(key);
      if (cell) {
        const cellHits = [];
        for (let colliderIndex = 0; colliderIndex < cell.proxies.length; colliderIndex++) {
          const collider = cell.proxies[colliderIndex];
          if (!collidersVisited.has(collider.collider.id.value)) {
            collidersVisited.add(collider.collider.id.value);
            if (collider.body) {
              if (options?.ignoreCollisionGroupAll && collider.body.group === CollisionGroup.All) {
                continue;
              }
              const canCollide = (collisionMask & collider.body.group.category) !== 0;
              if (collider.body.group && !canCollide) {
                continue;
              }
            }
            const hit = collider.collider.rayCast(ray, maxDistance);
            if (hit) {
              cellHits.push(hit);
            }
          }
        }
        cellHits.sort((hit1, hit2) => hit1.distance - hit2.distance);
        for (let i = 0; i < cellHits.length; i++) {
          const hit = cellHits[i];
          if (options?.filter) {
            if (options.filter(hit)) {
              results.push(hit);
              if (!searchAllColliders) {
                done = true;
                break;
              }
            }
          } else {
            results.push(hit);
            if (!searchAllColliders) {
              done = true;
              break;
            }
          }
        }
      }
      if (currentRayLengthX < currentRayLengthY) {
        currentXCoord += stepDir.x;
        currentRayLengthX += unitStepX;
      } else {
        currentYCoord += stepDir.y;
        currentRayLengthY += unitStepY;
      }
    }
    results.sort((hit1, hit2) => hit1.distance - hit2.distance);
    if (!searchAllColliders && results.length) {
      return [results[0]];
    }
    return results;
  }
  /**
   * Adds the collider to the internal data structure for collision tracking
   * @param target
   */
  track(target) {
    let colliders = [target];
    if (target instanceof CompositeCollider) {
      const compColliders = target.getColliders();
      for (const c of compColliders) {
        c.owner = target.owner;
      }
      colliders = compColliders;
    }
    for (const target2 of colliders) {
      this.hashGrid.track(target2);
    }
  }
  /**
   * Removes a collider from the internal data structure for tracking collisions
   * @param target
   */
  untrack(target) {
    let colliders = [target];
    if (target instanceof CompositeCollider) {
      colliders = target.getColliders();
    }
    for (const target2 of colliders) {
      this.hashGrid.untrack(target2);
    }
  }
  _canCollide(colliderA, colliderB) {
    if (Pair.isDormant(colliderA.body, colliderB.body)) {
      return false;
    }
    if (colliderA.collider.id === colliderB.collider.id) {
      return false;
    }
    if (colliderA.owner && colliderB.owner && colliderA.owner.id === colliderB.owner.id) {
      return false;
    }
    if (colliderA.hasZeroBounds || colliderB.hasZeroBounds) {
      return false;
    }
    if (colliderA.body && colliderB.body && !colliderA.body.group.canCollide(colliderB.body.group)) {
      return false;
    }
    if (colliderA.collisionType === CollisionType.Fixed && colliderB.collisionType === CollisionType.Fixed) {
      return false;
    }
    if (colliderA.collisionType === CollisionType.PreventCollision || colliderB.collisionType === CollisionType.PreventCollision) {
      return false;
    }
    if (!colliderA.owner || !colliderB.owner || !colliderA.owner.isActive || !colliderB.owner.isActive) {
      return false;
    }
    return true;
  }
  /**
   * Runs the broadphase sweep over tracked colliders and returns possible collision pairs
   * @param targets
   * @param elapsed The elapsed time in milliseconds since the last frame
   */
  broadphase(targets, elapsed) {
    const pairs = [];
    this._pairs.clear();
    this._nonPairs.clear();
    let proxyId = 0;
    for (const proxy of this.hashGrid.objectToProxy.values()) {
      proxy.id = proxyId++;
      if (!proxy.owner || !proxy.owner.isActive || proxy.collisionType === CollisionType.PreventCollision) {
        continue;
      }
      if (proxy.body?.isSleeping) {
        continue;
      }
      for (let cellIndex = 0; cellIndex < proxy.cells.length; cellIndex++) {
        const cell = proxy.cells[cellIndex];
        for (let otherIndex = 0; otherIndex < cell.proxies.length; otherIndex++) {
          const other = cell.proxies[otherIndex];
          if (other.id === proxy.id) {
            continue;
          }
          const idA = proxy.collider.id.value;
          const idB = other.collider.id.value;
          const key = calculateHash(idA, idB);
          if (this._nonPairs.has(key)) {
            continue;
          }
          if (!this._pairs.has(key) && this._canCollide(proxy, other) && proxy.bounds.overlaps(other.bounds)) {
            const pair = this._pairPool.get();
            pair.colliderA = proxy.collider;
            pair.colliderB = other.collider;
            pair.id = Pair.calculatePairHash(proxy.collider.id, other.collider.id);
            this._pairs.add(key);
            pairs.push(pair);
          } else {
            this._nonPairs.add(key);
          }
        }
      }
    }
    return pairs;
  }
  /**
   * Runs a fine grain pass on collision pairs and does geometry intersection tests producing any contacts
   * @param pairs
   * @param stats
   */
  narrowphase(pairs, stats) {
    const contacts = [];
    for (let i = 0; i < pairs.length; i++) {
      const newContacts = pairs[i].collide();
      for (let j = 0; j < newContacts.length; j++) {
        const c = newContacts[j];
        contacts.push(c);
        if (stats) {
          stats.physics.contacts.set(c.id, c);
        }
      }
    }
    this._pairPool.done();
    if (stats) {
      stats.physics.collisions += contacts.length;
    }
    return contacts;
  }
  /**
   * Perform data structure maintenance, returns number of colliders updated
   */
  update(targets, elapsed) {
    return this.hashGrid.update(targets);
  }
  /**
   * Draws the internal data structure
   * @param ex
   * @param elapsed The elapsed time in milliseconds since the last frame
   */
  debug(ex, elapsed) {
    this.hashGrid.debug(ex, elapsed);
  }
}
export {
  HashColliderProxy,
  SparseHashGridCollisionProcessor
};

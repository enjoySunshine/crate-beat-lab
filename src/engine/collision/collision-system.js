import { SystemPriority } from "../entity-component-system/index.js";
import { TransformComponent } from "../entity-component-system/components/transform-component.js";
import { System, SystemType } from "../entity-component-system/system.js";
import { CollisionEndEvent, CollisionStartEvent, ContactEndEvent, ContactStartEvent } from "../events.js";
import { SolverStrategy } from "./solver-strategy.js";
import { ArcadeSolver } from "./solver/arcade-solver.js";
import { RealisticSolver } from "./solver/realistic-solver.js";
import { ColliderComponent } from "./collider-component.js";
import { CompositeCollider } from "./colliders/composite-collider.js";
import { Side } from "../collision/side.js";
import { SeparatingAxis } from "./colliders/separating-axis.js";
import { MotionSystem } from "./motion-system.js";
import { Pair } from "./detection/pair.js";
import { BodyComponent } from "./index.js";
import { buildContactIslands } from "./island.js";
import { PauseComponentTag } from "../entity-component-system/components/pause-component.js";
class CollisionSystem extends System {
  constructor(world, _physics) {
    super();
    this._physics = _physics;
    this.systemType = SystemType.Update;
    this._configDirty = false;
    this._lastFrameContacts = /* @__PURE__ */ new Map();
    this._currentFrameContacts = /* @__PURE__ */ new Map();
    this._bodies = [];
    this._arcadeSolver = new ArcadeSolver(_physics.config.arcade);
    this._realisticSolver = new RealisticSolver(_physics.config.realistic);
    this._physics.$configUpdate.subscribe(() => this._configDirty = true);
    this._trackCollider = (c) => this._processor.track(c);
    this._untrackCollider = (c) => this._processor.untrack(c);
    this.query = world.query({
      components: { all: [TransformComponent, ColliderComponent] },
      tags: { not: [PauseComponentTag] }
    });
    this.query.entityAdded$.subscribe((e) => {
      const colliderComponent = e.get(ColliderComponent);
      colliderComponent.$colliderAdded.subscribe(this._trackCollider);
      colliderComponent.$colliderRemoved.subscribe(this._untrackCollider);
      const collider = colliderComponent.get();
      if (collider) {
        this._processor.track(collider);
      }
    });
    this.query.entityRemoved$.subscribe((e) => {
      const colliderComponent = e.get(ColliderComponent);
      const collider = colliderComponent.get();
      if (colliderComponent && collider) {
        this._processor.untrack(collider);
      }
    });
    this._motionSystem = world.get(MotionSystem);
    this.bodyQuery = world.query([BodyComponent]);
    this.bodyQuery.entityAdded$.subscribe((e) => {
      this._bodies.push(e.get(BodyComponent));
    });
    this.bodyQuery.entityRemoved$.subscribe((e) => {
      const body = e.get(BodyComponent);
      const indexOf = this._bodies.indexOf(body);
      if (indexOf > -1) {
        this._bodies.splice(indexOf, 1);
      }
    });
  }
  static {
    this.priority = SystemPriority.Higher;
  }
  get _processor() {
    return this._physics.collisionProcessor;
  }
  onInitialize(world, scene) {
    this._engine = scene.engine;
  }
  onUpdate(elapsed) {
    if (!this._physics.config.enabled) {
      return;
    }
    const colliders = this._updateColliders();
    this._processor.update(colliders, elapsed);
    let pairs = this._processor.broadphase(colliders, elapsed);
    this._currentFrameContacts.clear();
    let contacts = [];
    let dormantContacts = [];
    const stats = this._engine?.debug?.stats?.currFrame;
    for (const contact of this._lastFrameContacts.values()) {
      if (Pair.isDormant(contact.bodyA, contact.bodyB) && contact.colliderA.owner?.isActive && contact.colliderB.owner?.isActive) {
        contact.persist();
        dormantContacts.push(contact);
        if (stats) {
          stats.physics.contacts.set(contact.id, contact);
        }
      }
    }
    const solver = this.getSolver();
    const substep = this._physics.config.substep;
    for (let step = 0; step < substep; step++) {
      if (step > 0) {
        this._motionSystem.onUpdate(elapsed);
        if (contacts.length) {
          pairs = contacts.map((c) => new Pair(c.colliderA, c.colliderB));
        }
        if (dormantContacts.length) {
          const stillDormant = [];
          for (const contact of dormantContacts) {
            if (Pair.isDormant(contact.bodyA, contact.bodyB)) {
              stillDormant.push(contact);
            } else {
              pairs.push(new Pair(contact.colliderA, contact.colliderB));
            }
          }
          dormantContacts = stillDormant;
        }
      }
      if (pairs.length || dormantContacts.length) {
        contacts = pairs.length ? this._processor.narrowphase(pairs, stats) : [];
        const frameContacts = dormantContacts.length ? contacts.concat(dormantContacts) : contacts;
        if (this._physics.config.solver === SolverStrategy.Realistic) {
          const islands = buildContactIslands(this._physics.config.bodies, this._bodies, frameContacts);
          for (const island of islands) {
            island.updateSleepState(elapsed / substep);
          }
        }
        solver.solve(frameContacts, elapsed / substep, step, substep);
        contacts = contacts.filter((c) => !c.isCanceled);
        this._recordContacts(frameContacts);
      }
    }
    this.runContactStartEnd();
    this._lastFrameContacts.clear();
    this._lastFrameContacts = new Map(this._currentFrameContacts);
    for (const entity of this.query.entities) {
      const collider = entity.get(ColliderComponent);
      if (collider) {
        collider.processColliderRemoval();
      }
    }
  }
  onPostUpdate() {
    SeparatingAxis.SeparationPool.done();
  }
  _recordContacts(contacts) {
    for (const contact of contacts) {
      if (contact.isCanceled) {
        continue;
      }
      const index = contact.id.indexOf("|");
      if (index > 0) {
        const compositeId = contact.id.substring(index + 1);
        this._currentFrameContacts.set(compositeId, contact);
      } else {
        this._currentFrameContacts.set(contact.id, contact);
      }
    }
  }
  /**
   * Binds every active collider to its owner transform (a cheap no-op once bound) and returns the flattened list
   */
  _updateColliders() {
    let colliders = [];
    for (let entityIndex = 0; entityIndex < this.query.entities.length; entityIndex++) {
      const entity = this.query.entities[entityIndex];
      const colliderComp = entity.get(ColliderComponent);
      const collider = colliderComp?.get();
      if (colliderComp && colliderComp.owner?.isActive && collider) {
        colliderComp.update();
        if (collider instanceof CompositeCollider) {
          const compositeColliders = collider.getColliders();
          if (!collider.compositeStrategy) {
            collider.compositeStrategy = this._physics.config.colliders.compositeStrategy;
          }
          colliders = colliders.concat(compositeColliders);
        } else {
          colliders.push(collider);
        }
      }
    }
    return colliders;
  }
  getSolver() {
    if (this._configDirty) {
      this._configDirty = false;
      this._arcadeSolver = new ArcadeSolver(this._physics.config.arcade);
      this._realisticSolver = new RealisticSolver(this._physics.config.realistic);
    }
    return this._physics.config.solver === SolverStrategy.Realistic ? this._realisticSolver : this._arcadeSolver;
  }
  debug(ex) {
    this._processor.debug(ex, 0);
  }
  runContactStartEnd() {
    for (const [id, c] of this._currentFrameContacts) {
      if (!this._lastFrameContacts.has(id)) {
        const colliderA = c.colliderA;
        const colliderB = c.colliderB;
        c.bodyA.isSleeping = false;
        c.bodyB.isSleeping = false;
        const side = Side.fromDirection(c.mtv);
        const opposite = Side.getOpposite(side);
        colliderA.events.emit("collisionstart", new CollisionStartEvent(colliderA, colliderB, side, c));
        colliderA.events.emit("contactstart", new ContactStartEvent(colliderA, colliderB, side, c));
        colliderB.events.emit("collisionstart", new CollisionStartEvent(colliderB, colliderA, opposite, c));
        colliderB.events.emit("contactstart", new ContactStartEvent(colliderB, colliderA, opposite, c));
      }
    }
    for (const [id, c] of this._lastFrameContacts) {
      if (!this._currentFrameContacts.has(id)) {
        const colliderA = c.colliderA;
        const colliderB = c.colliderB;
        c.bodyA.isSleeping = false;
        c.bodyB.isSleeping = false;
        const side = Side.fromDirection(c.mtv);
        const opposite = Side.getOpposite(side);
        colliderA.events.emit("collisionend", new CollisionEndEvent(colliderA, colliderB, side, c));
        colliderA.events.emit("contactend", new ContactEndEvent(colliderA, colliderB, side, c));
        colliderB.events.emit("collisionend", new CollisionEndEvent(colliderB, colliderA, opposite, c));
        colliderB.events.emit("contactend", new ContactEndEvent(colliderB, colliderA, opposite, c));
      }
    }
  }
}
export {
  CollisionSystem
};

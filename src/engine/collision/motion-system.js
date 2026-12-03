import { SystemPriority } from "../entity-component-system/index.js";
import { MotionComponent } from "../entity-component-system/components/motion-component.js";
import { PauseComponentTag } from "../entity-component-system/components/pause-component.js";
import { TransformComponent } from "../entity-component-system/components/transform-component.js";
import { System, SystemType } from "../entity-component-system/system.js";
import { BodyComponent } from "./body-component.js";
import { CollisionType } from "./collision-type.js";
import { EulerIntegrator } from "./integrator.js";
class MotionSystem extends System {
  constructor(world, physics) {
    super();
    this.world = world;
    this.physics = physics;
    this.systemType = SystemType.Update;
    this._physicsConfigDirty = false;
    this.query = this._createPhysicsQuery(world, physics);
    physics.$configUpdate.subscribe(() => {
      this._physicsConfigDirty = true;
    });
  }
  static {
    this.priority = SystemPriority.Higher;
  }
  _createPhysicsQuery(world, physics) {
    return world.query({
      components: {
        all: [TransformComponent, MotionComponent]
      },
      tags: {
        not: physics.config.integration.onScreenOnly ? ["ex.offscreen", "ex.is_sleeping", PauseComponentTag] : ["ex.is_sleeping", PauseComponentTag]
      }
    });
  }
  onUpdate(elapsed) {
    let transform;
    let motion;
    const entities = this.query.entities;
    const config = this.physics.config;
    const substep = config.substep;
    for (let i = 0; i < entities.length; i++) {
      transform = entities[i].get(TransformComponent);
      motion = entities[i].get(MotionComponent);
      if (motion.integration.onScreenOnly && entities[i].hasTag("ex.offscreen")) {
        continue;
      }
      const optionalBody = entities[i].get(BodyComponent);
      if (this._physicsConfigDirty && optionalBody) {
        optionalBody.updatePhysicsConfig(this.physics.config.bodies);
      }
      if (optionalBody?.isSleeping) {
        continue;
      }
      const totalAcc = motion.acc.clone();
      if (optionalBody?.collisionType === CollisionType.Active && optionalBody?.useGravity) {
        totalAcc.addEqual(this.physics.config.gravity);
      }
      if (!entities[i].parent) {
        this.captureOldTransformWithChildren(entities[i]);
      }
      EulerIntegrator.integrate(transform, motion, totalAcc, elapsed / substep);
    }
    if (this._physicsConfigDirty) {
      this._physicsConfigDirty = false;
      this.query = this._createPhysicsQuery(this.world, this.physics);
    }
  }
  captureOldTransformWithChildren(entity) {
    entity.get(BodyComponent)?.captureOldTransform();
    for (let i = 0; i < entity.children.length; i++) {
      this.captureOldTransformWithChildren(entity.children[i]);
    }
  }
}
export {
  MotionSystem
};

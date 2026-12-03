import { vec, Vector } from "../math/vector.js";
import { CollisionType } from "./collision-type.js";
import { TransformComponent } from "../entity-component-system/components/transform-component.js";
import { MotionComponent } from "../entity-component-system/components/motion-component.js";
import { Component } from "../entity-component-system/component.js";
import { CollisionGroup } from "./group/collision-group.js";
import { createId } from "../id.js";
import { angleDifference, canonicalizeAngle, clamp } from "../math/util.js";
import { ColliderComponent } from "./collider-component.js";
import { Transform } from "../math/transform.js";
import { EventEmitter } from "../event-emitter.js";
import { getDefaultPhysicsConfig } from "./physics-config.js";
var DegreeOfFreedom = /* @__PURE__ */ ((DegreeOfFreedom2) => {
  DegreeOfFreedom2["Rotation"] = "rotation";
  DegreeOfFreedom2["X"] = "x";
  DegreeOfFreedom2["Y"] = "y";
  return DegreeOfFreedom2;
})(DegreeOfFreedom || {});
class BodyComponent extends Component {
  constructor(options) {
    super();
    this.dependencies = [TransformComponent, MotionComponent];
    this.id = createId("body", BodyComponent._ID++);
    this.events = new EventEmitter();
    this.island = null;
    this.oldTransform = new Transform();
    /**
     * Indicates whether the old transform has been captured at least once for interpolation
     * @internal
     */
    this.__oldTransformCaptured = false;
    /**
     * Enable or disabled the fixed update interpolation, by default interpolation is on.
     */
    this.enableFixedUpdateInterpolate = true;
    /**
     * Scene wide body config as last pushed by the physics world
     */
    this._sceneConfig = {};
    /**
     * Config values explicitly chosen for this body (constructor `config`), these survive scene config updates
     */
    this._configOverrides = {};
    this.sleepTime = 0;
    /**
     * Collision type for the rigidbody physics simulation, by default {@apilink CollisionType.PreventCollision}
     */
    this.collisionType = CollisionType.PreventCollision;
    /**
     * The collision group for the body's colliders, by default body colliders collide with everything
     */
    this.group = CollisionGroup.All;
    this._sleeping = false;
    this._cachedInertia = null;
    this._cachedInverseInertia = null;
    /**
     * The also known as coefficient of restitution of this actor, represents the amount of energy preserved after collision or the
     * bounciness. If 1, it is 100% bouncy, 0 it completely absorbs.
     */
    this.bounciness = 0.2;
    /**
     * The coefficient of friction on this actor.
     *
     * The {@apilink SolverStrategy.Arcade} does not support this property.
     *
     */
    this.friction = 0.99;
    /**
     * Should use global gravity {@apilink Physics.gravity} in it's physics simulation, default is true
     */
    this.useGravity = true;
    /**
     * Degrees of freedom to limit
     *
     * Note: this only limits responses in the realistic solver, if velocity/angularVelocity is set the actor will still respond
     */
    this.limitDegreeOfFreedom = [];
    this._oldGlobalPos = Vector.Zero;
    /**
     * The velocity of the actor last frame (vx, vy) in pixels/second
     */
    this.oldVel = new Vector(0, 0);
    /**
     * Gets/sets the acceleration of the actor from the last frame. This does not include the global acc {@apilink Physics.acc}.
     */
    this.oldAcc = Vector.Zero;
    this._impulseScratch = vec(0, 0);
    this._distanceFromCenterScratch = vec(0, 0);
    if (options) {
      this.collisionType = options.type ?? this.collisionType;
      this.group = options.group ?? this.group;
      this.useGravity = options.useGravity ?? this.useGravity;
      this._configOverrides = { ...options.config };
    }
    this._rebuildConfig();
    this.sleepMotion = this._bodyConfig.sleepEpsilon * 5;
    this._mass = BodyComponent._DEFAULT_CONFIG.defaultMass;
  }
  static {
    // @ts-ignore
    this._NAME = "BodyComponent";
  }
  static {
    this._ID = 0;
  }
  static {
    this._DEFAULT_CONFIG = {
      ...getDefaultPhysicsConfig().bodies
    };
  }
  /**
   * Amount of motion needed to wake this body. Defaults to the physics config `bodies.wakeThreshold`,
   * assigning a value overrides it for this body only (assign `undefined` to go back to the config value).
   */
  get wakeThreshold() {
    return this._wakeThresholdOverride ?? this._bodyConfig.wakeThreshold;
  }
  set wakeThreshold(value) {
    this._wakeThresholdOverride = value;
  }
  get matrix() {
    return this.transform.get().matrix;
  }
  _rebuildConfig() {
    this._bodyConfig = {
      ...getDefaultPhysicsConfig().bodies,
      ...this._sceneConfig,
      ...this._configOverrides
    };
  }
  /**
   * Called by excalibur to update scene wide physics config defaults if they change.
   *
   * Only the config is refreshed, per-body choices (constructor `config`, {@apilink BodyComponent.canSleep},
   * {@apilink BodyComponent.wakeThreshold}) and runtime state like `sleepMotion` are left alone.
   * @param config
   */
  updatePhysicsConfig(config) {
    this._sceneConfig = config;
    this._rebuildConfig();
  }
  get canFallAsleep() {
    return this.canSleep && this.collisionType === CollisionType.Active && this.sleepMotion < this._bodyConfig.sleepEpsilon;
  }
  get canWakeUp() {
    return this.collisionType === CollisionType.Active && this.sleepMotion > this.wakeThreshold;
  }
  /**
   * Called by excalibur to update defaults
   * @param config
   */
  static updateDefaultPhysicsConfig(config) {
    BodyComponent._DEFAULT_CONFIG = config;
  }
  get mass() {
    return this._mass;
  }
  set mass(newMass) {
    this._mass = newMass;
    this._cachedInertia = null;
    this._cachedInverseInertia = null;
  }
  /**
   * The inverse mass (1/mass) of the body. If {@apilink CollisionType.Fixed} this is 0, meaning "infinite" mass
   */
  get inverseMass() {
    return this.collisionType === CollisionType.Fixed ? 0 : 1 / this.mass;
  }
  /**
   * Can this body sleep, by default bodies can sleep (see `canSleepByDefault` in the physics config `bodies` section).
   * Only {@apilink CollisionType.Active} bodies will actually fall asleep.
   */
  get canSleep() {
    return this._canSleepOverride ?? this._bodyConfig.canSleepByDefault;
  }
  set canSleep(value) {
    this._canSleepOverride = value;
  }
  /**
   * Whether this body is sleeping or not
   */
  get isSleeping() {
    return this.canSleep && this._sleeping;
  }
  wake() {
    if (this._sleeping && this.collisionType === CollisionType.Active) {
      this._sleeping = false;
      this.owner?.removeTag("ex.is_sleeping");
      this.sleepMotion = this._bodyConfig.sleepEpsilon * 2;
      this.sleepTime = 0;
    }
  }
  sleep() {
    if (!this._sleeping && this.canSleep) {
      this._sleeping = true;
      this.owner?.addTag("ex.is_sleeping");
      this.vel = Vector.Zero;
      this.acc = Vector.Zero;
      this.angularVelocity = 0;
      this.sleepMotion = 0;
    }
  }
  set isSleeping(sleeping) {
    if (sleeping) {
      this.sleep();
    } else {
      this.wake();
    }
  }
  /**
   * Update body's {@apilink BodyComponent.sleepMotion} for the purpose of sleeping
   */
  updateMotion(duration) {
    if (this.collisionType !== CollisionType.Active) {
      return;
    }
    const effectiveVel = this.pos.sub(this.oldPos);
    const effectiveAngularVel = angleDifference(canonicalizeAngle(this.rotation), canonicalizeAngle(this.oldRotation));
    const vel = effectiveVel.magnitude;
    const omega = effectiveAngularVel;
    const currentMotion = vel * vel + omega * omega;
    const bias = Math.pow(this._bodyConfig.sleepBias, duration / 1e3);
    const previousMotion = this.sleepMotion;
    this.sleepMotion = bias * previousMotion + (1 - bias) * currentMotion;
    this.sleepMotion = clamp(this.sleepMotion, 0, 10 * this._bodyConfig.sleepEpsilon);
    if (this.canFallAsleep) {
      this.sleepTime += duration;
    }
  }
  /**
   * Get the moment of inertia from the {@apilink ColliderComponent}
   */
  get inertia() {
    if (this._cachedInertia !== null) {
      return this._cachedInertia;
    }
    const collider = this.owner.get(ColliderComponent);
    if (collider) {
      collider.$colliderAdded.subscribe(() => {
        this._cachedInertia = null;
      });
      collider.$colliderRemoved.subscribe(() => {
        this._cachedInertia = null;
      });
      const maybeCollider = collider.get();
      if (maybeCollider) {
        return this._cachedInertia = maybeCollider.getInertia(this.mass);
      }
    }
    return 0;
  }
  /**
   * Get the inverse moment of inertial from the {@apilink ColliderComponent}. If {@apilink CollisionType.Fixed} this is 0, meaning "infinite" mass
   */
  get inverseInertia() {
    if (this._cachedInverseInertia !== null) {
      return this._cachedInverseInertia;
    }
    return this._cachedInverseInertia = this.collisionType === CollisionType.Fixed ? 0 : 1 / this.inertia;
  }
  /**
   * Returns if the owner is active
   */
  get isActive() {
    return !!this.owner?.isActive;
  }
  onAdd(owner) {
    this.transform = this.owner?.get(TransformComponent);
    this.motion = this.owner?.get(MotionComponent);
  }
  get pos() {
    return this.transform.pos;
  }
  set pos(val) {
    this.transform.pos = val;
  }
  /**
   * The (x, y) position of the actor this will be in the middle of the actor if the
   * {@apilink Actor.anchor} is set to (0.5, 0.5) which is default.
   * If you want the (x, y) position to be the top left of the actor specify an anchor of (0, 0).
   */
  get globalPos() {
    return this.transform.globalPos;
  }
  set globalPos(val) {
    this.transform.globalPos = val;
  }
  /**
   * The position of the actor last frame (x, y) in pixels
   */
  get oldPos() {
    return this.oldTransform.pos;
  }
  /**
   * The global position of the actor last frame (x, y) in pixels
   */
  get oldGlobalPos() {
    return this._oldGlobalPos;
  }
  /**
   * The current velocity vector (vx, vy) of the actor in pixels/second
   */
  get vel() {
    return this.motion.vel;
  }
  set vel(val) {
    this.motion.vel = val;
  }
  /**
   * The current acceleration vector (ax, ay) of the actor in pixels/second/second. An acceleration pointing down such as (0, 100) may
   * be useful to simulate a gravitational effect.
   */
  get acc() {
    return this.motion.acc;
  }
  set acc(val) {
    this.motion.acc = val;
  }
  /**
   * The current torque applied to the actor
   */
  get torque() {
    return this.motion.torque;
  }
  set torque(val) {
    this.motion.torque = val;
  }
  /**
   * Gets/sets the rotation of the body from the last frame.
   */
  get oldRotation() {
    return this.oldTransform.rotation;
  }
  /**
   * The rotation of the body in radians
   */
  get rotation() {
    return this.transform.globalRotation;
  }
  set rotation(val) {
    this.transform.globalRotation = val;
  }
  /**
   * The scale vector of the actor
   */
  get scale() {
    return this.transform.globalScale;
  }
  set scale(val) {
    this.transform.globalScale = val;
  }
  /**
   * The scale of the actor last frame
   */
  get oldScale() {
    return this.oldTransform.scale;
  }
  /**
   * The scale rate of change of the actor in scale/second
   */
  get scaleFactor() {
    return this.motion.scaleFactor;
  }
  set scaleFactor(scaleFactor) {
    this.motion.scaleFactor = scaleFactor;
  }
  /**
   * Get the angular velocity in radians/second
   */
  get angularVelocity() {
    return this.motion.angularVelocity;
  }
  /**
   * Set the angular velocity in radians/second
   */
  set angularVelocity(value) {
    this.motion.angularVelocity = value;
  }
  /**
   * Apply a specific impulse to the body
   * @param point
   * @param impulse
   */
  applyImpulse(point, impulse) {
    if (this.collisionType !== CollisionType.Active) {
      return;
    }
    const finalImpulse = impulse.scale(this.inverseMass, this._impulseScratch);
    if (this.limitDegreeOfFreedom.indexOf("x" /* X */) > -1) {
      finalImpulse.x = 0;
    }
    if (this.limitDegreeOfFreedom.indexOf("y" /* Y */) > -1) {
      finalImpulse.y = 0;
    }
    this.vel.addEqual(finalImpulse);
    if (!this.limitDegreeOfFreedom.includes("rotation" /* Rotation */)) {
      const distanceFromCenter = point.sub(this.globalPos, this._distanceFromCenterScratch);
      this.angularVelocity += this.inverseInertia * distanceFromCenter.cross(impulse);
    }
  }
  /**
   * Apply an impulse (impulseX, impulseY) at a lever arm (offsetX, offsetY) from the body's center.
   *
   * Scalar variant of {@apilink BodyComponent.applyImpulse} used by the collision solver hot loops, it allocates nothing
   * @param offsetX
   * @param offsetY
   * @param impulseX
   * @param impulseY
   */
  applyImpulseAtOffset(offsetX, offsetY, impulseX, impulseY) {
    if (this.collisionType !== CollisionType.Active) {
      return;
    }
    const inverseMass = this.inverseMass;
    const vel = this.motion.vel;
    const dof = this.limitDegreeOfFreedom;
    if (dof.length === 0) {
      vel.x += impulseX * inverseMass;
      vel.y += impulseY * inverseMass;
      this.motion.angularVelocity += this.inverseInertia * (offsetX * impulseY - offsetY * impulseX);
      return;
    }
    if (!dof.includes("x" /* X */)) {
      vel.x += impulseX * inverseMass;
    }
    if (!dof.includes("y" /* Y */)) {
      vel.y += impulseY * inverseMass;
    }
    if (!dof.includes("rotation" /* Rotation */)) {
      this.motion.angularVelocity += this.inverseInertia * (offsetX * impulseY - offsetY * impulseX);
    }
  }
  /**
   * Apply only linear impulse to the body
   * @param impulse
   */
  applyLinearImpulse(impulse) {
    if (this.collisionType !== CollisionType.Active) {
      return;
    }
    const finalImpulse = impulse.scale(this.inverseMass);
    if (this.limitDegreeOfFreedom.includes("x" /* X */)) {
      finalImpulse.x = 0;
    }
    if (this.limitDegreeOfFreedom.includes("y" /* Y */)) {
      finalImpulse.y = 0;
    }
    this.vel = this.vel.add(finalImpulse);
  }
  /**
   * Apply only angular impulse to the body
   * @param point
   * @param impulse
   */
  applyAngularImpulse(point, impulse) {
    if (this.collisionType !== CollisionType.Active) {
      return;
    }
    if (!this.limitDegreeOfFreedom.includes("rotation" /* Rotation */)) {
      const distanceFromCenter = point.sub(this.globalPos);
      this.angularVelocity += this.inverseInertia * distanceFromCenter.cross(impulse);
    }
  }
  /**
   * Sets the old versions of pos, vel, acc, and scale.
   */
  captureOldTransform() {
    this.__oldTransformCaptured = true;
    const tx = this.transform.get();
    tx.clone(this.oldTransform);
    this.oldTransform.parent = tx.parent;
    this.oldVel.setTo(this.vel.x, this.vel.y);
    this.oldAcc.setTo(this.acc.x, this.acc.y);
    this.oldGlobalPos.setTo(this.globalPos.x, this.globalPos.y);
  }
  clone() {
    const component = super.clone();
    return component;
  }
  serialize() {
    const type = this.constructor.name;
    return {
      type,
      // Core physics settings
      collisionType: CollisionType[this.collisionType],
      // Convert enum to string
      mass: this._mass,
      bounciness: this.bounciness,
      friction: this.friction,
      useGravity: this.useGravity,
      // Collision group (simplified)
      collisionGroup: this._serializeCollisionGroup(this.group),
      // Sleep settings
      canSleep: this.canSleep,
      isSleeping: this._sleeping,
      // Limitations
      limitDegreeOfFreedom: this.limitDegreeOfFreedom.map((dof) => dof.toString()),
      // Interpolation
      enableFixedUpdateInterpolate: this.enableFixedUpdateInterpolate
    };
  }
  /**
   * Custom deserialization
   */
  deserialize(data) {
    this.collisionType = CollisionType[data.collisionType];
    this._mass = data.mass;
    this.bounciness = data.bounciness ?? 0.2;
    this.friction = data.friction ?? 0.99;
    this.useGravity = data.useGravity ?? true;
    if (data.collisionGroup) {
      this.group = this._deserializeCollisionGroup(data.collisionGroup);
    }
    this.canSleep = data.canSleep ?? false;
    this._sleeping = data.isSleeping ?? false;
    this.limitDegreeOfFreedom = (data.limitDegreeOfFreedom ?? []).map((str) => DegreeOfFreedom[str]);
    this.enableFixedUpdateInterpolate = data.enableFixedUpdateInterpolate ?? true;
  }
  /**
   * Helper to serialize CollisionGroup
   * This is simplified - you may need more complex handling
   */
  _serializeCollisionGroup(group) {
    if (group === CollisionGroup.All) {
      return "All";
    }
    return group.name ?? "Custom";
  }
  /**
   * Helper to deserialize CollisionGroup
   */
  _deserializeCollisionGroup(groupName) {
    if (groupName === "All") {
      return CollisionGroup.All;
    }
    return CollisionGroup.All;
  }
}
export {
  BodyComponent,
  DegreeOfFreedom
};

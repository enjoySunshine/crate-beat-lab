import { PreUpdateEvent, PostUpdateEvent, PostKillEvent, PreKillEvent } from "./events.js";
import { Logger } from "./util/log.js";
import { Vector, vec } from "./math/vector.js";
import { BodyComponent } from "./collision/body-component.js";
import { CollisionType } from "./collision/collision-type.js";
import { PauseComponent } from "./entity-component-system/components/pause-component.js";
import { Entity } from "./entity-component-system/entity.js";
import { TransformComponent } from "./entity-component-system/components/transform-component.js";
import { MotionComponent } from "./entity-component-system/components/motion-component.js";
import { GraphicsComponent } from "./graphics/graphics-component.js";
import { Rectangle } from "./graphics/rectangle.js";
import { ColliderComponent } from "./collision/collider-component.js";
import { Colliders } from "./collision/colliders/colliders.js";
import { watch } from "./util/watch.js";
import { Circle } from "./graphics/circle.js";
import { PointerComponent } from "./input/pointer-component.js";
import { ActionsComponent } from "./actions/actions-component.js";
import { CoordPlane } from "./math/coord-plane.js";
import { EventEmitter } from "./event-emitter.js";
function isActor(x) {
  return x instanceof Actor;
}
const ActorEvents = {
  CollisionStart: "collisionstart",
  CollisionEnd: "collisionend",
  PreCollision: "precollision",
  PostCollision: "postcollision",
  Kill: "kill",
  PreKill: "prekill",
  PostKill: "postkill",
  PreDraw: "predraw",
  PostDraw: "postdraw",
  PreTransformDraw: "pretransformdraw",
  PostTransformDraw: "posttransformdraw",
  PreDebugDraw: "predebugdraw",
  PostDebugDraw: "postdebugdraw",
  PointerUp: "pointerup",
  PointerDown: "pointerdown",
  PointerEnter: "pointerenter",
  PointerLeave: "pointerleave",
  PointerMove: "pointermove",
  PointerCancel: "pointercancel",
  Wheel: "pointerwheel",
  PointerDrag: "pointerdragstart",
  PointerDragEnd: "pointerdragend",
  PointerDragEnter: "pointerdragenter",
  PointerDragLeave: "pointerdragleave",
  PointerDragMove: "pointerdragmove",
  EnterViewport: "enterviewport",
  ExitViewport: "exitviewport",
  ActionStart: "actionstart",
  ActionComplete: "actioncomplete"
};
class Actor extends Entity {
  // #endregion
  /**
   *
   * @param config
   */
  constructor(config) {
    super();
    this.events = new EventEmitter();
    this._anchor = watch(Vector.Half, (v) => this._handleAnchorChange(v));
    this._offset = watch(Vector.Zero, (v) => this._handleOffsetChange(v));
    /**
     * Convenience reference to the global logger
     */
    this.logger = Logger.getInstance();
    const {
      name,
      x,
      y,
      pos,
      coordPlane,
      scale,
      width,
      height,
      radius,
      collider,
      vel,
      acc,
      rotation,
      angularVelocity,
      z,
      color,
      isVisible,
      opacity,
      anchor,
      offset,
      collisionType,
      collisionGroup,
      graphic,
      material,
      canPause
    } = {
      ...config
    };
    this.name = name ?? this.name;
    this.anchor = anchor ?? Actor.defaults.anchor.clone();
    this.offset = offset ?? Vector.Zero;
    this.transform = new TransformComponent();
    this.addComponent(this.transform);
    this.pos = pos ?? vec(x ?? 0, y ?? 0);
    this.rotation = rotation ?? 0;
    this.scale = scale ?? vec(1, 1);
    this.z = z ?? 0;
    this.transform.coordPlane = coordPlane ?? CoordPlane.World;
    this.pointer = new PointerComponent();
    this.addComponent(this.pointer);
    this.graphics = new GraphicsComponent({
      anchor: this.anchor,
      offset: this.offset,
      opacity
    });
    this.addComponent(this.graphics);
    this.motion = new MotionComponent();
    this.addComponent(this.motion);
    this.vel = vel ?? Vector.Zero;
    this.acc = acc ?? Vector.Zero;
    this.angularVelocity = angularVelocity ?? 0;
    this.actions = new ActionsComponent();
    this.addComponent(this.actions);
    this.body = new BodyComponent();
    this.addComponent(this.body);
    this.body.collisionType = collisionType ?? CollisionType.Passive;
    if (collisionGroup) {
      this.body.group = collisionGroup;
    }
    this.pauseComponent = new PauseComponent({ canPause });
    this.addComponent(this.pauseComponent);
    if (color) {
      this.color = color;
    }
    if (collider) {
      this.collider = new ColliderComponent(collider);
      this.addComponent(this.collider);
    } else if (radius) {
      this.collider = new ColliderComponent(Colliders.Circle(radius));
      this.addComponent(this.collider);
      if (color) {
        this.graphics.add(
          new Circle({
            color,
            radius
          })
        );
      }
    } else {
      if (width > 0 && height > 0) {
        this.collider = new ColliderComponent(Colliders.Box(width, height, this.anchor));
        this.addComponent(this.collider);
        if (color && width && height) {
          this.graphics.add(
            new Rectangle({
              color,
              width,
              height
            })
          );
        }
      } else {
        this.collider = new ColliderComponent();
        this.addComponent(this.collider);
      }
    }
    this.graphics.isVisible = isVisible ?? true;
    if (graphic) {
      this.graphics.use(graphic);
    }
    if (material) {
      this.graphics.material = material;
    }
  }
  static {
    // #region Properties
    /**
     * Set defaults for all Actors
     */
    this.defaults = {
      anchor: Vector.Half
    };
  }
  /**
   * Gets the position vector of the actor in pixels
   */
  get pos() {
    return this.transform.pos;
  }
  /**
   * Sets the position vector of the actor in pixels
   */
  set pos(thePos) {
    this.transform.pos = thePos.clone();
  }
  /**
   * Gets the position vector of the actor from the last frame
   */
  get oldPos() {
    return this.body.oldPos;
  }
  /**
   * Gets the global position vector of the actor from the last frame
   */
  get oldGlobalPos() {
    return this.body.oldGlobalPos;
  }
  /**
   * Sets the position vector of the actor in the last frame
   */
  set oldPos(thePos) {
    this.body.oldPos.setTo(thePos.x, thePos.y);
  }
  /**
   * Gets the velocity vector of the actor in pixels/sec
   */
  get vel() {
    return this.motion.vel;
  }
  /**
   * Sets the velocity vector of the actor in pixels/sec
   */
  set vel(theVel) {
    this.motion.vel = theVel.clone();
  }
  /**
   * Gets the velocity vector of the actor from the last frame
   */
  get oldVel() {
    return this.body.oldVel;
  }
  /**
   * Sets the velocity vector of the actor from the last frame
   */
  set oldVel(theVel) {
    this.body.oldVel.setTo(theVel.x, theVel.y);
  }
  /**
   * Gets the acceleration vector of the actor in pixels/second/second. An acceleration pointing down such as (0, 100) may be
   * useful to simulate a gravitational effect.
   */
  get acc() {
    return this.motion.acc;
  }
  /**
   * Sets the acceleration vector of teh actor in pixels/second/second
   */
  set acc(theAcc) {
    this.motion.acc = theAcc.clone();
  }
  /**
   * Sets the acceleration of the actor from the last frame. This does not include the global acc {@apilink Physics.acc}.
   */
  set oldAcc(theAcc) {
    this.body.oldAcc.setTo(theAcc.x, theAcc.y);
  }
  /**
   * Gets the acceleration of the actor from the last frame. This does not include the global acc {@apilink Physics.acc}.
   */
  get oldAcc() {
    return this.body.oldAcc;
  }
  /**
   * Gets the rotation of the actor in radians. 1 radian = 180/PI Degrees.
   */
  get rotation() {
    return this.transform.rotation;
  }
  /**
   * Sets the rotation of the actor in radians. 1 radian = 180/PI Degrees.
   */
  set rotation(theAngle) {
    this.transform.rotation = theAngle;
  }
  /**
   * Gets the rotational velocity of the actor in radians/second
   */
  get angularVelocity() {
    return this.motion.angularVelocity;
  }
  /**
   * Sets the rotational velocity of the actor in radians/sec
   */
  set angularVelocity(angularVelocity) {
    this.motion.angularVelocity = angularVelocity;
  }
  get scale() {
    return this.get(TransformComponent).scale;
  }
  set scale(scale) {
    this.get(TransformComponent).scale = scale;
  }
  /**
   * Whether this actor is paused when its scene is paused, default `true`. Set to `false` to keep the actor
   * updating while the scene is paused (menus, HUD).
   */
  get canPause() {
    return this.pauseComponent.canPause;
  }
  set canPause(canPause) {
    this.pauseComponent.canPause = canPause;
  }
  /**
   * True while this actor is paused because its scene is paused and {@apilink Actor.canPause} is `true`
   */
  get isPaused() {
    return this.pauseComponent.isPaused;
  }
  /**
   * The anchor to apply all actor related transformations like rotation,
   * translation, and scaling. By default the anchor is in the center of
   * the actor. By default it is set to the center of the actor (.5, .5)
   *
   * An anchor of (.5, .5) will ensure that drawings are centered.
   *
   * Use `anchor.setTo` to set the anchor to a different point using
   * values between 0 and 1. For example, anchoring to the top-left would be
   * `Actor.anchor.setTo(0, 0)` and top-right would be `Actor.anchor.setTo(0, 1)`.
   */
  get anchor() {
    return this._anchor;
  }
  set anchor(vec2) {
    this._anchor = watch(vec2, (v) => this._handleAnchorChange(v));
    this._handleAnchorChange(vec2);
  }
  _handleAnchorChange(v) {
    if (this.graphics) {
      this.graphics.anchor = v;
    }
  }
  /**
   * The offset in pixels to apply to all actor graphics
   *
   * Default offset of (0, 0)
   */
  get offset() {
    return this._offset;
  }
  set offset(vec2) {
    this._offset = watch(vec2, (v) => this._handleOffsetChange(v));
    this._handleOffsetChange(vec2);
  }
  _handleOffsetChange(v) {
    if (this.graphics) {
      this.graphics.offset = v;
    }
  }
  /**
   * Indicates whether the actor is physically in the viewport
   */
  get isOffscreen() {
    return this.hasTag("ex.offscreen");
  }
  /**
   * Sets the color of the actor's current graphic
   */
  get color() {
    return this.graphics.color;
  }
  set color(v) {
    this.graphics.color = v;
  }
  clone() {
    const clone = new Actor({
      color: this.color?.clone(),
      anchor: this.anchor.clone(),
      offset: this.offset.clone()
    });
    clone.clearComponents();
    clone.processComponentRemoval();
    clone.pauseComponent.canPause = this.pauseComponent.canPause;
    clone.addComponent(clone.pauseComponent, true);
    clone.addComponent(clone.transform = this.transform.clone(), true);
    clone.addComponent(clone.pointer = this.pointer.clone(), true);
    clone.addComponent(clone.graphics = this.graphics.clone(), true);
    clone.addComponent(clone.motion = this.motion.clone(), true);
    clone.addComponent(clone.actions = this.actions.clone(), true);
    clone.addComponent(clone.body = this.body.clone(), true);
    if (this.collider.get()) {
      clone.addComponent(clone.collider = this.collider.clone(), true);
    }
    const builtInComponents = [
      this.transform,
      this.pointer,
      this.graphics,
      this.motion,
      this.actions,
      this.body,
      this.collider,
      this.pauseComponent
    ];
    const components = this.getComponents();
    for (const c of components) {
      if (!builtInComponents.includes(c)) {
        clone.addComponent(c.clone(), true);
      }
    }
    return clone;
  }
  /**
   * `onInitialize` is called before the first update of the actor. This method is meant to be
   * overridden. This is where initialization of child actors should take place.
   *
   * Synonymous with the event handler `.on('initialize', (evt) => {...})`
   */
  onInitialize(engine) {
  }
  /**
   * Initializes this actor and all it's child actors, meant to be called by the Scene before first update not by users of Excalibur.
   *
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   * @internal
   */
  _initialize(engine) {
    super._initialize(engine);
    for (const child of this.children) {
      child._initialize(engine);
    }
  }
  emit(eventName, event) {
    this.events.emit(eventName, event);
  }
  on(eventName, handler) {
    return this.events.on(eventName, handler);
  }
  once(eventName, handler) {
    return this.events.once(eventName, handler);
  }
  off(eventName, handler) {
    this.events.off(eventName, handler);
  }
  // #endregion
  /**
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   *
   * Internal _prekill handler for {@apilink onPreKill} lifecycle event
   * @internal
   */
  _prekill(scene) {
    this.events.emit("prekill", new PreKillEvent(this));
    this.onPreKill(scene);
  }
  /**
   * Safe to override onPreKill lifecycle event handler. Synonymous with `.on('prekill', (evt) =>{...})`
   *
   * `onPreKill` is called directly before an actor is killed and removed from its current {@apilink Scene}.
   */
  onPreKill(scene) {
  }
  /**
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   *
   * Internal _prekill handler for {@apilink onPostKill} lifecycle event
   * @internal
   */
  _postkill(scene) {
    this.events.emit("postkill", new PostKillEvent(this));
    this.onPostKill(scene);
  }
  /**
   * Safe to override onPostKill lifecycle event handler. Synonymous with `.on('postkill', (evt) => {...})`
   *
   * `onPostKill` is called directly after an actor is killed and remove from its current {@apilink Scene}.
   */
  onPostKill(scene) {
  }
  /**
   * If the current actor is a member of the scene, this will remove
   * it from the scene graph. It will no longer be drawn or updated.
   */
  kill() {
    if (this.scene) {
      this._prekill(this.scene);
      super.kill();
      this._postkill(this.scene);
    } else {
      if (true) {
        this.logger.warn(`Cannot kill actor named "${this.name}", it was never added to the Scene`);
      }
    }
  }
  /**
   * If the current actor is killed, it will now not be killed.
   */
  unkill() {
    this.isActive = true;
  }
  /**
   * Indicates whether the actor has been killed.
   */
  get isKilled() {
    return !this.isActive;
  }
  /**
   * Gets the z-index of an actor. The z-index determines the relative order an actor is drawn in.
   * Actors with a higher z-index are drawn on top of actors with a lower z-index
   */
  get z() {
    return this.get(TransformComponent).z;
  }
  /**
   * Sets the z-index of an actor and updates it in the drawing list for the scene.
   * The z-index determines the relative order an actor is drawn in.
   * Actors with a higher z-index are drawn on top of actors with a lower z-index
   * @param newZ new z-index to assign
   */
  set z(newZ) {
    this.get(TransformComponent).z = newZ;
  }
  /**
   * Get the center point of an actor (global position)
   */
  get center() {
    const globalPos = this.globalPos;
    return new Vector(
      globalPos.x + this.width / 2 - this.anchor.x * this.width,
      globalPos.y + this.height / 2 - this.anchor.y * this.height
    );
  }
  /**
   * Get the local center point of an actor
   */
  get localCenter() {
    return new Vector(this.pos.x + this.width / 2 - this.anchor.x * this.width, this.pos.y + this.height / 2 - this.anchor.y * this.height);
  }
  get width() {
    return this.collider.localBounds.width * this.globalScale.x;
  }
  get height() {
    return this.collider.localBounds.height * this.globalScale.y;
  }
  /**
   * The actor's rotation (in radians) taking into account any parent relationships
   */
  get globalRotation() {
    return this.get(TransformComponent).globalRotation;
  }
  /**
   * The actor's world position taking into account parent relationships, scaling, rotation, and translation
   */
  get globalPos() {
    return this.get(TransformComponent).globalPos;
  }
  /**
   * The global scale of the Actor
   */
  get globalScale() {
    return this.get(TransformComponent).globalScale;
  }
  /**
   * The global z-index of the actor
   */
  get globalZ() {
    return this.get(TransformComponent).globalZ;
  }
  // #region Collision
  /**
   * Tests whether the x/y specified are contained in the actor
   * @param x  X coordinate to test (in world coordinates)
   * @param y  Y coordinate to test (in world coordinates)
   * @param recurse checks whether the x/y are contained in any child actors (if they exist).
   */
  contains(x, y, recurse = false) {
    const point = vec(x, y);
    const collider = this.get(ColliderComponent);
    collider.update();
    const geom = collider.get();
    if (!geom) {
      return false;
    }
    const containment = geom.contains(point);
    if (recurse) {
      return containment || this.children.some((child) => {
        if (child instanceof Actor) {
          return child.contains(x, y, true);
        }
        return false;
      });
    }
    return containment;
  }
  /**
   * Returns true if the two actor.collider's surfaces are less than or equal to the distance specified from each other
   * @param actor     Actor to test
   * @param distance  Distance in pixels to test
   */
  within(actor, distance) {
    const collider = this.get(ColliderComponent);
    const otherCollider = actor.get(ColliderComponent);
    const me = collider.get();
    const other = otherCollider.get();
    if (me && other) {
      return me.getClosestLineBetween(other).getLength() <= distance;
    }
    return false;
  }
  // #endregion
  // #region Update
  /**
   * Called by the Engine, updates the state of the actor
   * @internal
   * @param engine The reference to the current game engine
   * @param elapsed  The time elapsed since the last update in milliseconds
   */
  update(engine, elapsed) {
    this._initialize(engine);
    this._add(engine);
    this._preupdate(engine, elapsed);
    this._postupdate(engine, elapsed);
    this._remove(engine);
  }
  /**
   * Safe to override onPreUpdate lifecycle event handler. Synonymous with `.on('preupdate', (evt) =>{...})`
   *
   * `onPreUpdate` is called directly before an actor is updated.
   * @param engine The reference to the current game engine
   * @param elapsed  The time elapsed since the last update in milliseconds
   */
  onPreUpdate(engine, elapsed) {
  }
  /**
   * Safe to override onPostUpdate lifecycle event handler. Synonymous with `.on('postupdate', (evt) =>{...})`
   *
   * `onPostUpdate` is called directly after an actor is updated.
   * @param engine The reference to the current game engine
   * @param elapsed  The time elapsed since the last update in milliseconds
   */
  onPostUpdate(engine, elapsed) {
  }
  /**
   * Fires before every collision resolution for a confirmed contact
   * @param self
   * @param other
   * @param side
   * @param contact
   */
  onPreCollisionResolve(self, other, side, contact) {
  }
  /**
   * Fires after every resolution for a confirmed contact.
   * @param self
   * @param other
   * @param side
   * @param contact
   */
  onPostCollisionResolve(self, other, side, contact) {
  }
  /**
   * Fires once when 2 entities with a ColliderComponent first start colliding or touching, if the Colliders stay in contact this
   * does not continue firing until they separate and re-collide.
   * @param self
   * @param other
   * @param side
   * @param contact
   */
  onCollisionStart(self, other, side, contact) {
  }
  /**
   * Fires once when 2 entities with a ColliderComponent separate after having been in contact.
   * @param self
   * @param other
   * @param side
   * @param lastContact
   */
  onCollisionEnd(self, other, side, lastContact) {
  }
  /**
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   *
   * Internal _preupdate handler for {@apilink onPreUpdate} lifecycle event
   * @param engine The reference to the current game engine
   * @param elapsed  The time elapsed since the last update in milliseconds
   * @internal
   */
  _preupdate(engine, elapsed) {
    this.events.emit("preupdate", new PreUpdateEvent(engine, elapsed, this));
    this.onPreUpdate(engine, elapsed);
  }
  /**
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   *
   * Internal _preupdate handler for {@apilink onPostUpdate} lifecycle event
   * @param engine The reference to the current game engine
   * @param elapsed  The time elapsed since the last update in milliseconds
   * @internal
   */
  _postupdate(engine, elapsed) {
    this.events.emit("postupdate", new PostUpdateEvent(engine, elapsed, this));
    this.onPostUpdate(engine, elapsed);
  }
  // endregion
}
export {
  Actor,
  ActorEvents,
  isActor
};

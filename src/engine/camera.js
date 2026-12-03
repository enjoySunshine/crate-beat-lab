import { Vector, vec } from "./math/vector.js";
import { removeItemFromArray } from "./util/util.js";
import { PreUpdateEvent, PostUpdateEvent, InitializeEvent } from "./events.js";
import { BoundingBox } from "./collision/bounding-box.js";
import { Logger } from "./util/log.js";
import { AffineMatrix } from "./math/affine-matrix.js";
import { EventEmitter } from "./event-emitter.js";
import { pixelSnapEpsilon } from "./graphics/index.js";
import { sign } from "./math/util.js";
import { WatchVector } from "./math/watch-vector.js";
import { easeInOutCubic, lerp } from "./math/index.js";
class StrategyContainer {
  constructor(camera) {
    this.camera = camera;
  }
  /**
   * Creates and adds the {@apilink LockCameraToActorStrategy} on the current camera.
   * @param actor The actor to lock the camera to
   */
  lockToActor(actor) {
    this.camera.addStrategy(new LockCameraToActorStrategy(actor));
  }
  /**
   * Creates and adds the {@apilink LockCameraToActorAxisStrategy} on the current camera
   * @param actor The actor to lock the camera to
   * @param axis The axis to follow the actor on
   */
  lockToActorAxis(actor, axis) {
    this.camera.addStrategy(new LockCameraToActorAxisStrategy(actor, axis));
  }
  /**
   * Creates and adds the {@apilink ElasticToActorStrategy} on the current camera
   * If cameraElasticity < cameraFriction < 1.0, the behavior will be a dampened spring that will slowly end at the target without bouncing
   * If cameraFriction < cameraElasticity < 1.0, the behavior will be an oscillating spring that will over
   * correct and bounce around the target
   * @param actor Target actor to elastically follow
   * @param cameraElasticity [0 - 1.0] The higher the elasticity the more force that will drive the camera towards the target
   * @param cameraFriction [0 - 1.0] The higher the friction the more that the camera will resist motion towards the target
   */
  elasticToActor(actor, cameraElasticity, cameraFriction) {
    this.camera.addStrategy(new ElasticToActorStrategy(actor, cameraElasticity, cameraFriction));
  }
  /**
   * Creates and adds the {@apilink RadiusAroundActorStrategy} on the current camera
   * @param actor Target actor to follow when it is "radius" pixels away
   * @param radius Number of pixels away before the camera will follow
   */
  radiusAroundActor(actor, radius) {
    this.camera.addStrategy(new RadiusAroundActorStrategy(actor, radius));
  }
  /**
   * Creates and adds the {@apilink LimitCameraBoundsStrategy} on the current camera
   * @param box The bounding box to limit the camera to.
   */
  limitCameraBounds(box) {
    this.camera.addStrategy(new LimitCameraBoundsStrategy(box));
  }
}
var Axis = /* @__PURE__ */ ((Axis2) => {
  Axis2[Axis2["X"] = 0] = "X";
  Axis2[Axis2["Y"] = 1] = "Y";
  return Axis2;
})(Axis || {});
class LockCameraToActorStrategy {
  constructor(target) {
    this.target = target;
    this.action = (target, camera, engine, elapsed) => {
      const center = target.center;
      return center;
    };
  }
}
class LockCameraToActorAxisStrategy {
  constructor(target, axis) {
    this.target = target;
    this.axis = axis;
    this.action = (target, cam, _eng, elapsed) => {
      const center = target.center;
      const currentFocus = cam.getFocus();
      if (this.axis === 0 /* X */) {
        return new Vector(center.x, currentFocus.y);
      } else {
        return new Vector(currentFocus.x, center.y);
      }
    };
  }
}
class ElasticToActorStrategy {
  /**
   * If cameraElasticity < cameraFriction < 1.0, the behavior will be a dampened spring that will slowly end at the target without bouncing
   * If cameraFriction < cameraElasticity < 1.0, the behavior will be an oscillating spring that will over
   * correct and bounce around the target
   * @param target Target actor to elastically follow
   * @param cameraElasticity [0 - 1.0] The higher the elasticity the more force that will drive the camera towards the target
   * @param cameraFriction [0 - 1.0] The higher the friction the more that the camera will resist motion towards the target
   */
  constructor(target, cameraElasticity, cameraFriction) {
    this.target = target;
    this.cameraElasticity = cameraElasticity;
    this.cameraFriction = cameraFriction;
    this.action = (target, cam, _eng, elapsed) => {
      const position = target.center;
      let focus = cam.getFocus();
      let cameraVel = cam.vel.clone();
      const stretch = position.sub(focus).scale(this.cameraElasticity);
      cameraVel = cameraVel.add(stretch);
      const friction = cameraVel.scale(-1).scale(this.cameraFriction);
      cameraVel = cameraVel.add(friction);
      focus = focus.add(cameraVel);
      return focus;
    };
  }
}
class RadiusAroundActorStrategy {
  /**
   *
   * @param target Target actor to follow when it is "radius" pixels away
   * @param radius Number of pixels away before the camera will follow
   */
  constructor(target, radius) {
    this.target = target;
    this.radius = radius;
    this.action = (target, cam, _eng, elapsed) => {
      const position = target.center;
      const focus = cam.getFocus();
      const direction = position.sub(focus);
      const distance = direction.magnitude;
      if (distance >= this.radius) {
        const offset = distance - this.radius;
        return focus.add(direction.normalize().scale(offset));
      }
      return focus;
    };
  }
}
class LimitCameraBoundsStrategy {
  // Check and warn only once
  constructor(target) {
    this.target = target;
    /**
     * Useful for limiting the camera to a {@apilink TileMap}'s dimensions, or a specific area inside the map.
     *
     * Note that this strategy does not perform any movement by itself.
     * It only sets the camera position to within the given bounds when the camera has gone beyond them.
     * Thus, it is a good idea to combine it with other camera strategies and set this strategy as the last one.
     *
     * Make sure that the camera bounds are at least as large as the viewport size.
     * @param target The bounding box to limit the camera to
     */
    this._boundSizeChecked = false;
    this.action = (target, cam, _eng, elapsed) => {
      const focus = cam.getFocus();
      if (!this._boundSizeChecked) {
        if (target.bottom - target.top < _eng.drawHeight || target.right - target.left < _eng.drawWidth) {
          Logger.getInstance().warn("Camera bounds should not be smaller than the engine viewport");
        }
        this._boundSizeChecked = true;
      }
      let focusX = focus.x;
      let focusY = focus.y;
      if (focus.x < target.left + _eng.halfDrawWidth) {
        focusX = target.left + _eng.halfDrawWidth;
      } else if (focus.x > target.right - _eng.halfDrawWidth) {
        focusX = target.right - _eng.halfDrawWidth;
      }
      if (focus.y < target.top + _eng.halfDrawHeight) {
        focusY = target.top + _eng.halfDrawHeight;
      } else if (focus.y > target.bottom - _eng.halfDrawHeight) {
        focusY = target.bottom - _eng.halfDrawHeight;
      }
      return vec(focusX, focusY);
    };
  }
}
const CameraEvents = {
  Initialize: "initialize",
  PreUpdate: "preupdate",
  PostUpdate: "postupdate"
};
class Camera {
  constructor() {
    this.events = new EventEmitter();
    this.transform = AffineMatrix.identity();
    this.inverse = AffineMatrix.identity();
    this._cameraStrategies = [];
    this.strategy = new StrategyContainer(this);
    /**
     * Get or set current zoom of the camera, defaults to 1
     */
    this._z = 1;
    /**
     * Get or set rate of change in zoom, defaults to 0
     */
    this.dz = 0;
    /**
     * Get or set zoom acceleration
     */
    this.az = 0;
    /**
     * Current rotation of the camera
     */
    this.rotation = 0;
    this._angularVelocity = 0;
    this._posChanged = false;
    this._pos = new WatchVector(Vector.Zero, () => {
      this._posChanged = true;
    });
    /**
     * Interpolated camera position if more draws are running than updates
     *
     * Enabled when `Engine.fixedUpdateFps` is enabled, in all other cases this will be the same as pos
     */
    this.drawPos = this.pos.clone();
    this._oldPos = this.pos.clone();
    /**
     * Get or set the camera's velocity
     */
    this.vel = Vector.Zero;
    /**
     * Get or set the camera's acceleration
     */
    this.acc = Vector.Zero;
    this._cameraMoving = false;
    this._currentLerpTime = 0;
    this._lerpDuration = 1e3;
    //camera effects
    this._isShaking = false;
    this._shakeMagnitudeX = 0;
    this._shakeMagnitudeY = 0;
    this._shakeDuration = 0;
    this._elapsedShakeTime = 0;
    this._xShake = 0;
    this._yShake = 0;
    this._isZooming = false;
    this._zoomStart = 1;
    this._zoomEnd = 1;
    this._currentZoomTime = 0;
    this._zoomDuration = 0;
    this._zoomEasing = easeInOutCubic;
    this._easing = easeInOutCubic;
    this._halfWidth = 0;
    this._halfHeight = 0;
    this._isInitialized = false;
    this._snapPos = vec(0, 0);
  }
  get strategies() {
    return this._cameraStrategies;
  }
  get zoom() {
    return this._z;
  }
  set zoom(val) {
    this._z = val;
    if (this._engine) {
      this._halfWidth = this._engine.halfDrawWidth;
      this._halfHeight = this._engine.halfDrawHeight;
    }
  }
  /**
   * Get or set the camera's angular velocity
   */
  get angularVelocity() {
    return this._angularVelocity;
  }
  set angularVelocity(value) {
    this._angularVelocity = value;
  }
  /**
   * Get or set the camera's position
   */
  get pos() {
    return this._pos;
  }
  set pos(vec2) {
    this._posChanged = true;
    this._pos = new WatchVector(vec2, () => {
      this._posChanged = true;
    });
  }
  /**
   * Has the position changed since the last update
   */
  get hasChanged() {
    return this._posChanged;
  }
  /**
   * Get the camera's x position
   */
  get x() {
    return this.pos.x;
  }
  /**
   * Set the camera's x position (cannot be set when following an {@apilink Actor} or when moving)
   */
  set x(value) {
    if (!this._follow && !this._cameraMoving) {
      this.pos = vec(value, this.pos.y);
    }
  }
  /**
   * Get the camera's y position
   */
  get y() {
    return this.pos.y;
  }
  /**
   * Set the camera's y position (cannot be set when following an {@apilink Actor} or when moving)
   */
  set y(value) {
    if (!this._follow && !this._cameraMoving) {
      this.pos = vec(this.pos.x, value);
    }
  }
  /**
   * Get or set the camera's x velocity
   */
  get dx() {
    return this.vel.x;
  }
  set dx(value) {
    this.vel = vec(value, this.vel.y);
  }
  /**
   * Get or set the camera's y velocity
   */
  get dy() {
    return this.vel.y;
  }
  set dy(value) {
    this.vel = vec(this.vel.x, value);
  }
  /**
   * Get or set the camera's x acceleration
   */
  get ax() {
    return this.acc.x;
  }
  set ax(value) {
    this.acc = vec(value, this.acc.y);
  }
  /**
   * Get or set the camera's y acceleration
   */
  get ay() {
    return this.acc.y;
  }
  set ay(value) {
    this.acc = vec(this.acc.x, value);
  }
  /**
   * Returns the focal point of the camera, a new point giving the x and y position of the camera
   */
  getFocus() {
    return this.pos;
  }
  /**
   * This moves the camera focal point to the specified position using specified easing function. Cannot move when following an Actor.
   * @param pos The target position to move to
   * @param duration The duration in milliseconds the move should last
   * @param [easingFn] An optional easing function ({@apilink easeInOutCubic} by default)
   * @returns A {@apilink Promise} that resolves when movement is finished, including if it's interrupted.
   *          The {@apilink Promise} value is the {@apilink Vector} of the target position. It will be rejected if a move cannot be made.
   */
  move(pos, duration, easingFn = easeInOutCubic) {
    if (typeof easingFn !== "function") {
      throw "Please specify an Easing";
    }
    if (this._follow) {
      return Promise.reject(pos);
    }
    if (this._lerpPromise && this._lerpResolve) {
      this._lerpResolve(pos);
    }
    this._lerpPromise = new Promise((resolve) => {
      this._lerpResolve = resolve;
    });
    this._lerpStart = this.getFocus().clone();
    this._lerpDuration = duration;
    this._lerpEnd = pos;
    this._currentLerpTime = 0;
    this._cameraMoving = true;
    this._easing = easingFn;
    return this._lerpPromise;
  }
  /**
   * Sets the camera to shake at the specified magnitudes for the specified duration
   * @param magnitudeX  The x magnitude of the shake
   * @param magnitudeY  The y magnitude of the shake
   * @param duration    The duration of the shake in milliseconds
   */
  shake(magnitudeX, magnitudeY, duration) {
    this._isShaking = true;
    this._shakeMagnitudeX = magnitudeX;
    this._shakeMagnitudeY = magnitudeY;
    this._shakeDuration = duration;
  }
  /**
   * Zooms the camera in or out by the specified scale over the specified duration.
   * If no duration is specified, it take effect immediately.
   * @param scale    The scale of the zoom
   * @param duration The duration of the zoom in milliseconds
   */
  zoomOverTime(scale, duration = 0, easingFn = easeInOutCubic) {
    this._zoomPromise = new Promise((resolve) => {
      this._zoomResolve = resolve;
    });
    if (duration) {
      this._isZooming = true;
      this._easing = easingFn;
      this._currentZoomTime = 0;
      this._zoomDuration = duration;
      this._zoomStart = this.zoom;
      this._zoomEnd = scale;
    } else {
      this._isZooming = false;
      this.zoom = scale;
      return Promise.resolve(true);
    }
    return this._zoomPromise;
  }
  /**
   * Gets the bounding box of the viewport of this camera in world coordinates
   */
  get viewport() {
    if (this._viewport) {
      return this._viewport;
    }
    return new BoundingBox(0, 0, 0, 0);
  }
  /**
   * Adds one or more new camera strategies to this camera
   * @param cameraStrategies Instance of an {@apilink CameraStrategy}
   */
  addStrategy(...cameraStrategies) {
    this._cameraStrategies.push(...cameraStrategies);
  }
  /**
   * Sets the strategies of this camera, replacing all existing strategies
   * @param cameraStrategies Array of {@apilink CameraStrategy}
   */
  setStrategies(cameraStrategies) {
    this._cameraStrategies = [...cameraStrategies];
  }
  /**
   * Removes a camera strategy by reference
   * @param cameraStrategy Instance of an {@apilink CameraStrategy}
   */
  removeStrategy(cameraStrategy) {
    removeItemFromArray(cameraStrategy, this._cameraStrategies);
  }
  /**
   * Clears all camera strategies from the camera
   */
  clearAllStrategies() {
    this._cameraStrategies.length = 0;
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
   * Safe to override onPreUpdate lifecycle event handler. Synonymous with `.on('preupdate', (evt) =>{...})`
   *
   * `onPreUpdate` is called directly before a scene is updated.
   * @param engine The reference to the current game engine
   * @param elapsed  The time elapsed since the last update in milliseconds
   */
  onPreUpdate(engine, elapsed) {
  }
  /**
   *  It is not recommended that internal excalibur methods be overridden, do so at your own risk.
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
  /**
   * Safe to override onPostUpdate lifecycle event handler. Synonymous with `.on('preupdate', (evt) =>{...})`
   *
   * `onPostUpdate` is called directly after a scene is updated.
   * @param engine The reference to the current game engine
   * @param elapsed  The time elapsed since the last update in milliseconds
   */
  onPostUpdate(engine, elapsed) {
  }
  get isInitialized() {
    return this._isInitialized;
  }
  _initialize(engine) {
    if (!this.isInitialized) {
      this._engine = engine;
      this._screen = engine.screen;
      const currentRes = this._screen.contentArea;
      let center = vec(currentRes.width / 2, currentRes.height / 2);
      if (!this._engine.isLoaded) {
        const res = this._screen.peekResolution();
        if (res) {
          center = vec(res.width / 2, res.height / 2);
        }
      }
      this._halfWidth = center.x;
      this._halfHeight = center.y;
      if (!this._posChanged) {
        this.pos = center;
      }
      this.pos.clone(this.drawPos);
      this.updateTransform(this.pos);
      this.runStrategies(engine, engine.clock.elapsed());
      this.updateViewport();
      this.updateTransform(this.pos);
      this.pos.clone(this._oldPos);
      this.onInitialize(engine);
      this.events.emit("initialize", new InitializeEvent(engine, this));
      this._isInitialized = true;
    }
  }
  /**
   * Safe to override onPostUpdate lifecycle event handler. Synonymous with `.on('preupdate', (evt) =>{...})`
   *
   * `onPostUpdate` is called directly after a scene is updated.
   */
  onInitialize(engine) {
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
  runStrategies(engine, elapsed) {
    for (const s of this._cameraStrategies) {
      this.pos = s.action.call(s, s.target, this, engine, elapsed);
    }
  }
  updateViewport() {
    this._viewport = new BoundingBox(
      this.x - this._halfWidth,
      this.y - this._halfHeight,
      this.x + this._halfWidth,
      this.y + this._halfHeight
    );
  }
  update(engine, elapsed) {
    this._initialize(engine);
    this._preupdate(engine, elapsed);
    this.pos.clone(this._oldPos);
    this.pos = this.pos.add(this.vel.scale(elapsed / 1e3));
    this.zoom += this.dz * elapsed / 1e3;
    this.vel = this.vel.add(this.acc.scale(elapsed / 1e3));
    this.dz += this.az * elapsed / 1e3;
    this.rotation += this.angularVelocity * elapsed / 1e3;
    if (this._isZooming) {
      if (this._currentZoomTime < this._zoomDuration) {
        this.zoom = lerp(this._zoomStart, this._zoomEnd, this._zoomEasing(this._currentZoomTime / this._zoomDuration));
        this._currentZoomTime += elapsed;
      } else {
        this._isZooming = false;
        this.zoom = this._zoomEnd;
        this._currentZoomTime = 0;
        this._zoomResolve(true);
      }
    }
    if (this._cameraMoving) {
      if (this._currentLerpTime < this._lerpDuration) {
        const lerpPoint = this.pos;
        lerpPoint.x = lerp(this._lerpStart.x, this._lerpEnd.x, this._easing(this._currentLerpTime / this._lerpDuration));
        lerpPoint.y = lerp(this._lerpStart.y, this._lerpEnd.y, this._easing(this._currentLerpTime / this._lerpDuration));
        this.pos = lerpPoint;
        this._currentLerpTime += elapsed;
      } else {
        this.pos = this._lerpEnd;
        const end = this._lerpEnd.clone();
        this._lerpStart = null;
        this._lerpEnd = null;
        this._currentLerpTime = 0;
        this._cameraMoving = false;
        this._lerpResolve(end);
      }
    }
    if (this._isDoneShaking()) {
      this._isShaking = false;
      this._elapsedShakeTime = 0;
      this._shakeMagnitudeX = 0;
      this._shakeMagnitudeY = 0;
      this._shakeDuration = 0;
      this._xShake = 0;
      this._yShake = 0;
    } else {
      this._elapsedShakeTime += elapsed;
      this._xShake = (Math.random() * this._shakeMagnitudeX | 0) + 1;
      this._yShake = (Math.random() * this._shakeMagnitudeY | 0) + 1;
    }
    this.runStrategies(engine, elapsed);
    this.updateViewport();
    this.updateTransform(this.pos);
    this._postupdate(engine, elapsed);
    this._posChanged = false;
  }
  /**
   * Applies the relevant transformations to the game canvas to "move" or apply effects to the Camera
   * @param ctx Canvas context to apply transformations
   */
  /**
   * Finalizes this frame's draw transform (fixed-update interpolation and pixel-snap), without
   * mutating `ctx`. Split out from {@apilink draw} so systems that need the finalized transform
   * before their own draw pass (e.g. LightingSystem, which runs before GraphicsSystem) can call
   * this directly instead of the full `draw()`, which also applies the transform to the context.
   * @internal
   */
  _finalizeDrawTransform(ctx) {
    this.pos.clone(this.drawPos);
    if (this._engine.fixedUpdateTimestep) {
      const blend = this._engine.currentFrameLag / this._engine.fixedUpdateTimestep;
      const interpolatedPos = this.pos.scale(blend).add(this._oldPos.scale(1 - blend));
      interpolatedPos.clone(this.drawPos);
      this.updateTransform(interpolatedPos);
    } else {
      this.updateTransform(this.drawPos);
    }
    if (ctx.snapToPixel) {
      const snapPos = this.drawPos.clone(this._snapPos);
      snapPos.x = ~~(snapPos.x + pixelSnapEpsilon * sign(snapPos.x));
      snapPos.y = ~~(snapPos.y + pixelSnapEpsilon * sign(snapPos.y));
      snapPos.clone(this.drawPos);
      this.updateTransform(snapPos);
    }
  }
  draw(ctx) {
    this._finalizeDrawTransform(ctx);
    ctx.multiply(this.transform);
  }
  updateTransform(pos) {
    const newCanvasWidth = this._screen.resolution.width / this.zoom;
    const newCanvasHeight = this._screen.resolution.height / this.zoom;
    const cameraPos = vec(-pos.x + newCanvasWidth / 2 + this._xShake, -pos.y + newCanvasHeight / 2 + this._yShake);
    this.transform.reset();
    this.transform.scale(this.zoom, this.zoom);
    this.transform.translate(newCanvasWidth / 2, newCanvasHeight / 2);
    this.transform.rotate(this.rotation);
    this.transform.translate(-newCanvasWidth / 2, -newCanvasHeight / 2);
    this.transform.translate(cameraPos.x, cameraPos.y);
    this.transform.inverse(this.inverse);
  }
  _isDoneShaking() {
    return !this._isShaking || this._elapsedShakeTime >= this._shakeDuration;
  }
}
export {
  Axis,
  Camera,
  CameraEvents,
  ElasticToActorStrategy,
  LimitCameraBoundsStrategy,
  LockCameraToActorAxisStrategy,
  LockCameraToActorStrategy,
  RadiusAroundActorStrategy,
  StrategyContainer
};

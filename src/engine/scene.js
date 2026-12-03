import { isScreenElement, ScreenElement } from "./screen-element.js";
import {
  InitializeEvent,
  PreUpdateEvent,
  PostUpdateEvent,
  PreDrawEvent,
  PostDrawEvent,
  PreDebugDrawEvent,
  PostDebugDrawEvent,
  PauseEvent,
  ResumeEvent
} from "./events.js";
import { Logger } from "./util/log.js";
import { Timer } from "./timer.js";
import { TileMap } from "./tile-map/index.js";
import { Camera } from "./camera.js";
import { Actor } from "./actor.js";
import * as Util from "./util/util.js";
import { Trigger } from "./trigger.js";
import { SystemType } from "./entity-component-system/system.js";
import { World } from "./entity-component-system/world.js";
import { MotionSystem } from "./collision/motion-system.js";
import { CollisionSystem } from "./collision/collision-system.js";
import { Entity } from "./entity-component-system/entity.js";
import { GraphicsSystem } from "./graphics/graphics-system.js";
import { DebugSystem } from "./debug/debug-system.js";
import { PointerSystem } from "./input/pointer-system.js";
import { ActionsSystem } from "./actions/actions-system.js";
import { IsometricEntitySystem } from "./tile-map/isometric-entity-system.js";
import { OffscreenSystem } from "./graphics/offscreen-system.js";
import { PhysicsWorld } from "./collision/physics-world.js";
import { EventEmitter } from "./event-emitter.js";
import { InputHost } from "./input/input-host.js";
import { PointerScope } from "./input/pointer-scope.js";
import { getDefaultPhysicsConfig } from "./collision/physics-config.js";
import { PauseSystem } from "./util/pause-system.js";
import { FlickerSystem } from "./lighting/flicker-system.js";
import { LightingSystem } from "./lighting/lighting-system.js";
class PreLoadEvent {
}
const SceneEvents = {
  Initialize: "initialize",
  Activate: "activate",
  Deactivate: "deactivate",
  PreUpdate: "preupdate",
  PostUpdate: "postupdate",
  PreDraw: "predraw",
  PostDraw: "postdraw",
  PreDebugDraw: "predebugdraw",
  PostDebugDraw: "postdebugdraw",
  PreLoad: "preload",
  TransitionStart: "transitionstart",
  TransitionEnd: "transitionend",
  Pause: "pause",
  Resume: "resume",
  EntityAdded: "entityadded",
  EntityRemoved: "entityremoved"
};
function isSceneConstructor(x) {
  return !!x?.prototype && !!x?.prototype?.constructor?.name;
}
class Scene {
  constructor() {
    this._logger = Logger.getInstance();
    this.events = new EventEmitter();
    /**
     * Gets or sets the current camera for the scene
     */
    this.camera = new Camera();
    /**
     * The ECS world for the scene
     */
    this.world = new World(this);
    /**
     * The Excalibur physics world for the scene. Used to interact
     * with colliders included in the scene.
     *
     * Can be used to perform scene ray casts, track colliders, broadphase, and narrowphase.
     */
    this.physics = new PhysicsWorld(getDefaultPhysicsConfig());
    this._isInitialized = false;
    this._lastLightingEnabled = false;
    this._timers = [];
    this._cancelQueue = [];
    this.world.add(ActionsSystem);
    this.world.add(new MotionSystem(this.world, this.physics));
    this.world.add(new CollisionSystem(this.world, this.physics));
    this.world.add(PointerSystem);
    this.world.add(IsometricEntitySystem);
    this.world.add(OffscreenSystem);
    this.world.add(GraphicsSystem);
    this.world.add(DebugSystem);
    this.world.add(new PauseSystem(this));
  }
  /**
   * The actors in the current scene
   */
  get actors() {
    return this.world.entityManager.entities.filter((e) => {
      return e instanceof Actor;
    });
  }
  /**
   * The entities in the current scene
   */
  get entities() {
    return this.world.entityManager.entities;
  }
  /**
   * The triggers in the current scene
   */
  get triggers() {
    return this.world.entityManager.entities.filter((e) => {
      return e instanceof Trigger;
    });
  }
  /**
   * The {@apilink TileMap}s in the scene, if any
   */
  get tileMaps() {
    return this.world.entityManager.entities.filter((e) => {
      return e instanceof TileMap;
    });
  }
  get timers() {
    return this._timers;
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
  /**
   * Event hook to provide Scenes a way of loading scene specific resources.
   *
   * This is called before the Scene.onInitialize during scene transition. It will only ever fire once for a scene.
   * @param loader
   */
  onPreLoad(loader) {
  }
  /**
   * Event hook fired directly before transition, either "in" or "out" of the scene
   *
   * This overrides the Engine scene definition. However transitions specified in goToScene take highest precedence
   *
   * ```typescript
   * // Overrides all
   * Engine.goToScene('scene', { destinationIn: ..., sourceOut: ... });
   * ```
   *
   * This can be used to configure custom transitions for a scene dynamically
   */
  onTransition(direction) {
    return;
  }
  /**
   * This is called before the first update of the {@apilink Scene}. Initializes scene members like the camera. This method is meant to be
   * overridden. This is where initialization of child actors should take place.
   */
  onInitialize(engine) {
  }
  /**
   * This is called when the scene is made active and started. It is meant to be overridden,
   * this is where you should setup any DOM UI or event handlers needed for the scene.
   */
  onActivate(context) {
  }
  /**
   * This is called when the scene is made transitioned away from and stopped. It is meant to be overridden,
   * this is where you should cleanup any DOM UI or event handlers needed for the scene.
   * @returns Either data to pass to the next scene activation context as `previousSceneData` or nothing
   */
  onDeactivate(context) {
  }
  /**
   * Safe to override onPreUpdate lifecycle event handler. Synonymous with `.on('preupdate', (evt) =>{...})`
   *
   * `onPreUpdate` is called directly before a scene is updated.
   * @param engine reference to the engine
   * @param elapsed  Number of milliseconds elapsed since the last draw.
   */
  onPreUpdate(engine, elapsed) {
  }
  /**
   * Safe to override onPostUpdate lifecycle event handler. Synonymous with `.on('postupdate', (evt) =>{...})`
   *
   * `onPostUpdate` is called directly after a scene is updated.
   * @param engine reference to the engine
   * @param elapsed  Number of milliseconds elapsed since the last draw.
   */
  onPostUpdate(engine, elapsed) {
  }
  /**
   * Safe to override onPreDraw lifecycle event handler. Synonymous with `.on('predraw', (evt) =>{...})`
   *
   * `onPreDraw` is called directly before a scene is drawn.
   *
   */
  onPreDraw(ctx, elapsed) {
  }
  /**
   * Safe to override onPostDraw lifecycle event handler. Synonymous with `.on('postdraw', (evt) =>{...})`
   *
   * `onPostDraw` is called directly after a scene is drawn.
   *
   */
  onPostDraw(ctx, elapsed) {
  }
  /**
   * Initializes actors in the scene
   */
  _initializeChildren() {
    for (const child of this.entities) {
      child._initialize(this.engine);
    }
  }
  /**
   * Gets whether or not the {@apilink Scene} has been initialized
   */
  get isInitialized() {
    return this._isInitialized;
  }
  /**
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   *
   * Initializes the scene before the first update, meant to be called by engine not by users of
   * Excalibur
   * @internal
   */
  async _initialize(engine) {
    if (!this.isInitialized) {
      try {
        this.engine = engine;
        this.physics.config = this.engine.physics;
        this.input = new InputHost({
          global: engine.global,
          pointerTarget: engine.pointerScope === PointerScope.Canvas ? engine.canvas : document,
          grabWindowFocus: engine.grabWindowFocus,
          engine
        });
        this.camera._initialize(engine);
        this._lastLightingEnabled = this.engine.lighting.enabled;
        if (this._lastLightingEnabled) {
          if (!this.world.systemManager.get(FlickerSystem)) {
            this.world.add(new FlickerSystem());
          }
          if (!this.world.systemManager.get(LightingSystem)) {
            this.world.add(new LightingSystem());
          }
        }
        this.world.systemManager.initialize();
        for (const plugin of engine.plugins) {
          plugin.onScenePreInitialize?.(this);
        }
        await this.onInitialize(engine);
        this._initializeChildren();
        for (const plugin of engine.plugins) {
          plugin.onScenePostInitialize?.(this);
        }
        this._logger.debug("Scene.onInitialize", this, engine);
        this.events.emit("initialize", new InitializeEvent(engine, this));
      } catch (e) {
        this._logger.error(`Error during scene initialization for scene ${engine.director?.getSceneName(this)}!`);
        throw e;
      }
      this._isInitialized = true;
    }
  }
  /**
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   *
   * Activates the scene with the base behavior, then calls the overridable `onActivate` implementation.
   * @internal
   */
  async _activate(context) {
    try {
      this._logger.debug("Scene.onActivate", this);
      this.input.setEnabled(true);
      for (const plugin of this.engine.plugins) {
        plugin.onScenePreActivate?.(this);
      }
      await this.onActivate(context);
      for (const plugin of this.engine.plugins) {
        plugin.onScenePostActivate?.(this);
      }
    } catch (e) {
      this._logger.error(`Error during scene activation for scene ${this.engine?.director?.getSceneName(this)}!`);
      throw e;
    }
  }
  /**
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   *
   * Deactivates the scene with the base behavior, then calls the overridable `onDeactivate` implementation.
   * @internal
   */
  async _deactivate(context) {
    this._logger.debug("Scene.onDeactivate", this);
    for (const plugin of this.engine.plugins) {
      plugin.onScenePreDeactivate?.(this);
    }
    this.input.setEnabled(false);
    const result = await this.onDeactivate(context);
    this.world.entityManager.findEntitiesForRemoval();
    this.world.entityManager.processComponentRemovals();
    this.world.entityManager.processEntityRemovals();
    for (const plugin of this.engine.plugins) {
      plugin.onScenePostDeactivate?.(this);
    }
    return result;
  }
  /**
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   *
   * Internal _preupdate handler for {@apilink onPreUpdate} lifecycle event
   * @internal
   */
  _preupdate(engine, elapsed) {
    this.emit("preupdate", new PreUpdateEvent(engine, elapsed, this));
    this.onPreUpdate(engine, elapsed);
  }
  /**
   *  It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   *
   * Internal _preupdate handler for {@apilink onPostUpdate} lifecycle event
   * @internal
   */
  _postupdate(engine, elapsed) {
    this.emit("postupdate", new PostUpdateEvent(engine, elapsed, this));
    this.onPostUpdate(engine, elapsed);
  }
  /**
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   *
   * Internal _predraw handler for {@apilink onPreDraw} lifecycle event
   * @internal
   */
  _predraw(ctx, elapsed) {
    this.emit("predraw", new PreDrawEvent(ctx, elapsed, this));
    this.onPreDraw(ctx, elapsed);
  }
  /**
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   *
   * Internal _postdraw handler for {@apilink onPostDraw} lifecycle event
   * @internal
   */
  _postdraw(ctx, elapsed) {
    this.emit("postdraw", new PostDrawEvent(ctx, elapsed, this));
    this.onPostDraw(ctx, elapsed);
  }
  _checkEnableDisableSystems() {
    if (this.engine.lighting.enabled !== this._lastLightingEnabled) {
      this._lastLightingEnabled = this.engine.lighting.enabled;
      if (this._lastLightingEnabled) {
        if (!this.world.systemManager.get(FlickerSystem)) {
          this.world.add(new FlickerSystem());
        }
        if (!this.world.systemManager.get(LightingSystem)) {
          this.world.add(new LightingSystem());
        }
      } else {
        const flicker = this.world.systemManager.get(FlickerSystem);
        if (flicker) {
          this.world.remove(flicker);
        }
        const lighting = this.world.systemManager.get(LightingSystem);
        if (lighting) {
          this.world.remove(lighting);
        }
      }
    }
  }
  /**
   * Updates all the actors and timers in the scene. Called by the {@apilink Engine}.
   * @param engine  Reference to the current Engine
   * @param elapsed   The number of milliseconds since the last update
   */
  update(engine, elapsed) {
    if (!this.isInitialized) {
      this._logger.warnOnce(`Scene update called before initialize for scene ${engine.director?.getSceneName(this)}!`);
      return;
    }
    this._preupdate(engine, elapsed);
    let i, len;
    for (i = 0, len = this._cancelQueue.length; i < len; i++) {
      this.removeTimer(this._cancelQueue[i]);
    }
    this._cancelQueue.length = 0;
    for (const timer of this._timers) {
      timer.update(elapsed);
    }
    this._checkEnableDisableSystems();
    this.world.update(SystemType.Update, elapsed);
    if (this.camera) {
      this.camera.update(engine, elapsed);
    }
    this._collectActorStats(engine);
    this._postupdate(engine, elapsed);
    this.input.update();
  }
  /**
   * Draws all the actors in the Scene. Called by the {@apilink Engine}.
   * @param ctx    The current rendering context
   * @param elapsed  The number of milliseconds since the last draw
   */
  draw(ctx, elapsed) {
    if (!this.isInitialized) {
      this._logger.warnOnce(`Scene draw called before initialize!`);
      return;
    }
    this._predraw(ctx, elapsed);
    this.world.update(SystemType.Draw, elapsed);
    if (this.engine?.isDebug) {
      this.debugDraw(ctx);
    }
    this._postdraw(ctx, elapsed);
  }
  /**
   * Draws all the actors' debug information in the Scene. Called by the {@apilink Engine}.
   * @param ctx  The current rendering context
   */
  /* istanbul ignore next */
  debugDraw(ctx) {
    this.emit("predebugdraw", new PreDebugDrawEvent(ctx, this));
    this.emit("postdebugdraw", new PostDebugDrawEvent(ctx, this));
  }
  /**
   * Checks whether an actor is contained in this scene or not
   */
  contains(actor) {
    return this.actors.indexOf(actor) > -1;
  }
  add(entity) {
    this.emit("entityadded", { target: entity });
    if (entity instanceof Timer) {
      if (!Util.contains(this._timers, entity)) {
        this.addTimer(entity);
      }
      return;
    }
    this.world.add(entity);
    entity.scene = this;
  }
  /**
   * Removes an {@apilink Entity} (Actor, TileMap, Trigger, etc) or {@apilink Timer} from it's current scene
   * and adds it to this scene.
   *
   * Useful if you want to have an object be present in only 1 scene at a time.
   * @param entity
   */
  transfer(entity) {
    let scene = null;
    if (entity instanceof Entity && entity.scene && entity.scene !== this) {
      scene = entity.scene;
      entity.scene.world.remove(entity, false);
    }
    if (entity instanceof Timer && entity.scene) {
      scene = entity.scene;
      entity.scene.removeTimer(entity);
    }
    if (scene) {
      scene.emit("entityremoved", { target: entity });
    }
    this.add(entity);
  }
  remove(entity) {
    this.emit("entityremoved", { target: entity });
    if (entity instanceof Entity) {
      if (entity.isActive) {
        entity.kill();
      }
      this.world.remove(entity);
    }
    if (entity instanceof Timer) {
      this.removeTimer(entity);
    }
  }
  /**
   * Removes all entities and timers from the scene, optionally indicate whether deferred should or shouldn't be used.
   *
   * By default entities use deferred removal
   * @param deferred
   */
  clear(deferred = true) {
    for (let i = this.entities.length - 1; i >= 0; i--) {
      this.world.remove(this.entities[i], deferred);
    }
    for (let i = this.timers.length - 1; i >= 0; i--) {
      this.removeTimer(this.timers[i]);
    }
  }
  /**
   * Adds a {@apilink Timer} to the scene
   * @param timer  The timer to add
   */
  addTimer(timer) {
    this._timers.push(timer);
    timer.scene = this;
    return timer;
  }
  /**
   * Removes a {@apilink Timer} from the scene.
   * @warning Can be dangerous, use {@apilink cancelTimer} instead
   * @param timer  The timer to remove
   */
  removeTimer(timer) {
    const i = this._timers.indexOf(timer);
    if (i !== -1) {
      this._timers.splice(i, 1);
    }
    return timer;
  }
  /**
   * Cancels a {@apilink Timer}, removing it from the scene nicely
   * @param timer  The timer to cancel
   */
  cancelTimer(timer) {
    this._cancelQueue.push(timer);
    return timer;
  }
  /**
   * Tests whether a {@apilink Timer} is active in the scene
   */
  isTimerActive(timer) {
    return this._timers.indexOf(timer) > -1 && !timer.isComplete;
  }
  get isCurrentScene() {
    if (this.engine) {
      return this.engine.currentScene === this;
    }
    return false;
  }
  _collectActorStats(engine) {
    const actors = this.actors;
    for (let i = 0; i < actors.length; i++) {
      const actor = actors[i];
      if (actor instanceof ScreenElement) {
        engine.stats.currFrame.actors.ui++;
      }
      engine.stats.currFrame.actors.alive++;
      for (let j = 0; j < actor.children.length; j++) {
        const child = actor.children[j];
        if (isScreenElement(child)) {
          engine.stats.currFrame.actors.ui++;
        } else {
          engine.stats.currFrame.actors.alive++;
        }
      }
    }
  }
  pause() {
    this.events.emit("pause", new PauseEvent(this));
  }
  resume() {
    this.events.emit("resume", new ResumeEvent(this));
  }
}
export {
  PreLoadEvent,
  Scene,
  SceneEvents,
  isSceneConstructor
};

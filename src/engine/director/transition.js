import { Future } from "../util/future.js";
import { Entity, TransformComponent } from "../entity-component-system/index.js";
import { GraphicsComponent } from "../graphics/index.js";
import { CoordPlane } from "../math/coord-plane.js";
import { Vector } from "../math/vector.js";
import { clamp } from "../math/util.js";
import { coroutine } from "../util/coroutine.js";
import { Logger } from "../util/log.js";
import { linear } from "../math/easings.js";
import { lerp } from "../math/index.js";
class Transition extends Entity {
  constructor(options) {
    super();
    this._logger = Logger.getInstance();
    this.transform = new TransformComponent();
    this.graphics = new GraphicsComponent();
    this._completeFuture = new Future();
    // State needs to be reset between uses
    this.hasStarted = false;
    this._currentDistance = 0;
    this._currentProgress = 0;
    this.done = this._completeFuture.promise;
    this.name = `Transition#${this.id}`;
    this.duration = options.duration;
    this.easing = options.easing ?? linear;
    this.direction = options.direction ?? "out";
    this.hideLoader = options.hideLoader ?? false;
    this.blockInput = options.blockInput ?? false;
    this.transform.coordPlane = CoordPlane.Screen;
    this.transform.pos = Vector.Zero;
    this.transform.z = Infinity;
    this.graphics.anchor = Vector.Zero;
    this.addComponent(this.transform);
    this.addComponent(this.graphics);
    if (this.direction === "out") {
      this._currentProgress = 0;
    } else {
      this._currentProgress = 1;
    }
  }
  /**
   * Returns a number between [0, 1] indicating what state the transition is in.
   *
   * * For 'out' direction transitions start at 0 and end at 1
   * * For 'in' direction transitions start at 1 and end at 0
   */
  get progress() {
    return this._currentProgress;
  }
  get distance() {
    return this._currentDistance;
  }
  get isComplete() {
    if (this.direction === "out") {
      return this.progress >= 1;
    } else {
      return this.progress <= 0;
    }
  }
  /**
   * Overridable lifecycle method, called before each update.
   *
   * **WARNING BE SURE** to call `super.updateTransition()` if overriding in your own custom implementation
   * @param engine
   * @param elapsed The elapsed time in milliseconds since the last frame
   */
  updateTransition(engine, elapsed) {
    if (this.isComplete) {
      return;
    }
    this._currentDistance += clamp(elapsed / this.duration, 0, 1);
    if (this._currentDistance >= 1) {
      this._currentDistance = 1;
    }
    if (this.direction === "out") {
      this._currentProgress = clamp(lerp(0, 1, this.easing(this._currentDistance)), 0, 1);
    } else {
      this._currentProgress = clamp(lerp(1, 0, this.easing(this._currentDistance)), 0, 1);
    }
  }
  /**
   * Overridable lifecycle method, called right before the previous scene has deactivated.
   *
   * This gives incoming transition a chance to grab info from previous scene if desired
   * @param scene
   */
  async onPreviousSceneDeactivate(scene) {
  }
  /**
   * Overridable lifecycle method, called once at the beginning of the transition
   *
   * `progress` is given between 0 and 1
   * @param progress
   */
  onStart(progress) {
  }
  /**
   * Overridable lifecycle method, called every frame of the transition
   *
   * `progress` is given between 0 and 1
   * @param progress
   */
  onUpdate(progress) {
  }
  /**
   * Overridable lifecycle method, called at the end of the transition,
   *
   * `progress` is given between 0 and 1
   * @param progress
   */
  onEnd(progress) {
  }
  /**
   * Overridable lifecycle method, called when the transition is reset
   *
   * Use this to override and provide your own reset logic for internal state in custom transition implementations
   */
  onReset() {
  }
  /**
   * reset() is called by the engine to reset transitions
   */
  reset() {
    this.hasStarted = false;
    this._completeFuture = new Future();
    this.done = this._completeFuture.promise;
    this._currentDistance = 0;
    if (this.direction === "out") {
      this._currentProgress = 0;
    } else {
      this._currentProgress = 1;
    }
    this.onReset();
  }
  /**
   * @internal
   */
  _addToTargetScene(engine, targetScene) {
    const currentScene = targetScene;
    if (this.hasStarted) {
      this._logger.warn(`Attempted to add a transition ${this.name} that is already playing.`);
    }
    if (currentScene.world.entityManager.getById(this.id)) {
      return this._co;
    }
    this._engine = engine;
    currentScene.add(this);
    this._co = coroutine(
      this,
      engine,
      function* () {
        while (!this.isComplete) {
          const elapsed = yield;
          this.updateTransition(this._engine, elapsed);
          this._execute();
        }
      },
      {
        autostart: false
      }
    );
    return this._co;
  }
  /**
   * Called internally by excalibur to swap scenes with transition
   * @internal
   */
  async _play() {
    if (this.hasStarted) {
      this.reset();
      this._logger.warn(`Attempted to play a transition ${this.name} that is already playing, reset transition.`);
    }
    if (!this._engine || !this._co) {
      this.reset();
      this._logger.warn(`Attempted to play a transition ${this.name} that hasn't been added`);
    }
    if (this._co) {
      await this._co.start();
    }
  }
  /**
   * execute() is called by the engine every frame to update the Transition lifecycle onStart/onUpdate/onEnd
   * @internal
   */
  _execute() {
    if (!this.isInitialized) {
      return;
    }
    if (!this.hasStarted) {
      this.hasStarted = true;
      this.onStart(this.progress);
    }
    this.onUpdate(this.progress);
    if (this.isComplete && !this._completeFuture.isComplete) {
      this.onEnd(this.progress);
      this._completeFuture.resolve();
    }
  }
}
export {
  Transition
};

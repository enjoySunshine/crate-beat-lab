import { ActionContext } from "./action-context.js";
import { Component } from "../entity-component-system/component.js";
import { MotionComponent } from "../entity-component-system/components/motion-component.js";
import { TransformComponent } from "../entity-component-system/components/transform-component.js";
class ActionsComponent extends Component {
  constructor() {
    super(...arguments);
    this.dependencies = [TransformComponent, MotionComponent];
    this._ctx = null;
  }
  static {
    // @ts-ignore
    this._NAME = "ActionsComponent";
  }
  onAdd(entity) {
    this._ctx = new ActionContext(entity);
  }
  onRemove() {
    this._ctx = null;
  }
  _getCtx() {
    if (!this._ctx) {
      throw new Error("Actions component not attached to an entity, no context available");
    }
    return this._ctx;
  }
  /**
   * Returns the internal action queue
   * @returns action queue
   */
  getQueue() {
    if (!this._ctx) {
      throw new Error("Actions component not attached to an entity, no queue available");
    }
    return this._ctx.getQueue();
  }
  /**
   * Runs a specific action in the action queue
   * @param action
   */
  runAction(action) {
    if (!this._ctx) {
      throw new Error("Actions component not attached to an entity, cannot run action");
    }
    return this._ctx.runAction(action);
  }
  /**
   * Updates the internal action context, performing action and moving through the internal queue
   * @param elapsed The elapsed time in milliseconds since the last frame
   */
  update(elapsed) {
    return this._ctx?.update(elapsed);
  }
  /**
   * Clears all queued actions from the Actor
   */
  clearActions() {
    this._ctx?.clearActions();
  }
  /**
   * Animates an actor with a specified bezier curve by an offset to the current position, the start point is assumed
   * to be the actors current position
   * @param options
   */
  curveBy(options) {
    return this._getCtx().curveBy.apply(this._ctx, [options]);
  }
  /**
   * Animates an actor with a specified bezier curve to an absolute world space coordinate, the start point is assumed
   * to be the actors current position
   * @param options
   */
  curveTo(options) {
    return this._getCtx().curveTo.apply(this._ctx, [options]);
  }
  moveTo(xOrPosOrOptions, yOrSpeed, speedOrUndefined) {
    return this._getCtx().moveTo.apply(this._ctx, [xOrPosOrOptions, yOrSpeed, speedOrUndefined]);
  }
  moveBy(xOffsetOrVectorOptions, yOffsetOrSpeed, speedOrUndefined) {
    return this._getCtx().moveBy.apply(this._ctx, [xOffsetOrVectorOptions, yOffsetOrSpeed, speedOrUndefined]);
  }
  rotateTo(angle, speed, rotationType) {
    return this._getCtx().rotateTo.apply(this._ctx, [angle, speed, rotationType]);
  }
  rotateBy(angleRadiansOffsetOrOptions, speed, rotationType) {
    return this._getCtx().rotateBy.apply(this._ctx, [angleRadiansOffsetOrOptions, speed, rotationType]);
  }
  scaleTo(sizeXOrVectorOrOptions, sizeYOrSpeed, speedXOrUndefined, speedYOrUndefined) {
    return this._getCtx().scaleTo.apply(this._ctx, [sizeXOrVectorOrOptions, sizeYOrSpeed, speedXOrUndefined, speedYOrUndefined]);
  }
  scaleBy(sizeOffsetXOrVectorOrOptions, sizeOffsetYOrSpeed, speed) {
    return this._getCtx().scaleBy.apply(this._ctx, [sizeOffsetXOrVectorOrOptions, sizeOffsetYOrSpeed, speed]);
  }
  /**
   * This method will cause an actor to blink (become visible and not
   * visible). Optionally, you may specify the number of blinks. Specify the amount of time
   * the actor should be visible per blink, and the amount of time not visible.
   * This method is part of the actor 'Action' fluent API allowing action chaining.
   * @param timeVisible     The amount of time to stay visible per blink in milliseconds
   * @param timeNotVisible  The amount of time to stay not visible per blink in milliseconds
   * @param numBlinks       The number of times to blink
   */
  blink(timeVisible, timeNotVisible, numBlinks) {
    return this._getCtx().blink(timeVisible, timeNotVisible, numBlinks);
  }
  /**
   * This method will cause an actor's opacity to change from its current value
   * to the provided value by a specified time (in milliseconds). This method is
   * part of the actor 'Action' fluent API allowing action chaining.
   * @param opacity  The ending opacity
   * @param duration     The time it should take to fade the actor (in milliseconds)
   */
  fade(opacity, duration) {
    return this._getCtx().fade(opacity, duration);
  }
  /**
   * This will cause an actor to flash a specific color for a period of time
   * @param color
   * @param duration The duration in milliseconds
   */
  flash(color, duration = 1e3) {
    return this._getCtx().flash(color, duration);
  }
  /**
   * This method will delay the next action from executing for a certain
   * amount of time (in milliseconds). This method is part of the actor
   * 'Action' fluent API allowing action chaining.
   * @param duration  The amount of time to delay the next action in the queue from executing in milliseconds
   */
  delay(duration) {
    return this._getCtx().delay(duration);
  }
  /**
   * This method will add an action to the queue that will remove the actor from the
   * scene once it has completed its previous  Any actions on the
   * action queue after this action will not be executed.
   */
  die() {
    return this._getCtx().die();
  }
  /**
   * This method allows you to call an arbitrary method as the next action in the
   * action queue. This is useful if you want to execute code in after a specific
   * action, i.e An actor arrives at a destination after traversing a path
   */
  callMethod(method) {
    return this._getCtx().callMethod(method);
  }
  /**
   * This method will cause the actor to repeat all of the actions built in
   * the `repeatBuilder` callback. If the number of repeats
   * is not specified it will repeat forever. This method is part of
   * the actor 'Action' fluent API allowing action chaining
   *
   * ```typescript
   * // Move up in a zig-zag by repeated moveBy's
   * actor.actions.repeat(repeatCtx => {
   * repeatCtx.moveBy(10, 0, 10);
   * repeatCtx.moveBy(0, 10, 10);
   * }, 5);
   * ```
   * @param repeatBuilder The builder to specify the repeatable list of actions
   * @param times  The number of times to repeat all the previous actions in the action queue. If nothing is specified the actions
   * will repeat forever
   */
  repeat(repeatBuilder, times) {
    return this._getCtx().repeat(repeatBuilder, times);
  }
  /**
   * This method will cause the actor to repeat all of the actions built in
   * the `repeatBuilder` callback. If the number of repeats
   * is not specified it will repeat forever. This method is part of
   * the actor 'Action' fluent API allowing action chaining
   *
   * ```typescript
   * // Move up in a zig-zag by repeated moveBy's
   * actor.actions.repeat(repeatCtx => {
   * repeatCtx.moveBy(10, 0, 10);
   * repeatCtx.moveBy(0, 10, 10);
   * }, 5);
   * ```
   * @param repeatBuilder The builder to specify the repeatable list of actions
   */
  repeatForever(repeatBuilder) {
    return this._getCtx().repeatForever(repeatBuilder);
  }
  /**
   * This method will cause the entity to follow another at a specified distance
   * @param entity           The entity to follow
   * @param followDistance  The distance to maintain when following, if not specified the actor will follow at the current distance.
   */
  follow(entity, followDistance) {
    return this._getCtx().follow(entity, followDistance);
  }
  /**
   * This method will cause the entity to move towards another until they
   * collide "meet" at a specified speed.
   * @param entity  The entity to meet
   * @param speed  The speed in pixels per second to move, if not specified it will match the speed of the other actor
   */
  meet(entity, speed) {
    return this._getCtx().meet(entity, speed);
  }
  /**
   * Returns a promise that resolves when the current action queue up to now
   * is finished.
   */
  toPromise() {
    return this._getCtx().toPromise();
  }
}
export {
  ActionsComponent
};

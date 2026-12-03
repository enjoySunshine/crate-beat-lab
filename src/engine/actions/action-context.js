import { ActionQueue } from "./action-queue.js";
import { Repeat } from "./action/repeat.js";
import { RepeatForever } from "./action/repeat-forever.js";
import { isMoveByOptions, MoveBy, MoveByWithOptions } from "./action/move-by.js";
import { isMoveToOptions, MoveTo, MoveToWithOptions } from "./action/move-to.js";
import { RotateTo, RotateToWithOptions } from "./action/rotate-to.js";
import { RotateBy, RotateByWithOptions } from "./action/rotate-by.js";
import { isScaleToOptions, ScaleTo, ScaleToWithOptions } from "./action/scale-to.js";
import { isScaleByOptions, ScaleBy, ScaleByWithOptions } from "./action/scale-by.js";
import { CallMethod } from "./action/call-method.js";
import { Blink } from "./action/blink.js";
import { Fade } from "./action/fade.js";
import { Delay } from "./action/delay.js";
import { Die } from "./action/die.js";
import { Follow } from "./action/follow.js";
import { Meet } from "./action/meet.js";
import { Vector } from "../math/index.js";
import { Flash } from "./action/flash.js";
import { CurveTo } from "./action/curve-to.js";
import { CurveBy } from "./action/curve-by.js";
import { Logger } from "../util/index.js";
class ActionContext {
  constructor(entity) {
    this._entity = entity;
    this._queue = new ActionQueue(entity);
  }
  getQueue() {
    return this._queue;
  }
  update(elapsed) {
    this._queue.update(elapsed);
  }
  /**
   * Clears all queued actions from the Actor
   */
  clearActions() {
    this._queue.clearActions();
  }
  runAction(action) {
    action.reset();
    this._queue.add(action);
    return this;
  }
  /**
   * Animates an actor with a specified bezier curve by an offset to the current position, the start point is assumed
   * to be the actors current position
   * @param options
   */
  curveBy(options) {
    this._queue.add(new CurveBy(this._entity, options));
    return this;
  }
  /**
   * Animates an actor with a specified bezier curve to an absolute world space coordinate, the start point is assumed
   * to be the actors current position
   * @param options
   */
  curveTo(options) {
    this._queue.add(new CurveTo(this._entity, options));
    return this;
  }
  moveTo(xOrPosOrOptions, yOrSpeed, speedOrUndefined) {
    let x = 0;
    let y = 0;
    let speed = 0;
    if (xOrPosOrOptions instanceof Vector) {
      x = xOrPosOrOptions.x;
      y = xOrPosOrOptions.y;
      speed = +(yOrSpeed ?? 0);
      this._queue.add(new MoveTo(this._entity, x, y, speed));
    } else if (typeof xOrPosOrOptions === "number" && typeof yOrSpeed === "number" && typeof speedOrUndefined === "number") {
      x = xOrPosOrOptions;
      y = yOrSpeed;
      speed = speedOrUndefined;
      this._queue.add(new MoveTo(this._entity, x, y, speed));
    } else if (isMoveToOptions(xOrPosOrOptions)) {
      this._queue.add(new MoveToWithOptions(this._entity, xOrPosOrOptions));
    }
    return this;
  }
  moveBy(xOffsetOrVectorOrOptions, yOffsetOrSpeed, speedOrUndefined) {
    let xOffset = 0;
    let yOffset = 0;
    let speed = 0;
    if (xOffsetOrVectorOrOptions instanceof Vector && typeof yOffsetOrSpeed === "number") {
      xOffset = xOffsetOrVectorOrOptions.x;
      yOffset = xOffsetOrVectorOrOptions.y;
      speed = yOffsetOrSpeed;
      this._queue.add(new MoveBy(this._entity, xOffset, yOffset, speed));
    } else if (typeof xOffsetOrVectorOrOptions === "number" && typeof yOffsetOrSpeed === "number" && typeof speedOrUndefined === "number") {
      xOffset = xOffsetOrVectorOrOptions;
      yOffset = yOffsetOrSpeed;
      speed = speedOrUndefined;
      this._queue.add(new MoveBy(this._entity, xOffset, yOffset, speed));
    } else if (isMoveByOptions(xOffsetOrVectorOrOptions)) {
      this._queue.add(new MoveByWithOptions(this._entity, xOffsetOrVectorOrOptions));
    }
    return this;
  }
  rotateTo(angleRadiansOrOptions, speed, rotationType) {
    if (typeof angleRadiansOrOptions === "number" && typeof speed === "number") {
      this._queue.add(new RotateTo(this._entity, angleRadiansOrOptions, speed, rotationType));
    } else if (typeof angleRadiansOrOptions === "object") {
      this._queue.add(new RotateToWithOptions(this._entity, angleRadiansOrOptions));
    }
    return this;
  }
  rotateBy(angleRadiansOffsetOrOptions, speed, rotationType) {
    if (typeof angleRadiansOffsetOrOptions === "object") {
      this._queue.add(new RotateByWithOptions(this._entity, angleRadiansOffsetOrOptions));
    } else {
      this._queue.add(new RotateBy(this._entity, angleRadiansOffsetOrOptions, speed, rotationType));
    }
    return this;
  }
  scaleTo(sizeXOrVectorOrOptions, sizeYOrSpeed, speedXOrUndefined, speedYOrUndefined) {
    let sizeX = 1;
    let sizeY = 1;
    let speedX = 0;
    let speedY = 0;
    if (isScaleToOptions(sizeXOrVectorOrOptions)) {
      this._queue.add(new ScaleToWithOptions(this._entity, sizeXOrVectorOrOptions));
      return this;
    }
    if (sizeXOrVectorOrOptions instanceof Vector && sizeYOrSpeed instanceof Vector) {
      sizeX = sizeXOrVectorOrOptions.x;
      sizeY = sizeXOrVectorOrOptions.y;
      speedX = sizeYOrSpeed.x;
      speedY = sizeYOrSpeed.y;
    }
    if (typeof sizeXOrVectorOrOptions === "number" && typeof sizeYOrSpeed === "number") {
      sizeX = sizeXOrVectorOrOptions;
      sizeY = sizeYOrSpeed;
      speedX = speedXOrUndefined;
      speedY = speedYOrUndefined;
    }
    this._queue.add(new ScaleTo(this._entity, sizeX, sizeY, speedX, speedY));
    return this;
  }
  scaleBy(sizeOffsetXOrVectorOrOptions, sizeOffsetYOrSpeed, speed) {
    if (isScaleByOptions(sizeOffsetXOrVectorOrOptions)) {
      this._queue.add(new ScaleByWithOptions(this._entity, sizeOffsetXOrVectorOrOptions));
      return this;
    }
    let sizeOffsetX = 1;
    let sizeOffsetY = 1;
    if (sizeOffsetXOrVectorOrOptions instanceof Vector) {
      sizeOffsetX = sizeOffsetXOrVectorOrOptions.x;
      sizeOffsetY = sizeOffsetXOrVectorOrOptions.y;
      speed = sizeOffsetYOrSpeed;
    }
    if (typeof sizeOffsetXOrVectorOrOptions === "number" && typeof sizeOffsetYOrSpeed === "number") {
      sizeOffsetX = sizeOffsetXOrVectorOrOptions;
      sizeOffsetY = sizeOffsetYOrSpeed;
    }
    this._queue.add(new ScaleBy(this._entity, sizeOffsetX, sizeOffsetY, speed));
    return this;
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
  blink(timeVisible, timeNotVisible, numBlinks = 1) {
    this._queue.add(new Blink(this._entity, timeVisible, timeNotVisible, numBlinks));
    return this;
  }
  /**
   * This method will cause an actor's opacity to change from its current value
   * to the provided value by a specified time (in milliseconds). This method is
   * part of the actor 'Action' fluent API allowing action chaining.
   * @param opacity  The ending opacity
   * @param duration     The time it should take to fade the actor (in milliseconds)
   */
  fade(opacity, duration) {
    this._queue.add(new Fade(this._entity, opacity, duration));
    return this;
  }
  /**
   * This will cause an actor to flash a specific color for a period of time
   * @param color
   * @param duration The duration in milliseconds
   */
  flash(color, duration = 1e3) {
    this._queue.add(new Flash(this._entity, color, duration));
    return this;
  }
  /**
   * This method will delay the next action from executing for a certain
   * amount of time (in milliseconds). This method is part of the actor
   * 'Action' fluent API allowing action chaining.
   * @param duration  The amount of time to delay the next action in the queue from executing in milliseconds
   */
  delay(duration) {
    this._queue.add(new Delay(duration));
    return this;
  }
  /**
   * This method will add an action to the queue that will remove the actor from the
   * scene once it has completed its previous  Any actions on the
   * action queue after this action will not be executed.
   */
  die() {
    this._queue.add(new Die(this._entity));
    return this;
  }
  /**
   * This method allows you to call an arbitrary method as the next action in the
   * action queue. This is useful if you want to execute code in after a specific
   * action, i.e An actor arrives at a destination after traversing a path
   */
  callMethod(method) {
    this._queue.add(new CallMethod(method));
    return this;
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
    if (!times) {
      this.repeatForever(repeatBuilder);
      return this;
    }
    this._queue.add(new Repeat(this._entity, repeatBuilder, times));
    return this;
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
    this._queue.add(new RepeatForever(this._entity, repeatBuilder));
    return this;
  }
  /**
   * This method will cause the entity to follow another at a specified distance
   * @param entity           The entity to follow
   * @param followDistance  The distance to maintain when following, if not specified the actor will follow at the current distance.
   */
  follow(entity, followDistance) {
    if (!entity) {
      Logger.getInstance().warn(`Entity does not exist when calling .follow() action`);
      return this;
    }
    if (followDistance === void 0) {
      this._queue.add(new Follow(this._entity, entity));
    } else {
      this._queue.add(new Follow(this._entity, entity, followDistance));
    }
    return this;
  }
  /**
   * This method will cause the entity to move towards another until they
   * collide "meet" at a specified speed.
   * @param entity  The entity to meet
   * @param speed  The speed in pixels per second to move, if not specified it will match the speed of the other actor
   * @param tolerance  The tolerance in pixels to meet, if not specified it will be 1 pixel
   */
  meet(entity, speed, tolerance) {
    if (!entity) {
      Logger.getInstance().warn(`Entity does not exist when calling .meet() action`);
      return this;
    }
    if (speed === void 0 && tolerance === void 0) {
      this._queue.add(new Meet(this._entity, entity));
    } else if (tolerance === void 0) {
      this._queue.add(new Meet(this._entity, entity, speed));
    } else {
      this._queue.add(new Meet(this._entity, entity, speed, tolerance));
    }
    return this;
  }
  /**
   * Returns a promise that resolves when the current action queue up to now
   * is finished.
   */
  toPromise() {
    const temp = new Promise((resolve) => {
      this._queue.add(
        new CallMethod(() => {
          resolve();
        })
      );
    });
    return temp;
  }
}
export {
  ActionContext
};

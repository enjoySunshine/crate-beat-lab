import { Graphic } from "./graphic.js";
import { Logger } from "../util/log.js";
import { clamp } from "../math/util.js";
import { EventEmitter } from "../event-emitter.js";
var AnimationDirection = /* @__PURE__ */ ((AnimationDirection2) => {
  AnimationDirection2["Forward"] = "forward";
  AnimationDirection2["Backward"] = "backward";
  return AnimationDirection2;
})(AnimationDirection || {});
var AnimationStrategy = /* @__PURE__ */ ((AnimationStrategy2) => {
  AnimationStrategy2["End"] = "end";
  AnimationStrategy2["Loop"] = "loop";
  AnimationStrategy2["PingPong"] = "pingpong";
  AnimationStrategy2["Freeze"] = "freeze";
  return AnimationStrategy2;
})(AnimationStrategy || {});
const AnimationEvents = {
  Frame: "frame",
  Loop: "loop",
  End: "end"
};
class Animation extends Graphic {
  constructor(options) {
    super(options);
    this.events = new EventEmitter();
    this.frames = [];
    this.strategy = "loop" /* Loop */;
    /**
     * Default duration of each frame in milliseconds
     */
    this.frameDuration = 100;
    this.shouldAlwaysTick = false;
    this._idempotencyToken = -1;
    this._firstTick = true;
    this._currentFrame = 0;
    this._timeLeftInFrame = 0;
    this._pingPongDirection = 1;
    this._done = false;
    this._playing = true;
    this._speed = 1;
    this._wasResetDuringFrameCalc = false;
    this._reversed = false;
    this.frames = options.frames;
    this.speed = options.speed ?? this.speed;
    this.strategy = options.strategy ?? this.strategy;
    this.frameDuration = options.totalDuration ? options.totalDuration / this.frames.length : options.frameDuration ?? this.frameDuration;
    this.data = options.data ? new Map(Object.entries(options.data)) : /* @__PURE__ */ new Map();
    this.shouldAlwaysTick = options.shouldAlwaysTick ?? this.shouldAlwaysTick;
    if (options.reverse) {
      this.reverse();
    }
    this.goToFrame(0);
  }
  static {
    this._LOGGER = Logger.getInstance();
  }
  clone() {
    const ctor = this.constructor;
    const clone = new ctor({
      frames: this.frames.map((f) => ({ ...f })),
      frameDuration: this.frameDuration,
      speed: this.speed,
      strategy: this.strategy,
      shouldAlwaysTick: this.shouldAlwaysTick,
      data: Object.fromEntries(this.data),
      ...this.cloneGraphicOptions()
    });
    clone._reversed = this._reversed;
    return clone;
  }
  get width() {
    const maybeFrame = this.currentFrame;
    if (maybeFrame && maybeFrame.graphic) {
      return Math.abs(maybeFrame.graphic.width * this.scale.x);
    }
    return 0;
  }
  get height() {
    const maybeFrame = this.currentFrame;
    if (maybeFrame && maybeFrame.graphic) {
      return Math.abs(maybeFrame.graphic.height * this.scale.y);
    }
    return 0;
  }
  /**
   * Create an Animation from a {@apilink SpriteSheet}, a list of indices into the sprite sheet, a duration per frame
   * and optional {@apilink AnimationStrategy}
   *
   * Example:
   * ```typescript
   * const spriteSheet = SpriteSheet.fromImageSource({...});
   *
   * const anim = Animation.fromSpriteSheet(spriteSheet, range(0, 5), 200, AnimationStrategy.Loop);
   * ```
   * @param spriteSheet ex.SpriteSheet
   * @param spriteSheetIndex 0 based index from left to right, top down (row major order) of the ex.SpriteSheet
   * @param durationPerFrame duration per frame in milliseconds
   * @param strategy Optional strategy, default AnimationStrategy.Loop
   */
  static fromSpriteSheet(spriteSheet, spriteSheetIndex, durationPerFrame, strategy = "loop" /* Loop */, data) {
    const maxIndex = spriteSheet.sprites.length - 1;
    const validIndices = [];
    const invalidIndices = [];
    spriteSheetIndex.forEach((index) => {
      if (index < 0 || index > maxIndex) {
        invalidIndices.push(index);
      } else {
        validIndices.push(index);
      }
    });
    if (invalidIndices.length) {
      Animation._LOGGER.warn(
        `Indices into SpriteSheet were provided that don't exist: frames ${invalidIndices.join(",")} will not be shown`
      );
    }
    return new this({
      frames: validIndices.map((validIndex) => ({
        graphic: spriteSheet.sprites[validIndex],
        duration: durationPerFrame
      })),
      strategy,
      data
    });
  }
  /**
   * Create an {@apilink Animation} from a {@apilink SpriteSheet} given a list of coordinates
   *
   * Example:
   * ```typescript
   * const spriteSheet = SpriteSheet.fromImageSource({...});
   *
   * const anim = Animation.fromSpriteSheetCoordinates({
   *  spriteSheet,
   *  frameCoordinates: [
   *    {x: 0, y: 5, duration: 100, options { flipHorizontal: true }},
   *    {x: 1, y: 5, duration: 200},
   *    {x: 2, y: 5},
   *    {x: 3, y: 5}
   *  ],
   *  strategy: AnimationStrategy.PingPong
   * });
   * ```
   * @param options
   * @returns Animation
   */
  static fromSpriteSheetCoordinates(options) {
    const { spriteSheet, frameCoordinates, durationPerFrame, speed, strategy, reverse, data, shouldAlwaysTick } = options;
    const defaultDuration = durationPerFrame ?? 100;
    const frames = [];
    for (const coord of frameCoordinates) {
      const { x, y, duration, options: options2 } = coord;
      const sprite = spriteSheet.getSprite(x, y, options2);
      if (sprite) {
        frames.push({
          graphic: sprite,
          duration: duration ?? defaultDuration
        });
      } else {
        Animation._LOGGER.warn(
          `Skipping frame! SpriteSheet does not have coordinate (${x}, ${y}), please check your SpriteSheet to confirm that sprite exists`
        );
      }
    }
    return new this({
      frames,
      strategy,
      speed,
      reverse,
      data,
      shouldAlwaysTick
    });
  }
  /**
   * Current animation speed
   *
   * 1 meaning normal 1x speed.
   * 2 meaning 2x speed and so on.
   */
  get speed() {
    return this._speed;
  }
  /**
   * Current animation speed
   *
   * 1 meaning normal 1x speed.
   * 2 meaning 2x speed and so on.
   */
  set speed(val) {
    this._speed = clamp(Math.abs(val), 0, Infinity);
  }
  /**
   * Returns the current Frame of the animation
   *
   * Use {@apilink Animation.currentFrameIndex} to get the frame number and
   * {@apilink Animation.goToFrame} to set the current frame index
   */
  get currentFrame() {
    if (this._currentFrame >= 0 && this._currentFrame < this.frames.length) {
      return this.frames[this._currentFrame];
    }
    return null;
  }
  /**
   * Returns the current frame index of the animation
   *
   * Use {@apilink Animation.currentFrame} to grab the current {@apilink Frame} object
   */
  get currentFrameIndex() {
    return this._currentFrame;
  }
  /**
   * Returns the amount of time in milliseconds left in the current frame
   */
  get currentFrameTimeLeft() {
    return this._timeLeftInFrame;
  }
  /**
   * Returns `true` if the animation is playing
   */
  get isPlaying() {
    return this._playing;
  }
  get isReversed() {
    return this._reversed;
  }
  /**
   * Reverses the play direction of the Animation, this preserves the current frame
   */
  reverse() {
    this.frames = this.frames.slice().reverse();
    this._reversed = !this._reversed;
  }
  /**
   * Returns the current play direction of the animation
   */
  get direction() {
    const reversed = this._reversed && this._pingPongDirection === 1 ? true : false;
    return reversed ? "backward" /* Backward */ : "forward" /* Forward */;
  }
  /**
   * Plays or resumes the animation from the current frame
   */
  play() {
    this._playing = true;
  }
  /**
   * Pauses the animation on the current frame
   */
  pause() {
    this._playing = false;
    this._firstTick = true;
  }
  /**
   * Reset the animation back to the beginning, including if the animation were done
   */
  reset() {
    this._wasResetDuringFrameCalc = true;
    this._done = false;
    this._firstTick = true;
    this._currentFrame = 0;
    this._timeLeftInFrame = this.frameDuration;
    const maybeFrame = this.frames[this._currentFrame];
    if (maybeFrame) {
      this._timeLeftInFrame = maybeFrame?.duration || this.frameDuration;
    }
  }
  /**
   * Returns `true` if the animation can end
   */
  get canFinish() {
    switch (this.strategy) {
      case "end" /* End */:
      case "freeze" /* Freeze */: {
        return true;
      }
      default: {
        return false;
      }
    }
  }
  /**
   * Returns `true` if the animation is done, for looping type animations
   * `ex.AnimationStrategy.PingPong` and `ex.AnimationStrategy.Loop` this will always return `false`
   *
   * See the `ex.Animation.canFinish` property to know if an animation type can end
   */
  get isComplete() {
    return this._done;
  }
  /**
   * Jump the animation immediately to a specific frame if it exists
   *
   * Optionally specify an override for the duration of the frame, useful for
   * keeping multiple animations in sync with one another.
   * @param frameNumber
   * @param duration Optional override for the frame duration in milliseconds
   */
  goToFrame(frameNumber, duration) {
    this._currentFrame = frameNumber;
    this._timeLeftInFrame = duration ?? this.frameDuration;
    const maybeFrame = this.frames[this._currentFrame];
    if (maybeFrame && !this._done) {
      this._timeLeftInFrame = duration ?? (maybeFrame?.duration || this.frameDuration);
      this.events.emit("frame", { ...maybeFrame, frameIndex: this.currentFrameIndex });
    }
  }
  _nextFrame() {
    this._wasResetDuringFrameCalc = false;
    const currentFrame = this._currentFrame;
    if (this._done) {
      return currentFrame;
    }
    let next = -1;
    switch (this.strategy) {
      case "loop" /* Loop */: {
        next = (currentFrame + 1) % this.frames.length;
        if (next === 0) {
          this.events.emit("loop", this);
        }
        break;
      }
      case "end" /* End */: {
        next = currentFrame + 1;
        if (next >= this.frames.length) {
          this._done = true;
          this._currentFrame = this.frames.length;
          this.events.emit("end", this);
        }
        break;
      }
      case "freeze" /* Freeze */: {
        next = clamp(currentFrame + 1, 0, this.frames.length - 1);
        if (currentFrame + 1 >= this.frames.length) {
          this._done = true;
          this.events.emit("end", this);
        }
        break;
      }
      case "pingpong" /* PingPong */: {
        if (currentFrame + this._pingPongDirection >= this.frames.length) {
          this._pingPongDirection = -1;
          this.events.emit("loop", this);
        }
        if (currentFrame + this._pingPongDirection < 0) {
          this._pingPongDirection = 1;
          this.events.emit("loop", this);
        }
        next = currentFrame + this._pingPongDirection % this.frames.length;
        break;
      }
    }
    if (this._wasResetDuringFrameCalc) {
      this._wasResetDuringFrameCalc = false;
      return this._currentFrame;
    }
    return next;
  }
  /**
   * Called internally by Excalibur to update the state of the animation potential update the current frame
   * @param elapsed Milliseconds elapsed
   * @param idempotencyToken Prevents double ticking in a frame by passing a unique token to the frame
   */
  tick(elapsed, idempotencyToken = 0) {
    if (this._idempotencyToken === idempotencyToken) {
      return;
    }
    this._idempotencyToken = idempotencyToken;
    if (!this._playing) {
      return;
    }
    if (this._firstTick) {
      this._firstTick = false;
      this.events.emit("frame", { ...this.currentFrame, frameIndex: this.currentFrameIndex });
    }
    this._timeLeftInFrame -= elapsed * this._speed;
    let steps = 0;
    while (this._timeLeftInFrame <= 0) {
      const overshoot = this._timeLeftInFrame;
      this.goToFrame(this._nextFrame());
      if (this._done || !this._playing) {
        break;
      }
      this._timeLeftInFrame += overshoot;
      if (++steps >= Animation._MAX_FRAMES_PER_TICK) {
        if (this._timeLeftInFrame <= 0) {
          this._timeLeftInFrame = this.frames[this._currentFrame]?.duration || this.frameDuration;
        }
        break;
      }
    }
  }
  static {
    this._MAX_FRAMES_PER_TICK = 256;
  }
  _drawImage(ctx, x, y) {
    if (this.currentFrame && this.currentFrame.graphic) {
      this.currentFrame.graphic.draw(ctx, x, y);
    }
  }
}
export {
  Animation,
  AnimationDirection,
  AnimationEvents,
  AnimationStrategy
};

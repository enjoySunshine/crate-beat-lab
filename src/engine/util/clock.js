import { Logger } from "../util/log.js";
import { FpsSampler } from "./fps.js";
class Clock {
  constructor(options) {
    this._onFatalException = () => {
    };
    this._maxFps = Infinity;
    this._lastTime = 0;
    this._elapsed = 1;
    this._scheduledCbs = [];
    this._totalElapsed = 0;
    this._nextScheduleId = 0;
    this._idsToRemove = /* @__PURE__ */ new Set();
    this._options = options;
    this.tick = options.tick;
    this._lastTime = this.now() ?? 0;
    this._maxFps = options.maxFps ?? this._maxFps;
    this._onFatalException = options.onFatalException ?? this._onFatalException;
    this.fpsSampler = new FpsSampler({
      initialFps: 60,
      nowFn: () => this.now()
    });
  }
  /**
   * Get the elapsed time in milliseconds for the last completed frame
   */
  elapsed() {
    return this._elapsed;
  }
  /**
   * Get the current time in milliseconds
   */
  now() {
    return performance.now();
  }
  toTestClock() {
    const testClock = new TestClock({
      ...this._options,
      defaultUpdate: 16.6
    });
    return testClock;
  }
  toStandardClock() {
    const clock = new StandardClock({
      ...this._options
    });
    return clock;
  }
  setFatalExceptionHandler(handler) {
    this._onFatalException = handler;
  }
  /**
   * Schedule a callback to fire given a timeout in milliseconds using the excalibur {@apilink Clock}
   *
   * This is useful to use over the built in browser `setTimeout` because callbacks will be tied to the
   * excalibur update clock, instead of browser time, this means that callbacks wont fire if the game is
   * stopped or paused.
   * @param cb callback to fire
   * @param timeout Optionally specify a timeout in milliseconds from now, default is 0ms which means the next possible tick
   * @param timing Optionally specify a timeout in milliseconds from now, default is 0ms which means the next possible tick
   * @returns A unique identifier that can be used to clear the scheduled callback with {@apilink clearSchedule}
   */
  schedule(cb, timeout = 0, timing = "preframe") {
    const scheduledTime = this._totalElapsed + timeout;
    const id = this._nextScheduleId++;
    this._scheduledCbs.push([id, cb, scheduledTime, timing]);
    return id;
  }
  /**
   * Clears a scheduled callback using the ID returned from {@apilink schedule}
   * @param id The ID of the scheduled callback to clear
   */
  clearSchedule(id) {
    this._idsToRemove.add(id);
  }
  /**
   * Called internally to trigger scheduled callbacks in the clock
   * @param timing
   * @internal
   */
  __runScheduledCbs(timing = "preframe") {
    for (let i = this._scheduledCbs.length - 1; i > -1; i--) {
      const [scheduleId, callback, scheduledTime, callbackTiming] = this._scheduledCbs[i];
      if (this._idsToRemove.has(scheduleId)) {
        continue;
      }
      if (timing === callbackTiming && scheduledTime <= this._totalElapsed) {
        callback(this._elapsed);
        this._scheduledCbs.splice(i, 1);
      }
    }
    if (this._idsToRemove.size > 0) {
      this._scheduledCbs = this._scheduledCbs.filter(([scheduleId]) => !this._idsToRemove.has(scheduleId));
      this._idsToRemove.clear();
    }
  }
  update(overrideUpdate) {
    try {
      this.fpsSampler.start();
      const now = this.now();
      let elapsed = now - this._lastTime || 1;
      const fpsInterval = 1e3 / this._maxFps;
      if (elapsed >= fpsInterval) {
        let leftover = 0;
        if (fpsInterval !== 0) {
          leftover = elapsed % fpsInterval;
          elapsed = elapsed - leftover;
        }
        if (elapsed > 200) {
          elapsed = 1;
        }
        this._elapsed = overrideUpdate || elapsed;
        this._totalElapsed += this._elapsed;
        this.__runScheduledCbs("preframe");
        this.tick(overrideUpdate || elapsed);
        this.__runScheduledCbs("postframe");
        if (fpsInterval !== 0) {
          this._lastTime = now - leftover;
        } else {
          this._lastTime = now;
        }
        this.fpsSampler.end();
      }
    } catch (e) {
      this._onFatalException(e);
      this.stop();
    }
  }
}
class StandardClock extends Clock {
  constructor(options) {
    super(options);
    this._running = false;
  }
  get isRunning() {
    return this._running;
  }
  start() {
    if (this._running) {
      return;
    }
    this._running = true;
    const mainloop = () => {
      if (!this._running) {
        return;
      }
      try {
        this._requestId = window.requestAnimationFrame(mainloop);
        this.update();
      } catch (e) {
        window.cancelAnimationFrame(this._requestId);
        throw e;
      }
    };
    mainloop();
  }
  stop() {
    window.cancelAnimationFrame(this._requestId);
    this._running = false;
  }
}
class TestClock extends Clock {
  constructor(options) {
    super({
      ...options
    });
    this._logger = Logger.getInstance();
    this._running = false;
    this._currentTime = 0;
    this._updateMs = options.defaultUpdate;
  }
  /**
   * Get the current time in milliseconds
   */
  now() {
    return this._currentTime ?? 0;
  }
  get isRunning() {
    return this._running;
  }
  start() {
    this._running = true;
  }
  stop() {
    this._running = false;
  }
  /**
   * Manually step the clock forward 1 tick, optionally specify an elapsed time in milliseconds
   * @param overrideUpdate
   */
  step(overrideUpdate) {
    const time = overrideUpdate ?? this._updateMs;
    if (this._running) {
      this.update(time);
      this._currentTime += time;
    } else {
      this._logger.warn("The clock is not running, no step will be performed");
    }
  }
  /**
   * Run a number of steps that tick the clock, optionally specify an elapsed time in milliseconds
   * @param numberOfSteps
   * @param overrideUpdate
   */
  run(numberOfSteps, overrideUpdate) {
    for (let i = 0; i < numberOfSteps; i++) {
      this.step(overrideUpdate ?? this._updateMs);
    }
  }
}
export {
  Clock,
  StandardClock,
  TestClock
};

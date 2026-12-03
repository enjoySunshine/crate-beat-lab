import { createContext, useContext } from "../context.js";
import { Engine } from "../engine.js";
import { Logger } from "./log.js";
const InsideCoroutineContext = createContext();
function coroutine(...args) {
  const logger = Logger.getInstance();
  let coroutineGenerator;
  let thisArg;
  let options;
  let passedEngine;
  if (args[1] instanceof Engine) {
    thisArg = args[0];
    passedEngine = args[1];
    coroutineGenerator = args[2];
    options = args[3];
  } else if (args[0] instanceof Engine) {
    thisArg = globalThis;
    passedEngine = args[0];
    coroutineGenerator = args[1];
    options = args[2];
  } else if (typeof args[1] === "function") {
    thisArg = args[0];
    coroutineGenerator = args[1];
    options = args[2];
  } else if (typeof args[0] === "function") {
    thisArg = globalThis;
    coroutineGenerator = args[0];
    options = args[1];
  }
  if (typeof coroutineGenerator !== "function") {
    throw new Error("Cannot run coroutine without a generator function");
  }
  const inside = useContext(InsideCoroutineContext);
  const schedule = options?.timing;
  const autostart = options?.autostart ?? !inside;
  let engine;
  try {
    engine = passedEngine ?? Engine.useEngine();
  } catch (_) {
    throw Error(
      "Cannot run coroutine without engine parameter outside of an excalibur lifecycle method.\nPass an engine parameter to ex.coroutine(engine, function * {...})"
    );
  }
  let started = false;
  let completed = false;
  let cancelled = false;
  let stepping = false;
  let clearScheduled;
  let resolveComplete;
  let rejectComplete;
  const complete = new Promise((resolve, reject) => {
    resolveComplete = resolve;
    rejectComplete = reject;
  });
  const finish = () => {
    completed = true;
    resolveComplete();
  };
  const fail = (e) => {
    completed = true;
    rejectComplete(e);
  };
  const warn = (message) => {
    logger.warn(message, Function.prototype.toString.call(coroutineGenerator));
  };
  const scheduleOnClock = (cb, timeout) => {
    const clock = engine.clock;
    const id = clock.schedule(cb, timeout, schedule);
    clearScheduled = () => clock.clearSchedule(id);
  };
  const generator = engine.scope(() => coroutineGenerator.call(thisArg));
  const closeGenerator = () => {
    try {
      engine.scope(() => generator.return(void 0));
      finish();
    } catch (e) {
      fail(e);
    }
  };
  const scheduleNext = (result) => {
    if (result.done) {
      finish();
      return;
    }
    if (cancelled) {
      closeGenerator();
      return;
    }
    const { value } = result;
    if (value instanceof Promise) {
      value.then(
        () => {
          if (!cancelled && !completed) {
            scheduleOnClock(loop, 0);
          }
        },
        (err) => {
          if (!cancelled && !completed) {
            scheduleOnClock(() => step(() => generator.throw(err)), 0);
          }
        }
      );
    } else {
      scheduleOnClock(loop, Math.max(0, value || 0));
    }
  };
  const step = (advance) => {
    clearScheduled = void 0;
    if (cancelled) {
      return;
    }
    try {
      stepping = true;
      let result;
      try {
        result = engine.scope(() => InsideCoroutineContext.scope(true, advance));
      } finally {
        stepping = false;
      }
      scheduleNext(result);
    } catch (e) {
      fail(e);
    }
  };
  const loop = (elapsed) => step(() => generator.next(elapsed));
  if (autostart) {
    started = true;
    loop(engine.clock.elapsed());
  }
  const co = {
    get isRunning() {
      return started && !cancelled && !completed;
    },
    get isComplete() {
      return completed;
    },
    cancel: () => {
      if (cancelled || completed) {
        return;
      }
      cancelled = true;
      clearScheduled?.();
      clearScheduled = void 0;
      if (!stepping) {
        closeGenerator();
      }
    },
    start: () => {
      if (cancelled) {
        warn(".start() was called on a coroutine that was already cancelled, this is probably a bug:\n");
        return co;
      }
      if (!started) {
        started = true;
        loop(engine.clock.elapsed());
      } else {
        warn(".start() was called on a coroutine that was already started, this is probably a bug:\n");
      }
      return co;
    },
    generator,
    done: complete,
    then: complete.then.bind(complete),
    [Symbol.iterator]: () => {
      if (started && !cancelled && !completed) {
        warn("Iterating or yield* on a coroutine that is already running, this is probably a bug:\n");
      } else if (cancelled) {
        warn("Iterating or yield* on a coroutine that was already cancelled, this is probably a bug:\n");
      }
      started = true;
      return (function* () {
        let threw = false;
        try {
          let nextArg;
          let first = true;
          let pendingThrow;
          while (!cancelled) {
            stepping = true;
            let result;
            try {
              if (pendingThrow) {
                const { err } = pendingThrow;
                pendingThrow = void 0;
                result = generator.throw(err);
              } else if (first) {
                first = false;
                result = generator.next();
              } else {
                result = generator.next(nextArg);
              }
            } catch (e) {
              threw = true;
              throw e;
            } finally {
              stepping = false;
            }
            if (result.done) {
              finish();
              return;
            }
            if (cancelled) {
              closeGenerator();
              return;
            }
            try {
              nextArg = yield result.value;
            } catch (err) {
              pendingThrow = { err };
            }
          }
        } finally {
          if (!completed) {
            if (threw) {
              finish();
            } else {
              try {
                engine.scope(() => generator.return(void 0));
              } finally {
                finish();
              }
            }
          }
        }
      })();
    }
  };
  return co;
}
export {
  coroutine
};

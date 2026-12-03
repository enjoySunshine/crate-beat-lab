import { vec } from "../math/vector.js";
import { Color } from "../color.js";
var LogLevel = /* @__PURE__ */ ((LogLevel2) => {
  LogLevel2[LogLevel2["Debug"] = 0] = "Debug";
  LogLevel2[LogLevel2["Info"] = 1] = "Info";
  LogLevel2[LogLevel2["Warn"] = 2] = "Warn";
  LogLevel2[LogLevel2["Error"] = 3] = "Error";
  LogLevel2[LogLevel2["Fatal"] = 4] = "Fatal";
  return LogLevel2;
})(LogLevel || {});
class Logger {
  constructor() {
    this._appenders = [];
    /**
     * Gets or sets the default logging level. Excalibur will only log
     * messages if equal to or above this level. Default: {@apilink LogLevel.Info}
     */
    this.defaultLevel = 1 /* Info */;
    this._logOnceSet = /* @__PURE__ */ new Set();
    if (Logger._INSTANCE) {
      throw new Error("Logger is a singleton");
    }
    Logger._INSTANCE = this;
    Logger._INSTANCE.addAppender(new ConsoleAppender());
    return Logger._INSTANCE;
  }
  static {
    this._INSTANCE = null;
  }
  /**
   * Gets the current static instance of Logger
   */
  static getInstance() {
    if (Logger._INSTANCE == null) {
      Logger._INSTANCE = new Logger();
    }
    return Logger._INSTANCE;
  }
  /**
   * Adds a new {@apilink Appender} to the list of appenders to write to
   */
  addAppender(appender) {
    this._appenders.push(appender);
  }
  /**
   * Clears all appenders from the logger
   */
  clearAppenders() {
    this._appenders.length = 0;
  }
  /**
   * Logs a message at a given LogLevel
   * @param level  The LogLevel`to log the message at
   * @param args   An array of arguments to write to an appender
   */
  _log(level, args) {
    if (level == null) {
      level = this.defaultLevel;
    }
    const len = this._appenders.length;
    for (let i = 0; i < len; i++) {
      if (level >= this.defaultLevel) {
        this._appenders[i].log(level, args);
      }
    }
  }
  _logOnce(level, args) {
    const serialized = level + args.join("+");
    if (this._logOnceSet.has(serialized)) {
      return;
    } else {
      this._logOnceSet.add(serialized);
      this._log(level, args);
    }
  }
  /**
   * Writes a log message at the {@apilink LogLevel.Debug} level
   * @param args  Accepts any number of arguments
   */
  debug(...args) {
    this._log(0 /* Debug */, args);
  }
  /**
   * Writes a log message once at the {@apilink LogLevel.Fatal} level, if it sees the same args again it wont log
   * @param args  Accepts any number of arguments
   */
  debugOnce(...args) {
    this._logOnce(0 /* Debug */, args);
  }
  /**
   * Writes a log message at the {@apilink LogLevel.Info} level
   * @param args  Accepts any number of arguments
   */
  info(...args) {
    this._log(1 /* Info */, args);
  }
  /**
   * Writes a log message once at the {@apilink LogLevel.Info} level, if it sees the same args again it wont log
   * @param args  Accepts any number of arguments
   */
  infoOnce(...args) {
    this._logOnce(1 /* Info */, args);
  }
  /**
   * Writes a log message at the {@apilink LogLevel.Warn} level
   * @param args  Accepts any number of arguments
   */
  warn(...args) {
    this._log(2 /* Warn */, args);
  }
  /**
   * Writes a log message once at the {@apilink LogLevel.Warn} level, if it sees the same args again it won't log
   * @param args  Accepts any number of arguments
   */
  warnOnce(...args) {
    this._logOnce(2 /* Warn */, args);
  }
  /**
   * Writes a log message at the {@apilink LogLevel.Error} level
   * @param args  Accepts any number of arguments
   */
  error(...args) {
    this._log(3 /* Error */, args);
  }
  /**
   * Writes a log message once at the {@apilink LogLevel.Error} level, if it sees the same args again it won't log
   * @param args  Accepts any number of arguments
   */
  errorOnce(...args) {
    this._logOnce(3 /* Error */, args);
  }
  /**
   * Writes a log message at the {@apilink LogLevel.Fatal} level
   * @param args  Accepts any number of arguments
   */
  fatal(...args) {
    this._log(4 /* Fatal */, args);
  }
  /**
   * Writes a log message once at the {@apilink LogLevel.Fatal} level, if it sees the same args again it won't log
   * @param args  Accepts any number of arguments
   */
  fatalOnce(...args) {
    this._logOnce(4 /* Fatal */, args);
  }
}
class ConsoleAppender {
  /**
   * Logs a message at the given {@apilink LogLevel}
   * @param level  Level to log at
   * @param args   Arguments to log
   */
  log(level, args) {
    if (!console || !console.log || !console.warn || !console.error) {
      return;
    }
    const consoleArgs = [];
    consoleArgs.unshift.apply(consoleArgs, args);
    consoleArgs.unshift("[" + LogLevel[level] + "] : ");
    if (level < 2 /* Warn */) {
      if (console.log.apply) {
        console.log.apply(console, consoleArgs);
      } else {
        console.log(consoleArgs.join(" "));
      }
    } else if (level < 3 /* Error */) {
      if (console.warn.apply) {
        console.warn.apply(console, consoleArgs);
      } else {
        console.warn(consoleArgs.join(" "));
      }
    } else {
      if (console.error.apply) {
        console.error.apply(console, consoleArgs);
      } else {
        console.error(consoleArgs.join(" "));
      }
    }
  }
}
class ScreenAppender {
  constructor(options) {
    this._messages = [];
    this._pos = 10;
    this._color = Color.Black;
    this._options = options;
    this.canvas = document.createElement("canvas");
    this._ctx = this.canvas.getContext("2d");
    this.canvas.style.position = "absolute";
    this.canvas.style.zIndex = options.zIndex?.toString() ?? "99";
    this.canvas.style.pointerEvents = "none";
    this.canvas.style.userSelect = "none";
    document.body.appendChild(this.canvas);
    this._positionScreenAppenderCanvas();
    options.engine.screen.events.on("resize", () => {
      this._positionScreenAppenderCanvas();
    });
  }
  _positionScreenAppenderCanvas() {
    const options = this._options;
    this.canvas.width = options.width ?? options.engine.screen.resolution.width;
    this.canvas.height = options.height ?? options.engine.screen.resolution.height;
    this.canvas.style.position = "absolute";
    const pagePos = options.engine.screen.screenToPageCoordinates(vec(0, 0));
    this.canvas.style.left = pagePos.x + "px";
    this.canvas.style.top = pagePos.y + "px";
    this._pos = options.xPos ?? this._pos;
    this._color = options.color ?? this._color;
  }
  /**
   * Logs a message at the given {@apilink LogLevel}
   * @param level  Level to log at
   * @param args   Arguments to log
   */
  log(level, args) {
    const message = args.join(",");
    this._ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this._messages.unshift("[" + LogLevel[level] + "] : " + message);
    let pos = 10;
    this._messages = this._messages.slice(0, 1e3);
    for (let i = 0; i < this._messages.length; i++) {
      this._ctx.fillStyle = this._color.toRGBA();
      this._ctx.fillText(this._messages[i], this._pos, pos);
      pos += 10;
    }
  }
}
export {
  ConsoleAppender,
  LogLevel,
  Logger,
  ScreenAppender
};

import { EX_VERSION } from ".//index.js";
import { Future } from "./util/future.js";
import { EventEmitter } from "./event-emitter.js";
import { PointerScope } from "./input/pointer-scope.js";
import { Flags } from "./flags.js";
import { polyfill } from "./polyfill.js";
polyfill();
import { Screen, DisplayMode, Resolution } from "./screen.js";
import { DefaultLoader } from "./director/default-loader.js";
import { Loader } from "./director/loader.js";
import { Detector } from "./util/detector.js";
import {
  VisibleEvent,
  HiddenEvent,
  GameStartEvent,
  GameStopEvent,
  PreUpdateEvent,
  PostUpdateEvent,
  PreFrameEvent,
  PostFrameEvent,
  PreDrawEvent,
  PostDrawEvent,
  InitializeEvent
} from "./events.js";
import { Logger, LogLevel } from "./util/log.js";
import { Color } from "./color.js";
import { Scene, isSceneConstructor } from "./scene.js";
import { Entity } from "./entity-component-system/entity.js";
import { DebugConfig } from "./debug/debug-config.js";
import { BrowserEvents } from "./util/browser.js";
import {
  DefaultAntialiasOptions,
  DefaultPixelArtOptions,
  ExcaliburGraphicsContext2DCanvas,
  ExcaliburGraphicsContextWebGL,
  TextureLoader
} from "./graphics/index.js";
import { StandardClock } from "./util/clock.js";
import { ImageFiltering } from "./graphics/filtering.js";
import { GraphicsDiagnostics } from "./graphics/graphics-diagnostics.js";
import { Toaster } from "./util/toaster.js";
import { Director, DirectorEvents } from "./director/director.js";
import { InputHost } from "./input/input-host.js";
import { getDefaultPhysicsConfig } from "./collision/physics-config.js";
import { getDefaultLightingConfig } from "./lighting/lighting-config.js";
import { createContext, useContext } from "./context.js";
import { DefaultGarbageCollectionOptions, GarbageCollector } from "./garbage-collector.js";
import { mergeDeep } from "./util/util.js";
import { getDefaultGlobal } from "./util/iframe.js";
const EngineEvents = {
  FallbackGraphicsContext: "fallbackgraphicscontext",
  Initialize: "initialize",
  Visible: "visible",
  Hidden: "hidden",
  Start: "start",
  Stop: "stop",
  PreUpdate: "preupdate",
  PostUpdate: "postupdate",
  PreFrame: "preframe",
  PostFrame: "postframe",
  PreDraw: "predraw",
  PostDraw: "postdraw",
  ...DirectorEvents
};
var ScrollPreventionMode = /* @__PURE__ */ ((ScrollPreventionMode2) => {
  ScrollPreventionMode2[ScrollPreventionMode2["None"] = 0] = "None";
  ScrollPreventionMode2[ScrollPreventionMode2["Canvas"] = 1] = "Canvas";
  ScrollPreventionMode2[ScrollPreventionMode2["All"] = 2] = "All";
  return ScrollPreventionMode2;
})(ScrollPreventionMode || {});
class Engine {
  /**
   * Creates a new game using the given {@apilink EngineOptions}. By default, if no options are provided,
   * the game will be rendered full screen (taking up all available browser window space).
   * You can customize the game rendering through {@apilink EngineOptions}.
   *
   * Example:
   *
   * ```js
   * var game = new ex.Engine({
   *   width: 0, // the width of the canvas
   *   height: 0, // the height of the canvas
   *   enableCanvasTransparency: true, // the transparencySection of the canvas
   *   canvasElementId: '', // the DOM canvas element ID, if you are providing your own
   *   displayMode: ex.DisplayMode.FullScreen, // the display mode
   *   pointerScope: ex.PointerScope.Document, // the scope of capturing pointer (mouse/touch) events
   *   backgroundColor: ex.Color.fromHex('#2185d0') // background color of the engine
   * });
   *
   * // call game.start, which is a Promise
   * game.start().then(function () {
   *   // ready, set, go!
   * });
   * ```
   */
  constructor(options) {
    /**
     * Anything run under scope can use `useEngine()` to inject the current engine
     * @param cb
     */
    this.scope = (cb) => Engine.Context.scope(this, cb);
    this._plugins = [];
    /**
     * Current Excalibur version string
     *
     * Useful for plugins or other tools that need to know what features are available
     */
    this.version = EX_VERSION;
    /**
     * Listen to and emit events on the Engine
     */
    this.events = new EventEmitter();
    /**
     * Optionally set the maximum fps if not set Excalibur will go as fast as the device allows.
     *
     * You may want to constrain max fps if your game cannot maintain fps consistently, it can look and feel better to have a 30fps game than
     * one that bounces between 30fps and 60fps
     */
    this.maxFps = Number.POSITIVE_INFINITY;
    this._inputEnabled = true;
    this._suppressPlayButton = false;
    /**
     * Indicates whether audio should be paused when the game is no longer visible.
     */
    this.pauseAudioWhenHidden = true;
    /**
     * Indicates whether the engine should draw with debug information
     */
    this._isDebug = false;
    /**
     * Sets the Transparency for the engine.
     */
    this.enableCanvasTransparency = true;
    /**
     * The action to take when a fatal exception is thrown
     */
    this.onFatalException = (e) => {
      Logger.getInstance().fatal(e, e.stack);
    };
    this._toaster = new Toaster();
    this._timescale = 1;
    this._isInitialized = false;
    this._hasCreatedCanvas = false;
    this._originalOptions = {};
    this._handleWebGLContextLost = (e) => {
      if (this._disposed) {
        return;
      }
      e.preventDefault();
      this.clock.stop();
      this._logger.fatalOnce("WebGL Graphics Lost", e);
      for (const plugin of this._plugins) {
        plugin.onGraphicsContextLost?.(this.graphicsContext);
      }
      const container = document.createElement("div");
      container.id = "ex-webgl-graphics-context-lost";
      container.style.position = "absolute";
      container.style.zIndex = "99";
      container.style.left = "50%";
      container.style.top = "50%";
      container.style.display = "flex";
      container.style.flexDirection = "column";
      container.style.transform = "translate(-50%, -50%)";
      container.style.backgroundColor = "white";
      container.style.padding = "10px";
      container.style.borderStyle = "solid 1px";
      const div = document.createElement("div");
      div.innerHTML = `
      <h1>There was an issue rendering, please refresh the page.</h1>
      <div>
        <p>WebGL Graphics Context Lost</p>

        <button id="ex-webgl-graphics-reload">Refresh Page</button>

        <p>There are a few reasons this might happen:</p>
        <ul>
          <li>Two or more pages are placing a high demand on the GPU</li>
          <li>Another page or operation has stalled the GPU and the browser has decided to reset the GPU</li>
          <li>The computer has multiple GPUs and the user has switched between them</li>
          <li>Graphics driver has crashed or restarted</li>
          <li>Graphics driver was updated</li>
        </ul>
      </div>
    `;
      container.appendChild(div);
      if (this.canvas?.parentElement) {
        this.canvas.parentElement.appendChild(container);
        const button = div.querySelector("#ex-webgl-graphics-reload");
        button?.addEventListener("click", () => location.reload());
      }
    };
    this._handleWebGLContextRestored = () => {
      if (this._disposed) {
        return;
      }
      this._logger.debug("WebGL Graphics Context Restored");
      for (const plugin of this._plugins) {
        plugin.onGraphicsContextRestored?.(this.graphicsContext);
      }
      this.browser.resume();
      this.clock.start();
    };
    this._performanceThresholdTriggered = false;
    this._fpsSamples = [];
    this._disposed = false;
    this._isLoading = false;
    this._hideLoader = false;
    this._isReadyFuture = new Future();
    /**
     * Returns the current frames elapsed milliseconds
     */
    this.currentFrameElapsed = 0;
    /**
     * Returns the current frame lag when in fixed update mode
     */
    this.currentFrameLag = 0;
    this._lagMs = 0;
    this._screenShotRequests = [];
    options = { ...Engine._DEFAULT_ENGINE_OPTIONS, ...options };
    this._originalOptions = options;
    if (options.plugins && options.plugins.length > 0) {
      const logger = Logger.getInstance();
      for (const plugin of options.plugins) {
        if (this._plugins.some((p) => p.name === plugin.name)) {
          logger.warn(`Plugin with name "${plugin.name}" is already installed, skipping duplicate.`);
          continue;
        }
        this._plugins.push(plugin);
      }
      this._plugins.sort((a, b) => a.priority - b.priority);
    }
    for (const plugin of this._plugins) {
      plugin.onEnginePreConfig?.(this, options);
    }
    Flags.freeze();
    this.browser = new BrowserEvents(window, document);
    const detector = new Detector();
    if (!options.suppressMinimumBrowserFeatureDetection && !(this._compatible = detector.test())) {
      const message = document.createElement("div");
      message.innerText = "Sorry, your browser does not support all the features needed for Excalibur";
      document.body.appendChild(message);
      detector.failedTests.forEach(function(test) {
        const testMessage = document.createElement("div");
        testMessage.innerText = "Browser feature missing " + test;
        document.body.appendChild(testMessage);
      });
      if (options.canvasElementId) {
        const canvas = document.getElementById(options.canvasElementId);
        if (canvas) {
          canvas.parentElement.removeChild(canvas);
        }
      }
      return;
    } else {
      this._compatible = true;
    }
    if (console.log && !options.suppressConsoleBootMessage) {
      console.log(
        `%cPowered by Excalibur.js (v${EX_VERSION})`,
        "background: #176BAA; color: white; border-radius: 5px; padding: 15px; font-size: 1.5em; line-height: 80px;"
      );
      console.log(
        "\n      /| ________________\nO|===|* >________________>\n      \\|"
      );
      console.log("Visit", "http://excaliburjs.com", "for more information");
    }
    if (options.suppressPlayButton) {
      this._suppressPlayButton = true;
    }
    this._logger = Logger.getInstance();
    this.debug = new DebugConfig(this);
    if (this._logger.defaultLevel === LogLevel.Debug) {
      detector.logBrowserFeatures();
    }
    this._logger.debug("Building engine...");
    if (options.garbageCollection === true) {
      this.garbageCollectorConfig = {
        ...DefaultGarbageCollectionOptions
      };
    } else if (options.garbageCollection === false) {
      this._logger.warn(
        "WebGL Garbage Collection Disabled!!! If you leak any images over time your game will crash when GPU memory is exhausted"
      );
      this.garbageCollectorConfig = null;
    } else {
      this.garbageCollectorConfig = {
        ...DefaultGarbageCollectionOptions,
        ...options.garbageCollection
      };
    }
    this._garbageCollector = new GarbageCollector({ getTimestamp: Date.now });
    this.canvasElementId = options.canvasElementId;
    if (options.canvasElementId) {
      this._logger.debug("Using Canvas element specified: " + options.canvasElementId);
      if (document.getElementById(options.canvasElementId) === null) {
        throw new Error("Cannot find existing element in the DOM, please ensure element is created prior to engine creation.");
      }
      this.canvas = document.getElementById(options.canvasElementId);
      this._hasCreatedCanvas = false;
    } else if (options.canvasElement) {
      this._logger.debug("Using Canvas element specified:", options.canvasElement);
      this.canvas = options.canvasElement;
      this._hasCreatedCanvas = false;
    } else {
      this._logger.debug("Using generated canvas element");
      this.canvas = document.createElement("canvas");
      this._hasCreatedCanvas = true;
    }
    if (this.canvas && !options.enableCanvasContextMenu) {
      this.canvas.addEventListener("contextmenu", (evt) => {
        evt.preventDefault();
      });
    }
    let displayMode = options.displayMode ?? DisplayMode.Fixed;
    if (options.width && options.height || options.viewport) {
      if (options.displayMode === void 0) {
        displayMode = DisplayMode.Fixed;
      }
      this._logger.debug("Engine viewport is size " + options.width + " x " + options.height);
    } else if (!options.displayMode) {
      this._logger.debug("Engine viewport is fit");
      displayMode = DisplayMode.FitScreen;
    }
    const global = options.global && typeof options.global === "function" ? options.global() : options.global;
    this.global = global ?? getDefaultGlobal();
    this.grabWindowFocus = options.grabWindowFocus;
    this.pointerScope = options.pointerScope;
    this._originalDisplayMode = displayMode;
    let pixelArtSampler;
    let uvPadding;
    let nativeContextAntialiasing;
    let canvasImageRendering;
    let filtering;
    let multiSampleAntialiasing;
    if (typeof options.antialiasing === "object") {
      ({ pixelArtSampler, nativeContextAntialiasing, multiSampleAntialiasing, filtering, canvasImageRendering } = {
        ...options.pixelArt ? DefaultPixelArtOptions : DefaultAntialiasOptions,
        ...options.antialiasing
      });
    } else {
      pixelArtSampler = !!options.pixelArt;
      nativeContextAntialiasing = false;
      multiSampleAntialiasing = options.antialiasing;
      canvasImageRendering = options.antialiasing ? "auto" : "pixelated";
      filtering = options.antialiasing ? ImageFiltering.Blended : ImageFiltering.Pixel;
    }
    if (nativeContextAntialiasing && multiSampleAntialiasing) {
      this._logger.warnOnce(
        `Cannot use antialias setting nativeContextAntialiasing and multiSampleAntialiasing at the same time, they are incompatible settings. If you aren't sure use multiSampleAntialiasing`
      );
    }
    if (options.pixelArt) {
      uvPadding = 0.25;
    }
    if (!options.antialiasing || filtering === ImageFiltering.Pixel) {
      uvPadding = 0;
    }
    uvPadding = options.uvPadding ?? uvPadding ?? 0.01;
    let useCanvasGraphicsContext = Flags.isEnabled("use-canvas-context");
    if (!useCanvasGraphicsContext) {
      try {
        const onGraphicsPreConfig = (context, options2) => {
          for (const plugin of this._plugins) {
            plugin.onGraphicsPreConfig?.(context, options2);
          }
        };
        const onGraphicsPostConfig = (context, options2) => {
          for (const plugin of this._plugins) {
            plugin.onGraphicsPostConfig?.(context, options2);
          }
        };
        const onGraphicsPreInitialize = (context) => {
          for (const plugin of this._plugins) {
            plugin.onGraphicsPreInitialize?.(context);
          }
        };
        const onGraphicsPostInitialize = (context) => {
          for (const plugin of this._plugins) {
            plugin.onGraphicsPostInitialize?.(context);
          }
        };
        this.graphicsContext = new ExcaliburGraphicsContextWebGL({
          canvasElement: this.canvas,
          enableTransparency: this.enableCanvasTransparency,
          pixelArtSampler,
          antialiasing: nativeContextAntialiasing,
          multiSampleAntialiasing,
          uvPadding,
          powerPreference: options.powerPreference,
          backgroundColor: options.backgroundColor,
          snapToPixel: options.snapToPixel,
          useDrawSorting: options.useDrawSorting,
          garbageCollector: this.garbageCollectorConfig ? {
            garbageCollector: this._garbageCollector,
            collectionInterval: this.garbageCollectorConfig.textureCollectInterval
          } : void 0,
          handleContextLost: options.handleContextLost ?? this._handleWebGLContextLost,
          handleContextRestored: options.handleContextRestored ?? this._handleWebGLContextRestored,
          onGraphicsPreConfig,
          onGraphicsPostConfig,
          onGraphicsPreInitialize,
          onGraphicsPostInitialize
        });
      } catch (e) {
        this._logger.warn(
          `Excalibur could not load webgl for some reason (${e.message}) and loaded a Canvas 2D fallback. Some features of Excalibur will not work in this mode. 

Read more about this issue at https://excaliburjs.com/docs/performance`
        );
        useCanvasGraphicsContext = true;
      }
    }
    if (useCanvasGraphicsContext) {
      this.graphicsContext = new ExcaliburGraphicsContext2DCanvas({
        canvasElement: this.canvas,
        enableTransparency: this.enableCanvasTransparency,
        antialiasing: nativeContextAntialiasing,
        backgroundColor: options.backgroundColor,
        snapToPixel: options.snapToPixel,
        useDrawSorting: options.useDrawSorting
      });
    }
    this.screen = new Screen({
      canvas: this.canvas,
      context: this.graphicsContext,
      antialiasing: nativeContextAntialiasing,
      canvasImageRendering,
      browser: this.browser,
      viewport: options.viewport ?? (options.width && options.height ? { width: options.width, height: options.height } : Resolution.SVGA),
      resolution: options.resolution,
      displayMode,
      pixelRatio: options.suppressHiDPIScaling ? 1 : options.pixelRatio ?? void 0
    });
    TextureLoader.filtering = filtering;
    if (options.backgroundColor) {
      this.backgroundColor = options.backgroundColor.clone();
    }
    this.maxFps = options.maxFps ?? this.maxFps;
    this.fixedUpdateTimestep = options.fixedUpdateTimestep ?? this.fixedUpdateTimestep;
    this.fixedUpdateFps = options.fixedUpdateFps ?? this.fixedUpdateFps;
    this.fixedUpdateTimestep = this.fixedUpdateTimestep || 1e3 / this.fixedUpdateFps;
    this.clock = new StandardClock({
      maxFps: this.maxFps,
      tick: this._mainloop.bind(this),
      onFatalException: (e) => this.onFatalException(e)
    });
    this.enableCanvasTransparency = options.enableCanvasTransparency;
    if (typeof options.physics === "boolean") {
      this.physics = {
        ...getDefaultPhysicsConfig(),
        enabled: options.physics
      };
    } else {
      this.physics = {
        ...getDefaultPhysicsConfig()
      };
      mergeDeep(this.physics, options.physics);
    }
    if (typeof options.lighting === "boolean") {
      this.lighting = {
        ...getDefaultLightingConfig(),
        enabled: options.lighting
      };
    } else {
      this.lighting = {
        ...getDefaultLightingConfig()
      };
      mergeDeep(this.lighting, options.lighting);
    }
    this.director = new Director(this, options.scenes);
    this.director.events.pipe(this.events);
    this._initialize(options);
    window.___EXCALIBUR_DEVTOOL = this;
    Engine.InstanceCount++;
  }
  static {
    this.Context = createContext();
  }
  static useEngine() {
    const value = useContext(Engine.Context);
    if (!value) {
      throw new Error("Cannot inject engine with `useEngine()`, `useEngine()` was called outside of Engine lifecycle scope.");
    }
    return value;
  }
  static {
    this.InstanceCount = 0;
  }
  get plugins() {
    return this._plugins;
  }
  /**
   * Check whether a plugin with the given name is currently installed.
   *
   * @param name The unique plugin name to check
   * @returns `true` if a plugin with that name is installed
   */
  hasPlugin(name) {
    return this._plugins.some((p) => p.name === name);
  }
  /**
   * Add a plugin to the engine after construction.
   *
   * If the engine has already passed certain lifecycle stages, the plugin's hooks
   * for those stages will be called immediately so the plugin can "catch up".
   *
   * If a plugin with the same {@apilink Plugin.name} is already installed, a warning
   * is logged and the plugin is not added.
   *
   * @param plugin The plugin to add
   * @returns `true` if the plugin was added, `false` if it was skipped (duplicate name)
   */
  addPlugin(plugin) {
    if (this._plugins.some((p) => p.name === plugin.name)) {
      this._logger.warn(`Plugin with name "${plugin.name}" is already installed, skipping duplicate.`);
      return false;
    }
    const insertIndex = this._plugins.findIndex((p) => p.priority > plugin.priority);
    if (insertIndex === -1) {
      this._plugins.push(plugin);
    } else {
      this._plugins.splice(insertIndex, 0, plugin);
    }
    plugin.onEnginePreConfig?.(this, this._originalOptions);
    plugin.onEnginePostConfig?.(this, this._originalOptions);
    if (this.graphicsContext) {
      const graphicsOptions = this._originalOptions;
      plugin.onGraphicsPreConfig?.(this.graphicsContext, graphicsOptions);
      plugin.onGraphicsPostConfig?.(this.graphicsContext, graphicsOptions);
      plugin.onGraphicsPreInitialize?.(this.graphicsContext);
      plugin.onGraphicsPostInitialize?.(this.graphicsContext);
    }
    if (this.isInitialized) {
      plugin.onEnginePreInitialize?.(this);
      plugin.onEnginePostInitialize?.(this);
    }
    return true;
  }
  /**
   * Remove a plugin from the engine by name.
   *
   * The plugin's {@apilink Plugin.dispose} method will be called if present.
   *
   * @param name The unique plugin name to remove
   * @returns `true` if the plugin was found and removed
   */
  removePlugin(name) {
    const index = this._plugins.findIndex((p) => p.name === name);
    if (index === -1) {
      return false;
    }
    const [removed] = this._plugins.splice(index, 1);
    removed?.dispose?.();
    return true;
  }
  /**
   * The width of the game canvas in pixels (physical width component of the
   * resolution of the canvas element)
   */
  get canvasWidth() {
    return this.screen.canvasWidth;
  }
  /**
   * Returns half width of the game canvas in pixels (half physical width component)
   */
  get halfCanvasWidth() {
    return this.screen.halfCanvasWidth;
  }
  /**
   * The height of the game canvas in pixels, (physical height component of
   * the resolution of the canvas element)
   */
  get canvasHeight() {
    return this.screen.canvasHeight;
  }
  /**
   * Returns half height of the game canvas in pixels (half physical height component)
   */
  get halfCanvasHeight() {
    return this.screen.halfCanvasHeight;
  }
  /**
   * Returns the width of the engine's visible drawing surface in pixels including zoom and device pixel ratio.
   */
  get drawWidth() {
    return this.screen.drawWidth;
  }
  /**
   * Returns half the width of the engine's visible drawing surface in pixels including zoom and device pixel ratio.
   */
  get halfDrawWidth() {
    return this.screen.halfDrawWidth;
  }
  /**
   * Returns the height of the engine's visible drawing surface in pixels including zoom and device pixel ratio.
   */
  get drawHeight() {
    return this.screen.drawHeight;
  }
  /**
   * Returns half the height of the engine's visible drawing surface in pixels including zoom and device pixel ratio.
   */
  get halfDrawHeight() {
    return this.screen.halfDrawHeight;
  }
  /**
   * Returns whether excalibur detects the current screen to be HiDPI
   */
  get isHiDPI() {
    return this.screen.isHiDPI;
  }
  /**
   * Access {@apilink stats} that holds frame statistics.
   */
  get stats() {
    return this.debug.stats;
  }
  /**
   * The current {@apilink Scene} being drawn and updated on screen
   */
  get currentScene() {
    return this.director.currentScene;
  }
  /**
   * The current {@apilink Scene} being drawn and updated on screen
   */
  get currentSceneName() {
    return this.director.currentSceneName;
  }
  /**
   * The default {@apilink Scene} of the game, use {@apilink Engine.goToScene} to transition to different scenes.
   */
  get rootScene() {
    return this.director.rootScene;
  }
  /**
   * Contains all the scenes currently registered with Excalibur
   */
  get scenes() {
    return this.director.scenes;
  }
  /**
   * Indicates whether the engine is set to fullscreen or not
   */
  get isFullscreen() {
    return this.screen.isFullscreen;
  }
  /**
   * Indicates the current {@apilink DisplayMode} of the engine.
   */
  get displayMode() {
    return this.screen.displayMode;
  }
  /**
   * Returns the calculated pixel ration for use in rendering
   */
  get pixelRatio() {
    return this.screen.pixelRatio;
  }
  get isDebug() {
    return this._isDebug;
  }
  /**
   * Hints the graphics context to truncate fractional world space coordinates
   */
  get snapToPixel() {
    return this.graphicsContext.snapToPixel;
  }
  set snapToPixel(shouldSnapToPixel) {
    this.graphicsContext.snapToPixel = shouldSnapToPixel;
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
  static {
    /**
     * Default {@apilink EngineOptions}
     */
    this._DEFAULT_ENGINE_OPTIONS = {
      width: 0,
      height: 0,
      enableCanvasTransparency: true,
      useDrawSorting: true,
      configurePerformanceCanvas2DFallback: {
        allow: false,
        showPlayerMessage: false,
        threshold: { fps: 20, numberOfFrames: 100 }
      },
      canvasElementId: "",
      canvasElement: void 0,
      enableCanvasContextMenu: false,
      snapToPixel: false,
      antialiasing: true,
      pixelArt: false,
      garbageCollection: true,
      lighting: false,
      powerPreference: "high-performance",
      pointerScope: PointerScope.Canvas,
      suppressConsoleBootMessage: void 0,
      suppressMinimumBrowserFeatureDetection: void 0,
      suppressHiDPIScaling: void 0,
      suppressPlayButton: void 0,
      grabWindowFocus: true,
      scrollPreventionMode: 1 /* Canvas */,
      backgroundColor: Color.fromHex("#2185d0")
      // Excalibur blue
    };
  }
  _monitorPerformanceThresholdAndTriggerFallback() {
    const { allow } = this._originalOptions.configurePerformanceCanvas2DFallback;
    let { threshold, showPlayerMessage } = this._originalOptions.configurePerformanceCanvas2DFallback;
    if (threshold === void 0) {
      threshold = Engine._DEFAULT_ENGINE_OPTIONS.configurePerformanceCanvas2DFallback.threshold;
    }
    if (showPlayerMessage === void 0) {
      showPlayerMessage = Engine._DEFAULT_ENGINE_OPTIONS.configurePerformanceCanvas2DFallback.showPlayerMessage;
    }
    if (!Flags.isEnabled("use-canvas-context") && allow && this.isReady && !this._performanceThresholdTriggered) {
      if (this._fpsSamples.length === threshold.numberOfFrames) {
        this._fpsSamples.splice(0, 1);
      }
      this._fpsSamples.push(this.clock.fpsSampler.fps);
      let total = 0;
      for (let i = 0; i < this._fpsSamples.length; i++) {
        total += this._fpsSamples[i];
      }
      const average = total / this._fpsSamples.length;
      if (this._fpsSamples.length === threshold.numberOfFrames) {
        if (average <= threshold.fps) {
          this._performanceThresholdTriggered = true;
          this._logger.warn(
            `Switching to browser 2D Canvas fallback due to performance. Some features of Excalibur will not work in this mode.
this might mean your browser doesn't have webgl enabled or hardware acceleration is unavailable.

If in Chrome:
  * Visit Settings > Advanced > System, and ensure "Use Hardware Acceleration" is checked.
  * Visit chrome://flags/#ignore-gpu-blocklist and ensure "Override software rendering list" is "enabled"
If in Firefox, visit about:config
  * Ensure webgl.disabled = false
  * Ensure webgl.force-enabled = true
  * Ensure layers.acceleration.force-enabled = true

Read more about this issue at https://excaliburjs.com/docs/performance`
          );
          if (showPlayerMessage) {
            this._toaster.toast(
              "Excalibur is encountering performance issues. It's possible that your browser doesn't have hardware acceleration enabled. Visit [LINK] for more information and potential solutions.",
              "https://excaliburjs.com/docs/performance"
            );
          }
          this.useCanvas2DFallback();
          this.emit("fallbackgraphicscontext", this.graphicsContext);
        }
      }
    }
  }
  /**
   * Switches the engine's graphics context to the 2D Canvas.
   * @warning Some features of Excalibur will not work in this mode.
   */
  useCanvas2DFallback() {
    const newCanvas = this.canvas.cloneNode(false);
    this.canvas.parentNode.replaceChild(newCanvas, this.canvas);
    this.canvas = newCanvas;
    const options = { ...this._originalOptions, antialiasing: this.screen.antialiasing };
    const displayMode = this._originalDisplayMode;
    this.graphicsContext = new ExcaliburGraphicsContext2DCanvas({
      canvasElement: this.canvas,
      enableTransparency: this.enableCanvasTransparency,
      antialiasing: options.antialiasing,
      backgroundColor: options.backgroundColor,
      snapToPixel: options.snapToPixel,
      useDrawSorting: options.useDrawSorting
    });
    if (this.screen) {
      this.screen.dispose();
    }
    this.screen = new Screen({
      canvas: this.canvas,
      context: this.graphicsContext,
      antialiasing: options.antialiasing ?? true,
      browser: this.browser,
      viewport: options.viewport ?? (options.width && options.height ? { width: options.width, height: options.height } : Resolution.SVGA),
      resolution: options.resolution,
      displayMode,
      pixelRatio: options.suppressHiDPIScaling ? 1 : options.pixelRatio ?? void 0
    });
    this.screen.setCurrentCamera(this.currentScene.camera);
    this.input.pointers.detach();
    const pointerTarget = options && options.pointerScope === PointerScope.Document ? document : this.canvas;
    this.input.pointers = this.input.pointers.recreate(pointerTarget, this);
    this.input.pointers.init();
  }
  /**
   * Attempts to completely clean up excalibur resources, including removing the canvas from the dom.
   *
   * To start again you will need to new up an Engine.
   */
  dispose() {
    if (!this._disposed) {
      this._disposed = true;
      this.stop();
      this._garbageCollector.forceCollectAll();
      this.input.setEnabled(false);
      this.input.pointers.detach();
      this.director.dispose();
      for (const plugin of this.plugins) {
        plugin.dispose?.();
      }
      if (this._hasCreatedCanvas) {
        this.canvas.parentNode.removeChild(this.canvas);
      }
      this.canvas = null;
      this.screen.dispose();
      this.graphicsContext.dispose();
      this.graphicsContext = null;
      Engine.InstanceCount--;
    }
  }
  get isDisposed() {
    return this._disposed;
  }
  /**
   * Returns a BoundingBox of the top left corner of the screen
   * and the bottom right corner of the screen.
   */
  getWorldBounds() {
    return this.screen.getWorldBounds();
  }
  /**
   * Gets the current engine timescale factor (default is 1.0 which is 1:1 time)
   */
  get timescale() {
    return this._timescale;
  }
  /**
   * Sets the current engine timescale factor. Useful for creating slow-motion effects or fast-forward effects
   * when using time-based movement.
   */
  set timescale(value) {
    if (value < 0) {
      Logger.getInstance().warnOnce("engine.timescale to a value less than 0 are ignored");
      return;
    }
    this._timescale = value;
  }
  /**
   * Adds a {@apilink Timer} to the {@apilink currentScene}.
   * @param timer  The timer to add to the {@apilink currentScene}.
   */
  addTimer(timer) {
    return this.currentScene.addTimer(timer);
  }
  /**
   * Removes a {@apilink Timer} from the {@apilink currentScene}.
   * @param timer  The timer to remove to the {@apilink currentScene}.
   */
  removeTimer(timer) {
    return this.currentScene.removeTimer(timer);
  }
  /**
   * Adds a {@apilink Scene} to the engine, think of scenes in Excalibur as you
   * would levels or menus.
   * @param key  The name of the scene, must be unique
   * @param scene The scene to add to the engine
   */
  addScene(key, scene) {
    this.director.add(key, scene);
    return this;
  }
  /**
   * @internal
   */
  removeScene(entity) {
    this.director.remove(entity);
  }
  add(entity) {
    if (arguments.length === 2) {
      this.director.add(arguments[0], arguments[1]);
      return;
    }
    const maybeDeferred = this.director.getDeferredScene();
    if (maybeDeferred instanceof Scene) {
      maybeDeferred.add(entity);
    } else {
      this.currentScene.add(entity);
    }
  }
  remove(entity) {
    if (entity instanceof Entity) {
      this.currentScene.remove(entity);
    }
    if (entity instanceof Scene || isSceneConstructor(entity)) {
      this.removeScene(entity);
    }
    if (typeof entity === "string") {
      this.removeScene(entity);
    }
  }
  /**
   * Changes the current scene with optionally supplied:
   * * Activation data
   * * Transitions
   * * Loaders
   *
   * Example:
   * ```typescript
   * game.goToScene('myScene', {
   *   sceneActivationData: {any: 'thing at all'},
   *   destinationIn: new FadeInOut({duration: 1000, direction: 'in'}),
   *   sourceOut: new FadeInOut({duration: 1000, direction: 'out'}),
   *   loader: MyLoader
   * });
   * ```
   *
   * Scenes are defined in the Engine constructor
   * ```typescript
   * const engine = new ex.Engine({
      scenes: {...}
    });
   * ```
   * Or by adding dynamically
   *
   * ```typescript
   * engine.addScene('myScene', new ex.Scene());
   * ```
   * @param destinationScene
   * @param options
   */
  async goToScene(destinationScene, options) {
    await this.scope(async () => {
      await this.director.goToScene(destinationScene, options);
    });
  }
  /**
   * Transforms the current x, y from screen coordinates to world coordinates
   * @param point  Screen coordinate to convert
   */
  screenToWorldCoordinates(point) {
    return this.screen.screenToWorldCoordinates(point);
  }
  /**
   * Transforms a world coordinate, to a screen coordinate
   * @param point  World coordinate to convert
   */
  worldToScreenCoordinates(point) {
    return this.screen.worldToScreenCoordinates(point);
  }
  /**
   * Initializes the internal canvas, rendering context, display mode, and native event listeners
   */
  _initialize(options) {
    this.pageScrollPreventionMode = options?.scrollPreventionMode;
    const pointerTarget = options && options.pointerScope === PointerScope.Document ? document : this.canvas;
    const grabWindowFocus = this._originalOptions?.grabWindowFocus ?? true;
    this.input = new InputHost({
      global: this.global,
      pointerTarget,
      grabWindowFocus,
      engine: this
    });
    this.inputMapper = this.input.inputMapper;
    this.browser.document.on("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        this.events.emit("hidden", new HiddenEvent(this));
        this._logger.debug("Window hidden");
      } else if (document.visibilityState === "visible") {
        this.events.emit("visible", new VisibleEvent(this));
        this._logger.debug("Window visible");
      }
    });
    if (!this.canvasElementId && !options?.canvasElement) {
      document.body.appendChild(this.canvas);
    }
    for (const plugin of this._plugins) {
      if (plugin.onEnginePostConfig) {
        plugin.onEnginePostConfig?.(this, options ?? {});
      }
    }
  }
  setInputEnabled(enabled) {
    this._inputEnabled = enabled;
    this.input.setEnabled(this._inputEnabled);
  }
  onInitialize(engine) {
  }
  /**
   * Gets whether the actor is Initialized
   */
  get isInitialized() {
    return this._isInitialized;
  }
  async _overrideInitialize(engine) {
    if (!this.isInitialized) {
      for (const plugin of this._plugins) {
        if (plugin.onEnginePreInitialize) {
          plugin.onEnginePreInitialize(this);
        }
      }
      await this.director.onInitialize();
      await this.onInitialize(engine);
      this.events.emit("initialize", new InitializeEvent(engine, this));
      this._isInitialized = true;
      for (const plugin of this._plugins) {
        if (plugin.onEnginePostInitialize) {
          plugin.onEnginePostInitialize(this);
        }
      }
    }
  }
  /**
   * Updates the entire state of the game
   * @param elapsed  Number of milliseconds elapsed since the last update.
   */
  _update(elapsed) {
    if (this._isLoading) {
      this._loader?.onUpdate(this, elapsed);
      this.input.update();
      return;
    }
    this.clock.__runScheduledCbs("preupdate");
    this._preupdate(elapsed);
    this.currentScene.update(this, elapsed);
    this.graphicsContext.updatePostProcessors(elapsed);
    this.clock.__runScheduledCbs("postupdate");
    this._postupdate(elapsed);
    this.input.update();
  }
  /**
   * @internal
   */
  _preupdate(elapsed) {
    this.emit("preupdate", new PreUpdateEvent(this, elapsed, this));
    this.onPreUpdate(this, elapsed);
  }
  /**
   * Safe to override method
   * @param engine The reference to the current game engine
   * @param elapsed  The time elapsed since the last update in milliseconds
   */
  onPreUpdate(engine, elapsed) {
  }
  /**
   * @internal
   */
  _postupdate(elapsed) {
    this.emit("postupdate", new PostUpdateEvent(this, elapsed, this));
    this.onPostUpdate(this, elapsed);
  }
  /**
   * Safe to override method
   * @param engine The reference to the current game engine
   * @param elapsed  The time elapsed since the last update in milliseconds
   */
  onPostUpdate(engine, elapsed) {
  }
  /**
   * Draws the entire game
   * @param elapsed  Number of milliseconds elapsed since the last draw.
   */
  _draw(elapsed) {
    this.graphicsContext.backgroundColor = this.currentScene.backgroundColor ?? this.backgroundColor;
    this.graphicsContext.beginDrawLifecycle();
    this.graphicsContext.clear();
    this.clock.__runScheduledCbs("predraw");
    this._predraw(this.graphicsContext, elapsed);
    if (this._isLoading) {
      if (!this._hideLoader) {
        this._loader?.canvas.draw(this.graphicsContext, 0, 0);
        this.clock.__runScheduledCbs("postdraw");
        this.graphicsContext.flush();
        this.graphicsContext.endDrawLifecycle();
      }
      return;
    }
    this.currentScene.draw(this.graphicsContext, elapsed);
    this.clock.__runScheduledCbs("postdraw");
    this._postdraw(this.graphicsContext, elapsed);
    this.graphicsContext.flush();
    this.graphicsContext.endDrawLifecycle();
    this._checkForScreenShots();
  }
  /**
   * @internal
   */
  _predraw(ctx, elapsed) {
    this.emit("predraw", new PreDrawEvent(ctx, elapsed, this));
    this.onPreDraw(ctx, elapsed);
  }
  /**
   * Safe to override method to hook into pre draw
   * @param ctx {@link ExcaliburGraphicsContext} for drawing
   * @param elapsed  Number of milliseconds elapsed since the last draw.
   */
  onPreDraw(ctx, elapsed) {
  }
  /**
   * @internal
   */
  _postdraw(ctx, elapsed) {
    this.emit("postdraw", new PostDrawEvent(ctx, elapsed, this));
    this.onPostDraw(ctx, elapsed);
  }
  /**
   * Safe to override method to hook into pre draw
   * @param ctx {@link ExcaliburGraphicsContext} for drawing
   * @param elapsed  Number of milliseconds elapsed since the last draw.
   */
  onPostDraw(ctx, elapsed) {
  }
  /**
   * Enable or disable Excalibur debugging functionality.
   * @param show whether debug drawing is shown
   */
  showDebug(show) {
    this._isDebug = show;
  }
  /**
   * Toggle Excalibur debugging functionality.
   */
  toggleDebug() {
    this._isDebug = !this._isDebug;
    return this._isDebug;
  }
  /**
   * Returns true when loading is totally complete and the player has clicked start
   */
  get isLoaded() {
    return !this._isLoading;
  }
  /**
   * True once the engine has finished starting up, see {@apilink Engine.ready} to await it
   */
  get isReady() {
    return this._isReadyFuture.isComplete;
  }
  /**
   * Resolves when the engine is ready, `await engine.ready`
   */
  get ready() {
    return this._isReadyFuture.promise;
  }
  async start(sceneNameOrLoader, options) {
    await this.scope(async () => {
      if (!this._compatible) {
        throw new Error("Excalibur is incompatible with your browser");
      }
      this._isLoading = true;
      let loader;
      if (sceneNameOrLoader instanceof DefaultLoader) {
        loader = sceneNameOrLoader;
      } else if (typeof sceneNameOrLoader === "string") {
        this.director.configureStart(sceneNameOrLoader, options);
        loader = this.director.mainLoader;
      }
      this._logger.debug("Starting game clock...");
      this.browser.resume();
      this.clock.start();
      if (this.garbageCollectorConfig) {
        this._garbageCollector.start();
      }
      this._logger.debug("Game clock started");
      for (const plugin of this._plugins) {
        await plugin.onLoad?.();
      }
      await this.load(loader ?? new Loader());
      this._isLoading = false;
      for (const plugin of this._plugins) {
        await plugin.onLoadComplete?.();
      }
      await this._overrideInitialize(this);
      this._isReadyFuture.resolve();
      this.emit("start", new GameStartEvent(this));
      return this._isReadyFuture.promise;
    });
  }
  _mainloop(elapsed) {
    this.scope(() => {
      this.emit("preframe", new PreFrameEvent(this, this.stats.prevFrame));
      const elapsedMs = elapsed * this.timescale;
      this.currentFrameElapsed = elapsedMs;
      const frameId = this.stats.prevFrame.id + 1;
      this.stats.currFrame.reset();
      this.stats.currFrame.id = frameId;
      this.stats.currFrame.elapsed = elapsedMs;
      this.stats.currFrame.fps = this.clock.fpsSampler.fps;
      GraphicsDiagnostics.clear();
      const beforeUpdate = this.clock.now();
      const fixedTimestepMs = this.fixedUpdateTimestep;
      if (this.fixedUpdateTimestep) {
        this._lagMs += elapsedMs;
        while (this._lagMs >= fixedTimestepMs) {
          this._update(fixedTimestepMs);
          this._lagMs -= fixedTimestepMs;
        }
      } else {
        this._update(elapsedMs);
      }
      const afterUpdate = this.clock.now();
      this.currentFrameLag = this._lagMs;
      this._draw(elapsedMs);
      const afterDraw = this.clock.now();
      this.stats.currFrame.duration.update = afterUpdate - beforeUpdate;
      this.stats.currFrame.duration.draw = afterDraw - afterUpdate;
      this.stats.currFrame.graphics.drawnImages = GraphicsDiagnostics.DrawnImagesCount;
      this.stats.currFrame.graphics.drawCalls = GraphicsDiagnostics.DrawCallCount;
      this.stats.currFrame.graphics.rendererSwaps = GraphicsDiagnostics.RendererSwaps;
      this.emit("postframe", new PostFrameEvent(this, this.stats.currFrame));
      this.stats.prevFrame.reset(this.stats.currFrame);
      this._monitorPerformanceThresholdAndTriggerFallback();
    });
  }
  /**
   * Stops Excalibur's main loop, useful for pausing the game.
   */
  stop() {
    if (this.clock.isRunning) {
      this.emit("stop", new GameStopEvent(this));
      this.browser.pause();
      this.clock.stop();
      this._garbageCollector.stop();
      this._logger.debug("Game stopped");
    }
  }
  /**
   * Returns the Engine's running status, Useful for checking whether engine is running or paused.
   */
  get isRunning() {
    return this.clock.isRunning;
  }
  /**
   * Takes a screen shot of the current viewport and returns it as an
   * HTML Image Element.
   * @param preserveHiDPIResolution in the case of HiDPI return the full scaled backing image, by default false
   */
  screenshot(preserveHiDPIResolution = false) {
    const screenShotPromise = new Promise((resolve) => {
      this._screenShotRequests.push({ preserveHiDPIResolution, resolve });
    });
    return screenShotPromise;
  }
  _checkForScreenShots() {
    for (const request of this._screenShotRequests) {
      const finalWidth = request.preserveHiDPIResolution ? this.canvas.width : this.screen.resolution.width;
      const finalHeight = request.preserveHiDPIResolution ? this.canvas.height : this.screen.resolution.height;
      const screenshot = document.createElement("canvas");
      screenshot.width = finalWidth;
      screenshot.height = finalHeight;
      const ctx = screenshot.getContext("2d");
      ctx.imageSmoothingEnabled = this.screen.antialiasing;
      ctx.drawImage(this.canvas, 0, 0, finalWidth, finalHeight);
      const result = new Image();
      const raw = screenshot.toDataURL("image/png");
      result.onload = () => {
        request.resolve(result);
      };
      result.src = raw;
    }
    this._screenShotRequests.length = 0;
  }
  /**
   * Another option available to you to load resources into the game.
   * Immediately after calling this the game will pause and the loading screen
   * will appear.
   * @param loader  Some {@apilink Loadable} such as a {@apilink Loader} collection, {@apilink Sound}, or {@apilink Texture}.
   */
  async load(loader, hideLoader = false) {
    await this.scope(async () => {
      if (loader.isLoaded) {
        return;
      }
      try {
        this._loader = loader;
        this._isLoading = true;
        this._hideLoader = hideLoader;
        if (loader instanceof Loader) {
          loader.suppressPlayButton = loader.suppressPlayButton || this._suppressPlayButton;
        }
        this._loader.onInitialize(this);
        await loader.load();
      } catch (e) {
        this._logger.error("Error loading resources, things may not behave properly", e);
        await Promise.resolve();
      } finally {
        if (this._loader === loader) {
          this._isLoading = false;
          this._hideLoader = false;
          this._loader = null;
        }
      }
    });
  }
}
export {
  Engine,
  EngineEvents,
  ScrollPreventionMode
};

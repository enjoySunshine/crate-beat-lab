import { vec, Vector } from "./math/vector.js";
import { Logger } from "./util/log.js";
import { BoundingBox } from "./collision/index.js";
import { getPosition } from "./util/util.js";
import { ExcaliburGraphicsContextWebGL } from "./graphics/context/excalibur-graphics-context-webgl.js";
import { ExcaliburGraphicsContext2DCanvas } from "./graphics/context/excalibur-graphics-context-2d-canvas.js";
import { EventEmitter } from "./event-emitter.js";
var DisplayMode = /* @__PURE__ */ ((DisplayMode2) => {
  DisplayMode2["Fixed"] = "Fixed";
  DisplayMode2["FitContainerAndFill"] = "FitContainerAndFill";
  DisplayMode2["FitScreenAndFill"] = "FitScreenAndFill";
  DisplayMode2["FitContainerAndZoom"] = "FitContainerAndZoom";
  DisplayMode2["FitScreenAndZoom"] = "FitScreenAndZoom";
  DisplayMode2["FitScreen"] = "FitScreen";
  DisplayMode2["FillScreen"] = "FillScreen";
  DisplayMode2["FitContainer"] = "FitContainer";
  DisplayMode2["FillContainer"] = "FillContainer";
  return DisplayMode2;
})(DisplayMode || {});
class Resolution {
  /* istanbul ignore next */
  static get SVGA() {
    return { width: 800, height: 600 };
  }
  /* istanbul ignore next */
  static get Standard() {
    return { width: 1920, height: 1080 };
  }
  /* istanbul ignore next */
  static get Atari2600() {
    return { width: 160, height: 192 };
  }
  /* istanbul ignore next */
  static get GameBoy() {
    return { width: 160, height: 144 };
  }
  /* istanbul ignore next */
  static get GameBoyAdvance() {
    return { width: 240, height: 160 };
  }
  /* istanbul ignore next */
  static get NintendoDS() {
    return { width: 256, height: 192 };
  }
  /* istanbul ignore next */
  static get NES() {
    return { width: 256, height: 224 };
  }
  /* istanbul ignore next */
  static get SNES() {
    return { width: 256, height: 244 };
  }
}
const ScreenEvents = {
  ScreenResize: "resize",
  PixelRatioChange: "pixelratio",
  FullscreenChange: "fullscreen"
};
class Screen {
  constructor(options) {
    /**
     * Listen to screen events {@apilink ScreenEvents}
     */
    this.events = new EventEmitter();
    this._antialiasing = true;
    this._canvasImageRendering = "auto";
    this._resolutionStack = [];
    this._viewportStack = [];
    this._isFullscreen = false;
    this._isDisposed = false;
    this._logger = Logger.getInstance();
    /** What the page had in `body.style.margin`/`overflow` before a fit mode took them. */
    this._savedBodyStyle = null;
    this._fullscreenChangeHandler = () => {
      if (this._isDisposed) {
        return;
      }
      this._isFullscreen = !this._isFullscreen;
      this._logger.debug("Fullscreen Change", this._isFullscreen);
      this.events.emit("fullscreen", {
        fullscreen: this.isFullscreen
      });
    };
    this._pixelRatioChangeHandler = () => {
      if (this._isDisposed) {
        return;
      }
      this._logger.debug("Pixel Ratio Change", window.devicePixelRatio);
      this._listenForPixelRatio();
      this._devicePixelRatio = this._calculateDevicePixelRatio();
      this.applyResolutionAndViewport();
      this.events.emit("pixelratio", {
        pixelRatio: this.pixelRatio
      });
    };
    this._resizeHandler = () => {
      if (this._isDisposed) {
        return;
      }
      const parent = this.parent;
      this._logger.debug("View port resized");
      this._setResolutionAndViewportByDisplayMode(parent);
      this.applyResolutionAndViewport();
      this.events.emit("resize", {
        resolution: this.resolution,
        viewport: this.viewport
      });
    };
    // Asking the window.devicePixelRatio is expensive we do it once
    this._devicePixelRatio = this._calculateDevicePixelRatio();
    this._contentArea = new BoundingBox();
    this._unsafeArea = new BoundingBox();
    this._contentAreaOffset = Vector.Zero;
    this.viewport = options.viewport;
    this.resolution = options.resolution ?? { ...this.viewport };
    this._contentResolution = this.resolution;
    this._displayMode = options.displayMode ?? "Fixed" /* Fixed */;
    this._canvas = options.canvas;
    this.graphicsContext = options.context;
    this._antialiasing = options.antialiasing ?? this._antialiasing;
    this._canvasImageRendering = options.canvasImageRendering ?? this._canvasImageRendering;
    this._browser = options.browser;
    this._pixelRatioOverride = options.pixelRatio;
    this._applyDisplayMode();
    this._listenForPixelRatio();
    this._canvas.addEventListener("fullscreenchange", this._fullscreenChangeHandler);
    this.applyResolutionAndViewport();
  }
  _listenForPixelRatio() {
    if (this._mediaQueryList && !this._mediaQueryList.addEventListener) {
      this._mediaQueryList.removeListener(this._pixelRatioChangeHandler);
    }
    this._mediaQueryList = this._browser.window.nativeComponent.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    if (this._mediaQueryList.addEventListener) {
      this._mediaQueryList.addEventListener("change", this._pixelRatioChangeHandler, { once: true });
    } else {
      this._mediaQueryList.addListener(this._pixelRatioChangeHandler);
    }
  }
  dispose() {
    if (!this._isDisposed) {
      this._isDisposed = true;
      this.events.clear();
      this._browser.window.off("resize", this._resizeHandler);
      this._browser.window.clear();
      if (this._resizeObserver) {
        this._resizeObserver.disconnect();
      }
      if (!(this.parent instanceof Window)) {
        this.parent.removeEventListener("resize", this._resizeHandler);
      }
      if (this._mediaQueryList.removeEventListener) {
        this._mediaQueryList.removeEventListener("change", this._pixelRatioChangeHandler);
      } else {
        this._mediaQueryList.removeListener(this._pixelRatioChangeHandler);
      }
      this._canvas.removeEventListener("fullscreenchange", this._fullscreenChangeHandler);
      this._restoreBodyScroll();
      this._canvas = null;
    }
  }
  _calculateDevicePixelRatio() {
    if (window.devicePixelRatio < 1) {
      return 1;
    }
    const devicePixelRatio = window.devicePixelRatio || 1;
    return devicePixelRatio;
  }
  /**
   * Returns the computed pixel ratio, first using any override, then the device pixel ratio
   */
  get pixelRatio() {
    if (this._pixelRatioOverride) {
      return this._pixelRatioOverride;
    }
    return this._devicePixelRatio;
  }
  /**
   * This calculates the ratio between excalibur pixels and the HTML pixels.
   *
   * This is useful for scaling HTML UI so that it matches your game.
   */
  get worldToPagePixelRatio() {
    if (this._canvas) {
      const pageOrigin = this.worldToPageCoordinates(Vector.Zero);
      const pageDistance = this.worldToPageCoordinates(vec(1, 0)).sub(pageOrigin);
      const pixelConversion = pageDistance.x;
      return pixelConversion;
    } else {
      return 1;
    }
  }
  /**
   * Get or set the pixel ratio override
   *
   * You will need to call applyResolutionAndViewport() affect change on the screen
   */
  get pixelRatioOverride() {
    return this._pixelRatioOverride;
  }
  set pixelRatioOverride(value) {
    this._pixelRatioOverride = value;
  }
  get isHiDPI() {
    return this.pixelRatio !== 1;
  }
  get displayMode() {
    return this._displayMode;
  }
  get canvas() {
    return this._canvas;
  }
  get parent() {
    switch (this.displayMode) {
      case "FillContainer" /* FillContainer */:
      case "FitContainer" /* FitContainer */:
      case "FitContainerAndFill" /* FitContainerAndFill */:
      case "FitContainerAndZoom" /* FitContainerAndZoom */:
        return this.canvas.parentElement || document.body;
      default:
        return window;
    }
  }
  get resolution() {
    return this._resolution;
  }
  set resolution(resolution) {
    this._resolution = resolution;
  }
  /**
   * Returns screen dimensions in pixels or percentage
   */
  get viewport() {
    if (this._viewport) {
      return this._viewport;
    }
    return this._resolution;
  }
  set viewport(viewport) {
    this._viewport = viewport;
  }
  get aspectRatio() {
    return this._resolution.width / this._resolution.height;
  }
  get scaledWidth() {
    return this._resolution.width * this.pixelRatio;
  }
  get scaledHeight() {
    return this._resolution.height * this.pixelRatio;
  }
  setCurrentCamera(camera) {
    this._camera = camera;
  }
  pushResolutionAndViewport() {
    this._resolutionStack.push(this.resolution);
    this._viewportStack.push(this.viewport);
    this.resolution = { ...this.resolution };
    this.viewport = { ...this.viewport };
  }
  peekViewport() {
    return this._viewportStack[this._viewportStack.length - 1];
  }
  peekResolution() {
    return this._resolutionStack[this._resolutionStack.length - 1];
  }
  popResolutionAndViewport() {
    if (this._resolutionStack.length && this._viewportStack.length) {
      this.resolution = this._resolutionStack.pop();
      this.viewport = this._viewportStack.pop();
    }
  }
  applyResolutionAndViewport() {
    if (this.graphicsContext instanceof ExcaliburGraphicsContextWebGL) {
      const scaledResolutionSupported = this.graphicsContext.checkIfResolutionSupported({
        width: this.scaledWidth,
        height: this.scaledHeight
      });
      if (!scaledResolutionSupported) {
        this._logger.warnOnce(
          `The currently configured resolution (${this.resolution.width}x${this.resolution.height}) and pixel ratio (${this.pixelRatio}) are too large for the platform WebGL implementation, this may work but cause WebGL rendering to behave oddly. Try reducing the resolution or disabling Hi DPI scaling to avoid this (read more here https://excaliburjs.com/docs/screens#understanding-viewport--resolution).`
        );
        if (!this.pixelRatioOverride) {
          let currentPixelRatio = Math.max(1, this.pixelRatio - 0.5);
          let newResolutionSupported = false;
          while (currentPixelRatio > 1 && !newResolutionSupported) {
            currentPixelRatio = Math.max(1, currentPixelRatio - 0.5);
            const width = this._resolution.width * currentPixelRatio;
            const height = this._resolution.height * currentPixelRatio;
            newResolutionSupported = this.graphicsContext.checkIfResolutionSupported({ width, height });
          }
          this.pixelRatioOverride = currentPixelRatio;
          this._logger.warnOnce(
            `Scaled resolution too big attempted recovery! Pixel ratio was automatically reduced to (${this.pixelRatio}) to avoid 4k texture limit. Setting \`ex.Engine({pixelRatio: ...}) will override any automatic recalculation, do so at your own risk.\`  (read more here https://excaliburjs.com/docs/screens#understanding-viewport--resolution).`
          );
        }
      }
    }
    this._canvas.width = this.scaledWidth;
    this._canvas.height = this.scaledHeight;
    if (this._canvasImageRendering === "auto") {
      this._canvas.style.imageRendering = "auto";
    } else {
      this._canvas.style.imageRendering = "pixelated";
      if (this._canvas.style.imageRendering === "") {
        this._canvas.style.imageRendering = "crisp-edges";
      }
    }
    const widthUnit = this.viewport.widthUnit === "percent" ? "%" : "px";
    const heightUnit = this.viewport.heightUnit === "percent" ? "%" : "px";
    this._canvas.style.width = this.viewport.width + widthUnit;
    this._canvas.style.height = this.viewport.height + heightUnit;
    this.graphicsContext.updateViewport(this.resolution);
    this.graphicsContext.resetTransform();
    this.graphicsContext.smoothing = this._antialiasing;
    if (this.graphicsContext instanceof ExcaliburGraphicsContext2DCanvas) {
      this.graphicsContext.scale(this.pixelRatio, this.pixelRatio);
    }
    document.documentElement.style.setProperty("--ex-pixel-ratio", this.worldToPagePixelRatio.toString());
  }
  /**
   * Get or set screen antialiasing,
   *
   * If true smoothing is applied
   */
  get antialiasing() {
    return this._antialiasing;
  }
  /**
   * Get or set screen antialiasing
   */
  set antialiasing(isSmooth) {
    this._antialiasing = isSmooth;
    this.graphicsContext.smoothing = this._antialiasing;
  }
  /**
   * Returns true if excalibur is fullscreen using the browser fullscreen api
   */
  get isFullscreen() {
    return this._isFullscreen;
  }
  /**
   * Requests to enter fullscreen using the browser fullscreen api, requires user interaction to be successful.
   * For example, wire this to a user click handler.
   *
   * Optionally specify a target element id to go fullscreen, by default the game canvas is used
   * @param elementId
   */
  enterFullscreen(elementId) {
    if (elementId) {
      const maybeElement = document.getElementById(elementId);
      if (maybeElement?.requestFullscreen || maybeElement?.webkitRequestFullscreen) {
        if (!maybeElement?.getAttribute("ex-fullscreen-listener")) {
          maybeElement.setAttribute("ex-fullscreen-listener", "true");
          maybeElement.addEventListener("fullscreenchange", this._fullscreenChangeHandler);
        }
        if (maybeElement?.requestFullscreen) {
          return maybeElement.requestFullscreen() ?? Promise.resolve();
        } else if (maybeElement.webkitRequestFullscreen) {
          return maybeElement.webkitRequestFullscreen() ?? Promise.resolve();
        }
      }
    }
    if (this._canvas?.requestFullscreen) {
      return this._canvas?.requestFullscreen() ?? Promise.resolve();
    } else if (this._canvas.webkitRequestFullscreen) {
      return this._canvas.webkitRequestFullscreen() ?? Promise.resolve();
    }
    this._logger.warnOnce("Could not go fullscreen, is this an iPhone? Currently Apple does not support fullscreen on iPhones");
    return Promise.resolve();
  }
  exitFullscreen() {
    return document.exitFullscreen();
  }
  _viewportToPixels(viewport) {
    return {
      width: viewport.widthUnit === "percent" ? this.canvas.offsetWidth : viewport.width,
      height: viewport.heightUnit === "percent" ? this.canvas.offsetHeight : viewport.height
    };
  }
  /**
   * Takes a coordinate in normal html page space, for example from a pointer move event, and translates it to
   * Excalibur screen space.
   *
   * Excalibur screen space is rooted at the top-left (0, 0) of the {@apilink Screen.contentArea} (the safe
   * content area), and extends to (contentArea.width, contentArea.height). Anywhere the safe area differs from
   * the full resolution (e.g. {@apilink DisplayMode.FitScreenAndFill}, {@apilink DisplayMode.FitContainerAndFill},
   * {@apilink DisplayMode.FitScreenAndZoom}, {@apilink DisplayMode.FitContainerAndZoom}) the screen-space origin
   * is shifted into the safe area, not the raw canvas top-left.
   *
   * This matches how {@apilink ScreenElement | `screen elements`} and {@apilink CoordPlane.Screen} entities are
   * drawn: their local (0, 0) sits at {@apilink Screen.contentArea}.topLeft.
   * @param point
   */
  pageToScreenCoordinates(point) {
    let newX = point.x;
    let newY = point.y;
    if (!this._isFullscreen) {
      newX -= getPosition(this._canvas).x;
      newY -= getPosition(this._canvas).y;
    }
    const viewport = this._viewportToPixels(this.viewport);
    if (this._isFullscreen) {
      if (window.innerWidth / this.aspectRatio < window.innerHeight) {
        const screenHeight = window.innerWidth / this.aspectRatio;
        const screenMarginY = (window.innerHeight - screenHeight) / 2;
        newY = (newY - screenMarginY) / screenHeight * viewport.height;
        newX = newX / window.innerWidth * viewport.width;
      } else {
        const screenWidth = window.innerHeight * this.aspectRatio;
        const screenMarginX = (window.innerWidth - screenWidth) / 2;
        newX = (newX - screenMarginX) / screenWidth * viewport.width;
        newY = newY / window.innerHeight * viewport.height;
      }
    }
    newX = newX / viewport.width * this.resolution.width;
    newY = newY / viewport.height * this.resolution.height;
    newX = newX - this.contentAreaOffset.x;
    newY = newY - this.contentAreaOffset.y;
    return new Vector(newX, newY);
  }
  /**
   * Takes a coordinate in Excalibur screen space, and translates it to normal html page space. For example,
   * this is where html elements might live if you want to position them relative to Excalibur.
   *
   * Excalibur screen space is rooted at the top-left (0, 0) of the {@apilink Screen.contentArea} (the safe
   * content area), the inverse of {@apilink Screen.pageToScreenCoordinates}.
   * @param point
   */
  screenToPageCoordinates(point) {
    let newX = point.x;
    let newY = point.y;
    newX = newX + this.contentAreaOffset.x;
    newY = newY + this.contentAreaOffset.y;
    const viewport = this._viewportToPixels(this.viewport);
    newX = newX / this.resolution.width * viewport.width;
    newY = newY / this.resolution.height * viewport.height;
    if (this._isFullscreen) {
      if (window.innerWidth / this.aspectRatio < window.innerHeight) {
        const screenHeight = window.innerWidth / this.aspectRatio;
        const screenMarginY = (window.innerHeight - screenHeight) / 2;
        newY = newY / viewport.height * screenHeight + screenMarginY;
        newX = newX / viewport.width * window.innerWidth;
      } else {
        const screenWidth = window.innerHeight * this.aspectRatio;
        const screenMarginX = (window.innerWidth - screenWidth) / 2;
        newX = newX / viewport.width * screenWidth + screenMarginX;
        newY = newY / viewport.height * window.innerHeight;
      }
    }
    if (!this._isFullscreen) {
      newX += getPosition(this._canvas).x;
      newY += getPosition(this._canvas).y;
    }
    return new Vector(newX, newY);
  }
  /**
   * Takes a coordinate in Excalibur screen space, and translates it to Excalibur world space.
   *
   * The screen coordinate is rooted at the top-left of the {@apilink Screen.contentArea} (the safe content area),
   * matching how {@apilink ScreenElement | `screen elements`} and {@apilink CoordPlane.Screen} entities are drawn.
   *
   * World space is where {@apilink Entity | `entities`} in Excalibur live by default {@apilink CoordPlane.World}
   * and extends infinitely out relative from the {@apilink Camera}.
   * @param point  Screen coordinate to convert
   */
  screenToWorldCoordinates(point) {
    point = point.add(this.contentAreaOffset);
    if (this._camera) {
      return this._camera.inverse.multiply(point);
    }
    return point.sub(vec(this.resolution.width / 2, this.resolution.height / 2));
  }
  /**
   * Takes a coordinate in Excalibur world space, and translates it to Excalibur screen space.
   *
   * Screen space is where {@apilink ScreenElement | `screen elements`} and {@apilink Entity | `entities`} with
   * {@apilink CoordPlane.Screen} live. The returned coordinate is rooted at the top-left of the
   * {@apilink Screen.contentArea} (the safe content area), matching how `CoordPlane.Screen` entities are drawn.
   * @param point  World coordinate to convert
   */
  worldToScreenCoordinates(point) {
    let screenPoint;
    if (this._camera) {
      screenPoint = this._camera.transform.multiply(point);
    } else {
      screenPoint = point.add(vec(this.resolution.width / 2, this.resolution.height / 2));
    }
    return screenPoint.sub(this.contentAreaOffset);
  }
  pageToWorldCoordinates(point) {
    const screen = this.pageToScreenCoordinates(point);
    return this.screenToWorldCoordinates(screen);
  }
  worldToPageCoordinates(point) {
    const screen = this.worldToScreenCoordinates(point);
    return this.screenToPageCoordinates(screen);
  }
  /**
   * Returns a BoundingBox of the top left corner of the screen
   * and the bottom right corner of the screen.
   *
   * World bounds are in world coordinates, useful for culling objects offscreen that are in world space
   */
  getWorldBounds() {
    const bounds = BoundingBox.fromDimension(this.resolution.width, this.resolution.height, Vector.Half).scale(vec(1 / this._camera.zoom, 1 / this._camera.zoom)).rotate(this._camera.rotation).translate(this._camera.drawPos);
    return bounds;
  }
  /**
   * Returns a BoundingBox of the top left corner of the screen and the bottom right corner of the screen.
   *
   * Screen bounds are in screen coordinates, useful for culling objects offscreen that are in screen space
   */
  getScreenBounds() {
    const bounds = BoundingBox.fromDimension(this.resolution.width, this.resolution.height, Vector.Zero, Vector.Zero);
    return bounds;
  }
  /**
   * The width of the game canvas in pixels (physical width component of the
   * resolution of the canvas element)
   */
  get canvasWidth() {
    return this.canvas.width;
  }
  /**
   * Returns half width of the game canvas in pixels (half physical width component)
   */
  get halfCanvasWidth() {
    return this.canvas.width / 2;
  }
  /**
   * The height of the game canvas in pixels, (physical height component of
   * the resolution of the canvas element)
   */
  get canvasHeight() {
    return this.canvas.height;
  }
  /**
   * Returns half height of the game canvas in pixels (half physical height component)
   */
  get halfCanvasHeight() {
    return this.canvas.height / 2;
  }
  /**
   * Returns the width of the engine's visible drawing surface in pixels including zoom and device pixel ratio.
   */
  get drawWidth() {
    if (this._camera) {
      return this.resolution.width / this._camera.zoom;
    }
    return this.resolution.width;
  }
  /**
   * Returns the width of the engine's visible drawing surface in pixels including zoom and device pixel ratio.
   */
  get width() {
    if (this._camera) {
      return this.resolution.width / this._camera.zoom;
    }
    return this.resolution.width;
  }
  /**
   * Returns half the width of the engine's visible drawing surface in pixels including zoom and device pixel ratio.
   */
  get halfDrawWidth() {
    return this.drawWidth / 2;
  }
  /**
   * Returns the height of the engine's visible drawing surface in pixels including zoom and device pixel ratio.
   */
  get drawHeight() {
    if (this._camera) {
      return this.resolution.height / this._camera.zoom;
    }
    return this.resolution.height;
  }
  get height() {
    if (this._camera) {
      return this.resolution.height / this._camera.zoom;
    }
    return this.resolution.height;
  }
  /**
   * Returns half the height of the engine's visible drawing surface in pixels including zoom and device pixel ratio.
   */
  get halfDrawHeight() {
    return this.drawHeight / 2;
  }
  /**
   * Returns screen center coordinates including zoom and device pixel ratio.
   */
  get center() {
    return vec(this.halfDrawWidth, this.halfDrawHeight);
  }
  /**
   * Returns the content area in screen space where it is safe to place content.
   *
   * Screen space is rooted at the top-left of the content area, so
   * `contentArea.topLeft` is always `(0, 0)` and `contentArea.bottomRight` is
   * `(contentArea.width, contentArea.height)`. To convert a screen-space point
   * back to the raw canvas/resolution frame, add
   * {@apilink Screen.contentAreaOffset}.
   *
   * // TODO(phase-3): a `CoordPlane.Canvas` could expose the raw resolution
   * frame to users that need true canvas-corner coordinates.
   */
  get contentArea() {
    return this._contentArea;
  }
  /**
   * Returns the unsafe area in screen space, this is the full screen and some space may not be onscreen.
   *
   * The unsafe area spans the full resolution, expressed in the same
   * content-area-rooted screen space as {@apilink Screen.contentArea}: when the
   * content area is inset from the canvas (e.g. {@apilink DisplayMode.FitScreenAndFill}),
   * `unsafeArea.topLeft` is negative by the clip amount and `unsafeArea.width`
   * equals {@apilink Screen.resolution}.width.
   */
  get unsafeArea() {
    return this._unsafeArea;
  }
  /**
   * Resolution-space offset of the safe content area's top-left corner. `(0, 0)`
   * when the content area fills the canvas (no clipping); positive when the
   * safe area is inset (e.g. under {@apilink DisplayMode.FitScreenAndFill}).
   *
   * Use this to convert between the {@apilink CoordPlane.Screen} frame (rooted
   * at {@apilink Screen.contentArea}.topLeft) and the raw canvas/resolution
   * frame (rooted at the canvas top-left). This is the value the engine
   * translates by before drawing {@apilink CoordPlane.Screen} entities, and the
   * inverse offset applied by {@apilink Screen.pageToScreenCoordinates} and
   * {@apilink Screen.screenToWorldCoordinates}.
   */
  get contentAreaOffset() {
    return this._contentAreaOffset;
  }
  /**
   * Fitting the canvas to the window means the page must not scroll behind it, so the screen
   * takes the body's margin and overflow. Remember what it replaced: `dispose()` puts it back,
   * instead of leaving the host page unable to scroll for the rest of its life.
   */
  _lockBodyScroll() {
    if (this._savedBodyStyle) {
      return;
    }
    const style = document.body.style;
    this._savedBodyStyle = { margin: style.margin, overflow: style.overflow };
    style.margin = "0px";
    style.overflow = "hidden";
  }
  /** Gives the body back the styles a fit mode took from it. */
  _restoreBodyScroll() {
    if (!this._savedBodyStyle) {
      return;
    }
    const style = document.body.style;
    style.margin = this._savedBodyStyle.margin;
    style.overflow = this._savedBodyStyle.overflow;
    this._savedBodyStyle = null;
  }
  _computeFit() {
    this._lockBodyScroll();
    const aspect = this.aspectRatio;
    let adjustedWidth = 0;
    let adjustedHeight = 0;
    if (window.innerWidth / aspect < window.innerHeight) {
      adjustedWidth = window.innerWidth;
      adjustedHeight = window.innerWidth / aspect;
    } else {
      adjustedWidth = window.innerHeight * aspect;
      adjustedHeight = window.innerHeight;
    }
    this.viewport = {
      width: adjustedWidth,
      height: adjustedHeight
    };
    this._contentAreaOffset = Vector.Zero;
    this._contentArea = BoundingBox.fromDimension(this.resolution.width, this.resolution.height, Vector.Zero);
    this._unsafeArea = BoundingBox.fromDimension(this.resolution.width, this.resolution.height, Vector.Zero);
    this.events.emit("resize", {
      resolution: this.resolution,
      viewport: this.viewport
    });
  }
  _computeFitScreenAndFill() {
    this._lockBodyScroll();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this._computeFitAndFill(vw, vh);
    this.events.emit("resize", {
      resolution: this.resolution,
      viewport: this.viewport
    });
  }
  _computeFitContainerAndFill() {
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
    this._computeFitAndFill(this.canvas.offsetWidth, this.canvas.offsetHeight, {
      width: 100,
      widthUnit: "percent",
      height: 100,
      heightUnit: "percent"
    });
    this.events.emit("resize", {
      resolution: this.resolution,
      viewport: this.viewport
    });
  }
  _computeFitAndFill(vw, vh, viewport) {
    this.viewport = viewport ?? {
      width: vw,
      height: vh
    };
    if (vw / vh <= this._contentResolution.width / this._contentResolution.height) {
      this.resolution = {
        width: vw * this._contentResolution.width / vw,
        height: vw * this._contentResolution.width / vw * vh / vw
      };
      const clip = (this.resolution.height - this._contentResolution.height) / 2;
      this._contentAreaOffset = vec(0, clip);
      this._contentArea = new BoundingBox({
        top: 0,
        left: 0,
        right: this._contentResolution.width,
        bottom: this._contentResolution.height
      });
      this._unsafeArea = new BoundingBox({
        top: -clip,
        left: 0,
        right: this._contentResolution.width,
        bottom: this._contentResolution.height + clip
      });
    } else {
      this.resolution = {
        width: vh * this._contentResolution.height / vh * vw / vh,
        height: vh * this._contentResolution.height / vh
      };
      const clip = (this.resolution.width - this._contentResolution.width) / 2;
      this._contentAreaOffset = vec(clip, 0);
      this._contentArea = new BoundingBox({
        top: 0,
        left: 0,
        right: this._contentResolution.width,
        bottom: this._contentResolution.height
      });
      this._unsafeArea = new BoundingBox({
        top: 0,
        left: -clip,
        right: this._contentResolution.width + clip,
        bottom: this._contentResolution.height
      });
    }
  }
  _computeFitScreenAndZoom() {
    this._lockBodyScroll();
    this.canvas.style.position = "absolute";
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this._computeFitAndZoom(vw, vh);
    this.events.emit("resize", {
      resolution: this.resolution,
      viewport: this.viewport
    });
  }
  _computeFitContainerAndZoom() {
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
    this.canvas.style.position = "relative";
    const parent = this.canvas.parentElement;
    parent.style.overflow = "hidden";
    const { offsetWidth: vw, offsetHeight: vh } = this.canvas;
    this._computeFitAndZoom(vw, vh);
    this.events.emit("resize", {
      resolution: this.resolution,
      viewport: this.viewport
    });
  }
  _computeFitAndZoom(vw, vh) {
    const aspect = this.aspectRatio;
    let adjustedWidth = 0;
    let adjustedHeight = 0;
    if (vw / aspect < vh) {
      adjustedWidth = vw;
      adjustedHeight = vw / aspect;
    } else {
      adjustedWidth = vh * aspect;
      adjustedHeight = vh;
    }
    const scaleX = vw / adjustedWidth;
    const scaleY = vh / adjustedHeight;
    const maxScaleFactor = Math.max(scaleX, scaleY);
    const zoomedWidth = adjustedWidth * maxScaleFactor;
    const zoomedHeight = adjustedHeight * maxScaleFactor;
    if (zoomedWidth > vw) {
      this.canvas.style.left = -(zoomedWidth - vw) / 2 + "px";
    } else {
      this.canvas.style.left = "";
    }
    if (zoomedHeight > vh) {
      this.canvas.style.top = -(zoomedHeight - vh) / 2 + "px";
    } else {
      this.canvas.style.top = "";
    }
    this.viewport = {
      width: zoomedWidth,
      height: zoomedHeight
    };
    let offsetX = 0;
    let offsetY = 0;
    let contentWidth = this.resolution.width;
    let contentHeight = this.resolution.height;
    if (this.viewport.width > vw) {
      const clip = (this.viewport.width - vw) / this.viewport.width * this.resolution.width;
      offsetX = clip / 2;
      contentWidth = this.resolution.width - clip;
    }
    if (this.viewport.height > vh) {
      const clip = (this.viewport.height - vh) / this.viewport.height * this.resolution.height;
      offsetY = clip / 2;
      contentHeight = this.resolution.height - clip;
    }
    this._contentAreaOffset = vec(offsetX, offsetY);
    this._contentArea = new BoundingBox({
      left: 0,
      top: 0,
      right: contentWidth,
      bottom: contentHeight
    });
    this._unsafeArea = new BoundingBox({
      left: -offsetX || 0,
      top: -offsetY || 0,
      right: this.resolution.width - offsetX,
      bottom: this.resolution.height - offsetY
    });
  }
  _computeFitContainer() {
    const aspect = this.aspectRatio;
    let adjustedWidth = 0;
    let adjustedHeight = 0;
    let widthUnit = "pixel";
    let heightUnit = "pixel";
    const parent = this.canvas.parentElement;
    if (parent.clientWidth / aspect < parent.clientHeight) {
      this.canvas.style.width = "100%";
      adjustedWidth = 100;
      widthUnit = "percent";
      adjustedHeight = this.canvas.offsetWidth / aspect;
    } else {
      this.canvas.style.height = "100%";
      adjustedHeight = 100;
      heightUnit = "percent";
      adjustedWidth = this.canvas.offsetHeight * aspect;
    }
    this.viewport = {
      width: adjustedWidth,
      widthUnit,
      height: adjustedHeight,
      heightUnit
    };
    this._contentAreaOffset = Vector.Zero;
    this._contentArea = BoundingBox.fromDimension(this.resolution.width, this.resolution.height, Vector.Zero);
    this._unsafeArea = BoundingBox.fromDimension(this.resolution.width, this.resolution.height, Vector.Zero);
    this.events.emit("resize", {
      resolution: this.resolution,
      viewport: this.viewport
    });
  }
  _applyDisplayMode() {
    this._setResolutionAndViewportByDisplayMode(this.parent);
    if (this.parent instanceof Window) {
      this._browser.window.on("resize", this._resizeHandler);
    } else {
      this._resizeObserver = new ResizeObserver(() => {
        this._resizeHandler();
      });
      this._resizeObserver.observe(this.parent);
      this.parent.addEventListener("resize", this._resizeHandler);
    }
  }
  /**
   * Sets the resolution and viewport based on the selected display mode.
   */
  _setResolutionAndViewportByDisplayMode(parent) {
    if (this.displayMode === "FillContainer" /* FillContainer */) {
      this.canvas.style.width = "100%";
      this.canvas.style.height = "100%";
      this.viewport = {
        width: 100,
        widthUnit: "percent",
        height: 100,
        heightUnit: "percent"
      };
      this.resolution = {
        width: this.canvas.offsetWidth,
        height: this.canvas.offsetHeight
      };
    }
    if (this.displayMode === "FillScreen" /* FillScreen */) {
      this._lockBodyScroll();
      this.resolution = {
        width: parent.innerWidth,
        height: parent.innerHeight
      };
      this.viewport = this.resolution;
    }
    this._contentAreaOffset = Vector.Zero;
    this._contentArea = BoundingBox.fromDimension(this.resolution.width, this.resolution.height, Vector.Zero);
    this._unsafeArea = BoundingBox.fromDimension(this.resolution.width, this.resolution.height, Vector.Zero);
    if (this.displayMode === "FitScreen" /* FitScreen */) {
      this._computeFit();
    }
    if (this.displayMode === "FitContainer" /* FitContainer */) {
      this._computeFitContainer();
    }
    if (this.displayMode === "FitScreenAndFill" /* FitScreenAndFill */) {
      this._computeFitScreenAndFill();
    }
    if (this.displayMode === "FitContainerAndFill" /* FitContainerAndFill */) {
      this._computeFitContainerAndFill();
    }
    if (this.displayMode === "FitScreenAndZoom" /* FitScreenAndZoom */) {
      this._computeFitScreenAndZoom();
    }
    if (this.displayMode === "FitContainerAndZoom" /* FitContainerAndZoom */) {
      this._computeFitContainerAndZoom();
    }
  }
}
export {
  DisplayMode,
  Resolution,
  Screen,
  ScreenEvents
};

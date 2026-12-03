import { Matrix } from "../../math/matrix.js";
import { TransformStack } from "./transform-stack.js";
import { vec } from "../../math/vector.js";
import { Color } from "../../color.js";
import { StateStack } from "./state-stack.js";
import { Logger } from "../../util/log.js";
import { DebugText } from "./debug-text.js";
import { Framebuffer, MultisampleFramebuffer } from "./framebuffer.js";
import { VertexBuffer } from "./vertex-buffer.js";
import { TextureLoader } from "./texture-loader.js";
import { DebugLineRenderer } from "./debug-line-renderer/debug-line-renderer.js";
import { DebugPointRenderer } from "./debug-point-renderer/debug-point-renderer.js";
import { DebugCircleRenderer } from "./debug-circle-renderer/debug-circle-renderer.js";
import { RectangleRenderer } from "./rectangle-renderer/rectangle-renderer.js";
import { CircleRenderer } from "./circle-renderer/circle-renderer.js";
import { ArenaPool } from "../../util/arena-pool.js";
import { DrawCall } from "./draw-call.js";
import { Material } from "./material.js";
import { MaterialRenderer } from "./material-renderer/material-renderer.js";
import { Shader } from "./shader.js";
import { ParticleRenderer } from "./particle-renderer/particle-renderer.js";
import { ImageRendererV2 } from "./image-renderer-v2/image-renderer-v2.js";
import { Debug } from "../debug.js";
import { GraphicsDiagnostics } from "../graphics-diagnostics.js";
const pixelSnapEpsilon = 1e-4;
class ExcaliburGraphicsContextWebGLDebug {
  constructor(_webglCtx) {
    this._webglCtx = _webglCtx;
    this._debugText = new DebugText();
  }
  /**
   * Draw a debugging rectangle to the graphics context
   *
   * Debugging draws are independent of scale/zoom
   * @param x
   * @param y
   * @param width
   * @param height
   */
  drawRect(x, y, width, height, rectOptions = { color: Color.Black }) {
    this.drawLine(vec(x, y), vec(x + width, y), { ...rectOptions });
    this.drawLine(vec(x + width, y), vec(x + width, y + height), { ...rectOptions });
    this.drawLine(vec(x + width, y + height), vec(x, y + height), { ...rectOptions });
    this.drawLine(vec(x, y + height), vec(x, y), { ...rectOptions });
  }
  /**
   * Draw a debugging line to the graphics context
   *
   * Debugging draws are independent of scale/zoom
   * @param start
   * @param end
   * @param lineOptions
   */
  drawLine(start, end, lineOptions) {
    this._webglCtx.save();
    this._webglCtx.z = lineOptions?.dashed ? Debug.config.settings.z.dashed : Debug.config.settings.z.solid;
    this._webglCtx.draw(
      "ex.debug-line",
      start,
      end,
      lineOptions?.color ?? Color.Black,
      lineOptions?.lineWidth,
      lineOptions?.dashed
    );
    this._webglCtx.restore();
  }
  /**
   * Draw a debugging point to the graphics context
   *
   * Debugging draws are independent of scale/zoom
   * @param point
   * @param pointOptions
   */
  drawPoint(point, pointOptions = { color: Color.Black, size: 5 }) {
    this._webglCtx.save();
    this._webglCtx.z = Debug.config.settings.z.point;
    this._webglCtx.draw("ex.debug-point", point, pointOptions.color, pointOptions.size);
    this._webglCtx.restore();
  }
  /**
   * Draw a debugging circle to the graphics context
   *
   * Debugging draws are independent of scale/zoom
   */
  drawCircle(pos, radius, color, stroke, thickness) {
    this._webglCtx.save();
    this._webglCtx.z = Debug.config.settings.z.solid;
    this._webglCtx.draw("ex.debug-circle", pos, radius, color, stroke, thickness);
    this._webglCtx.restore();
  }
  /**
   * Draw some debugging text to the graphics context
   *
   * Debugging draws are independent of scale/zoom
   */
  drawText(text, pos, options) {
    this._webglCtx.save();
    this._webglCtx.z = Debug.config.settings.z.text;
    this._debugText.write(this._webglCtx, text, pos, options?.foreground, options?.background, options?.scale);
    this._webglCtx.restore();
  }
  measureText(text, scale = 1) {
    const bounds = this._debugText.measureText(text, scale);
    return { width: bounds.width, height: bounds.height };
  }
}
class ExcaliburGraphicsContextWebGL {
  constructor(options) {
    this._logger = Logger.getInstance();
    this._renderers = /* @__PURE__ */ new Map();
    this._lazyRenderersFactory = /* @__PURE__ */ new Map();
    this._isDrawLifecycle = false;
    this.useDrawSorting = true;
    this._drawCallPool = new ArenaPool(() => new DrawCall(), void 0, 4e3);
    this._drawCallIndex = 0;
    this._drawCalls = new Array(4e3).fill(null);
    // Postprocessing is a tuple with 2 framebuffers, these are flip-flopped during the postprocessing process
    this._postProcessTargets = [];
    this._postprocessors = [];
    this._transform = new TransformStack();
    this._state = new StateStack();
    /**
     * Snaps the drawing x/y coordinate to the nearest whole pixel
     */
    this.snapToPixel = false;
    /**
     * Native context smoothing
     */
    this.smoothing = false;
    /**
     * Whether the pixel art sampler is enabled for smooth sub pixel anti-aliasing
     */
    this.pixelArtSampler = false;
    /**
     * UV padding in pixels to use in internal image rendering to prevent texture bleed
     *
     */
    this.uvPadding = 0.01;
    this.backgroundColor = Color.ExcaliburBlue;
    this._materials = [];
    this._resolutionWidth = 0;
    this._resolutionHeight = 0;
    this._screenQuadBuffer = null;
    this.multiSampleAntialiasing = true;
    this.transparency = true;
    this._isContextLost = false;
    this._disposed = false;
    this._imageToWidth = /* @__PURE__ */ new Map();
    this._imageToHeight = /* @__PURE__ */ new Map();
    if (options.onGraphicsPreConfig) {
      options.onGraphicsPreConfig(this, options);
    }
    const {
      canvasElement,
      context,
      enableTransparency,
      antialiasing,
      uvPadding,
      multiSampleAntialiasing,
      pixelArtSampler,
      powerPreference,
      snapToPixel,
      backgroundColor,
      useDrawSorting,
      garbageCollector,
      handleContextLost,
      handleContextRestored,
      onGraphicsPostConfig,
      onGraphicsPreInitialize,
      onGraphicsPostInitialize
    } = options;
    this.__gl = context ?? canvasElement.getContext("webgl2", {
      antialias: antialiasing ?? this.smoothing,
      premultipliedAlpha: false,
      alpha: enableTransparency ?? this.transparency,
      depth: false,
      powerPreference: powerPreference ?? "high-performance"
    });
    if (!this.__gl) {
      throw Error("Failed to retrieve webgl context from browser");
    }
    if (handleContextLost) {
      this._handleContextLost = handleContextLost;
      this.__gl.canvas.addEventListener("webglcontextlost", handleContextLost, false);
    }
    if (handleContextRestored) {
      this._handleContextRestored = handleContextRestored;
      this.__gl.canvas.addEventListener("webglcontextrestored", handleContextRestored, false);
    }
    if (onGraphicsPreInitialize) {
      this._onGraphicsPreInitialize = onGraphicsPreInitialize;
    }
    if (onGraphicsPostInitialize) {
      this._onGraphicsPostInitialize = onGraphicsPostInitialize;
    }
    this.__gl.canvas.addEventListener("webglcontextlost", () => {
      this._isContextLost = true;
    });
    this.__gl.canvas.addEventListener("webglcontextrestored", () => {
      if (this._disposed || !this.__gl) {
        return;
      }
      this._isContextLost = false;
      this._renderers.clear();
      this._init();
    });
    this.textureLoader = new TextureLoader(this.__gl, garbageCollector);
    this.snapToPixel = snapToPixel ?? this.snapToPixel;
    this.smoothing = antialiasing ?? this.smoothing;
    this.transparency = enableTransparency ?? this.transparency;
    this.pixelArtSampler = pixelArtSampler ?? this.pixelArtSampler;
    this.uvPadding = uvPadding ?? this.uvPadding;
    this.multiSampleAntialiasing = typeof multiSampleAntialiasing === "boolean" ? multiSampleAntialiasing : this.multiSampleAntialiasing;
    this.samples = typeof multiSampleAntialiasing === "object" ? multiSampleAntialiasing.samples : void 0;
    this.backgroundColor = backgroundColor ?? this.backgroundColor;
    this.useDrawSorting = useDrawSorting ?? this.useDrawSorting;
    this._drawCallPool.disableWarnings = true;
    this._drawCallPool.preallocate();
    this._init();
    if (onGraphicsPostConfig) {
      onGraphicsPostConfig(this, options);
    }
  }
  get z() {
    return this._state.current.z;
  }
  set z(value) {
    this._state.current.z = value;
  }
  get opacity() {
    return this._state.current.opacity;
  }
  set opacity(value) {
    this._state.current.opacity = value;
  }
  get tint() {
    return this._state.current.tint;
  }
  set tint(color) {
    this._state.current.tint = color;
  }
  get width() {
    return this.__gl.canvas.width;
  }
  get height() {
    return this.__gl.canvas.height;
  }
  get ortho() {
    return this._ortho;
  }
  /**
   * Width of the drawing coordinate space the {@apilink ortho} projection maps onto the screen (the screen resolution),
   * differs from {@apilink width} (physical canvas pixels) whenever the device pixel ratio is not 1
   * @internal
   */
  get resolutionWidth() {
    return this._resolutionWidth || this.width;
  }
  /**
   * Height of the drawing coordinate space the {@apilink ortho} projection maps onto the screen (the screen resolution)
   * @internal
   */
  get resolutionHeight() {
    return this._resolutionHeight || this.height;
  }
  /**
   * The {@apilink Framebuffer} the current frame is being drawn into.
   *
   * Useful as an explicit destination when compositing custom shader passes into the frame,
   * for example `pass.draw(myFramebuffer, ctx.drawTarget)`.
   */
  get drawTarget() {
    return this._drawTarget;
  }
  /**
   * Shared static clip-space quad (interleaved [x, y, u, v] * 6 vertices) used by every
   * {@apilink ShaderPass} on this context, meant for internal use only.
   * @internal
   */
  get __screenQuadBuffer() {
    if (!this._screenQuadBuffer) {
      this._screenQuadBuffer = new VertexBuffer({
        gl: this.__gl,
        type: "static",
        // prettier-ignore
        data: new Float32Array([
          -1,
          -1,
          0,
          0,
          -1,
          1,
          0,
          1,
          1,
          -1,
          1,
          0,
          1,
          -1,
          1,
          0,
          -1,
          1,
          0,
          1,
          1,
          1,
          1,
          1
        ])
      });
      this._screenQuadBuffer.upload();
    }
    return this._screenQuadBuffer;
  }
  /**
   * Checks the underlying webgl implementation if the requested internal resolution is supported
   * @param dim
   */
  checkIfResolutionSupported(dim) {
    let supported = true;
    if (dim.width > 4096 || dim.height > 4096) {
      supported = false;
    }
    return supported;
  }
  dispose() {
    if (!this._disposed) {
      this._disposed = true;
      if (this._handleContextLost) {
        this.__gl.canvas.removeEventListener("webglcontextlost", this._handleContextLost, false);
      }
      if (this._handleContextRestored) {
        this.__gl.canvas.removeEventListener("webglcontextrestored", this._handleContextRestored, false);
      }
      this.textureLoader.dispose();
      for (const renderer of this._renderers.values()) {
        renderer.dispose();
      }
      this._renderers.clear();
      this._drawCallPool.dispose();
      this._drawCalls.length = 0;
      this._materials.length = 0;
      this.__gl = null;
    }
  }
  _init() {
    const gl = this.__gl;
    if (this._onGraphicsPreInitialize) {
      this._onGraphicsPreInitialize(this);
    }
    this._ortho = Matrix.ortho(0, gl.canvas.width, gl.canvas.height, 0, 400, -400);
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clearColor(...this.backgroundColor.toFloatArray());
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.blendEquationSeparate(gl.FUNC_ADD, gl.FUNC_ADD);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    this.register(new MaterialRenderer());
    this.register(new RectangleRenderer());
    this.register(new CircleRenderer());
    this.lazyRegister("ex.debug-circle", () => new DebugCircleRenderer());
    this.lazyRegister("ex.debug-point", () => new DebugPointRenderer());
    this.lazyRegister("ex.debug-line", () => new DebugLineRenderer());
    this.lazyRegister("ex.particle", () => new ParticleRenderer());
    this.register(
      new ImageRendererV2({
        uvPadding: this.uvPadding,
        pixelArtSampler: this.pixelArtSampler
      })
    );
    this.materialScreenTexture = gl.createTexture();
    if (!this.materialScreenTexture) {
      throw new Error("Could not create screen texture!");
    }
    gl.bindTexture(gl.TEXTURE_2D, this.materialScreenTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.width, this.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this._renderTarget = new Framebuffer({
      graphicsContext: this,
      transparency: this.transparency,
      width: gl.canvas.width,
      height: gl.canvas.height
    });
    this._postProcessTargets = [
      new Framebuffer({
        graphicsContext: this,
        transparency: this.transparency,
        width: gl.canvas.width,
        height: gl.canvas.height
      }),
      new Framebuffer({
        graphicsContext: this,
        transparency: this.transparency,
        width: gl.canvas.width,
        height: gl.canvas.height
      })
    ];
    if (this.multiSampleAntialiasing) {
      this._msaaTarget = new MultisampleFramebuffer({
        graphicsContext: this,
        transparency: this.transparency,
        width: gl.canvas.width,
        height: gl.canvas.height,
        samples: this.samples
      });
    }
    this._drawTarget = this._msaaTarget ?? this._renderTarget;
    this._screenQuadBuffer = null;
    this.debug = new ExcaliburGraphicsContextWebGLDebug(this);
    if (this._onGraphicsPostInitialize) {
      this._onGraphicsPostInitialize(this);
    }
  }
  asWebGL(_feature) {
    return this;
  }
  register(renderer) {
    this._renderers.set(renderer.type, renderer);
    renderer.initialize(this.__gl, this);
  }
  lazyRegister(type, renderer) {
    this._lazyRenderersFactory.set(type, renderer);
  }
  get(rendererName) {
    let maybeRenderer = this._renderers.get(rendererName);
    if (!maybeRenderer) {
      const lazyFactory = this._lazyRenderersFactory.get(rendererName);
      if (lazyFactory) {
        this._logger.debug("lazy init renderer:", rendererName);
        maybeRenderer = lazyFactory();
        this.register(maybeRenderer);
      }
    }
    return maybeRenderer ?? null;
  }
  _isCurrentRenderer(renderer) {
    if (!this._currentRenderer || this._currentRenderer === renderer) {
      return true;
    }
    return false;
  }
  beginDrawLifecycle() {
    this._isDrawLifecycle = true;
  }
  endDrawLifecycle() {
    this._isDrawLifecycle = false;
  }
  draw(rendererName, ...args) {
    if (true) {
      if (args.length > 9) {
        throw new Error("Only 10 or less renderer arguments are supported!;");
      }
    }
    if (!this._isDrawLifecycle) {
      this._logger.warnOnce(
        `Attempting to draw outside the the drawing lifecycle (preDraw/postDraw) is not supported and is a source of bugs/errors.
If you want to do custom drawing, use Actor.graphics, or any onPreDraw or onPostDraw handler.`
      );
    }
    if (this._isContextLost) {
      this._logger.errorOnce(`Unable to draw ${rendererName}, the webgl context is lost`);
      return;
    }
    const renderer = this.get(rendererName);
    if (renderer) {
      if (this.useDrawSorting) {
        const drawCall = this._drawCallPool.get();
        drawCall.z = this._state.current.z;
        drawCall.priority = renderer.priority;
        drawCall.renderer = rendererName;
        this.getTransform().clone(drawCall.transform);
        drawCall.state.z = this._state.current.z;
        drawCall.state.opacity = this._state.current.opacity;
        drawCall.state.tint = this._state.current.tint;
        drawCall.state.material = this._state.current.material;
        drawCall.args[0] = args[0];
        drawCall.args[1] = args[1];
        drawCall.args[2] = args[2];
        drawCall.args[3] = args[3];
        drawCall.args[4] = args[4];
        drawCall.args[5] = args[5];
        drawCall.args[6] = args[6];
        drawCall.args[7] = args[7];
        drawCall.args[8] = args[8];
        drawCall.args[9] = args[9];
        this._drawCalls[this._drawCallIndex++] = drawCall;
      } else {
        if (!this._currentRenderer) {
          this._currentRenderer = renderer;
        }
        if (!this._isCurrentRenderer(renderer)) {
          this._currentRenderer.flush();
        }
        renderer.draw(args[0], args[1], args[2], args[3], args[4], args[5], args[6], args[7], args[8], args[9]);
        this._currentRenderer = renderer;
      }
    } else {
      throw Error(`No renderer with name ${rendererName} has been registered`);
    }
  }
  resetTransform() {
    this._transform.reset();
  }
  updateViewport(resolution) {
    const gl = this.__gl;
    this._ortho = this._ortho = Matrix.ortho(0, resolution.width, resolution.height, 0, 400, -400);
    this._resolutionWidth = resolution.width;
    this._resolutionHeight = resolution.height;
    this._renderTarget.resize(gl.canvas.width, gl.canvas.height);
    this._msaaTarget?.resize(gl.canvas.width, gl.canvas.height);
    this._postProcessTargets[0].resize(gl.canvas.width, gl.canvas.height);
    this._postProcessTargets[1].resize(gl.canvas.width, gl.canvas.height);
  }
  _getImageWidth(image) {
    let maybeWidth = this._imageToWidth.get(image);
    if (maybeWidth === void 0) {
      maybeWidth = image.width;
      this._imageToWidth.set(image, maybeWidth);
    }
    return maybeWidth;
  }
  _getImageHeight(image) {
    let maybeHeight = this._imageToHeight.get(image);
    if (maybeHeight === void 0) {
      maybeHeight = image.height;
      this._imageToHeight.set(image, maybeHeight);
    }
    return maybeHeight;
  }
  drawImage(image, sx, sy, swidth, sheight, dx, dy, dwidth, dheight) {
    if (swidth === 0 || sheight === 0) {
      return;
    } else if (dwidth === 0 || dheight === 0) {
      return;
    } else if (this._getImageWidth(image) === 0 || this._getImageHeight(image) === 0) {
      return;
    }
    if (!image) {
      Logger.getInstance().warn("Cannot draw a null or undefined image");
      if (console.trace) {
        console.trace();
      }
      return;
    }
    if (this._state.current.material) {
      this.draw("ex.material", image, sx, sy, swidth, sheight, dx, dy, dwidth, dheight);
    } else {
      this.draw("ex.image-v2", image, sx, sy, swidth, sheight, dx, dy, dwidth, dheight);
    }
  }
  drawLine(start, end, color, thickness = 1) {
    this.draw("ex.rectangle", start, end, color, thickness);
  }
  drawRectangle(pos, width, height, color, stroke, strokeThickness) {
    this.draw("ex.rectangle", pos, width, height, color, stroke, strokeThickness);
  }
  drawCircle(pos, radius, color, stroke, thickness) {
    this.draw("ex.circle", pos, radius, color, stroke, thickness);
  }
  save() {
    this._transform.save();
    this._state.save();
  }
  restore() {
    this._transform.restore();
    this._state.restore();
  }
  translate(x, y) {
    this._transform.translate(this.snapToPixel ? ~~(x + pixelSnapEpsilon) : x, this.snapToPixel ? ~~(y + pixelSnapEpsilon) : y);
  }
  rotate(angle) {
    this._transform.rotate(angle);
  }
  scale(x, y) {
    this._transform.scale(x, y);
  }
  transform(matrix) {
    this._transform.current = matrix;
  }
  getTransform() {
    return this._transform.current;
  }
  multiply(m) {
    this._transform.current.multiply(m, this._transform.current);
  }
  addPostProcessor(postprocessor) {
    if (true) {
      if (!postprocessor.process) {
        throw new Error("PostProcessor must implement process()");
      }
    }
    this._postprocessors.push(postprocessor);
    postprocessor.initialize?.(this);
  }
  removePostProcessor(postprocessor) {
    const index = this._postprocessors.indexOf(postprocessor);
    if (index !== -1) {
      this._postprocessors.splice(index, 1);
    }
  }
  clearPostProcessors() {
    this._postprocessors.length = 0;
  }
  updatePostProcessors(elapsed) {
    for (const postprocessor of this._postprocessors) {
      if (postprocessor.onUpdate) {
        postprocessor.onUpdate(elapsed);
      }
    }
  }
  set material(material) {
    this._state.current.material = material;
  }
  get material() {
    return this._state.current.material;
  }
  /**
   * Registers a material with this context so it can be enumerated with {@apilink ExcaliburGraphicsContextWebGL.materials},
   * called automatically by the {@apilink Material} constructor.
   *
   * Materials are held weakly and do not prevent garbage collection.
   */
  registerMaterial(material) {
    this._materials.push(new WeakRef(material));
  }
  /**
   * Returns all live materials created against this context, useful for debugging and tooling.
   *
   * Materials are held weakly; materials that have been garbage collected are pruned on access.
   */
  get materials() {
    const live = [];
    const liveRefs = [];
    for (const ref of this._materials) {
      const material = ref.deref();
      if (material) {
        live.push(material);
        liveRefs.push(ref);
      }
    }
    this._materials = liveRefs;
    return live;
  }
  /**
   * Creates and initializes the material which compiles the internal shader
   * @param options
   * @returns Material
   */
  createMaterial(options) {
    const material = new Material({ ...options, graphicsContext: this });
    return material;
  }
  createShader(options) {
    const { name, vertexSource, fragmentSource, uniforms, images, startingTextureSlot } = options;
    const shader = new Shader({
      name,
      graphicsContext: this,
      vertexSource,
      fragmentSource,
      uniforms,
      images,
      startingTextureSlot
    });
    shader.compile();
    return shader;
  }
  clear() {
    const gl = this.__gl;
    const currentTarget = this._msaaTarget ?? this._renderTarget;
    this._drawTarget = currentTarget;
    currentTarget.bind();
    gl.clearColor(...this.backgroundColor.toFloatArray());
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  /**
   * Flushes all batched rendering to the screen
   */
  flush() {
    if (this._isContextLost) {
      this._logger.errorOnce(`Unable to flush the webgl context is lost`);
      return;
    }
    let currentTarget = this._msaaTarget ?? this._renderTarget;
    this._drawTarget = currentTarget;
    currentTarget.bind();
    if (this.useDrawSorting) {
      for (let i = this._drawCallIndex; i < this._drawCalls.length; i++) {
        this._drawCalls[i] = null;
      }
      const originalSort = /* @__PURE__ */ new Map();
      for (const [name] of this._renderers) {
        let firstIndex = 0;
        for (firstIndex = 0; firstIndex < this._drawCallIndex; firstIndex++) {
          if (this._drawCalls[firstIndex].renderer === name) {
            break;
          }
        }
        originalSort.set(name, firstIndex);
      }
      this._drawCalls.sort((a, b) => {
        if (a === null || b === null) {
          return 0;
        }
        const zIndex = a.z - b.z;
        const originalSortOrder = originalSort.get(a.renderer) - originalSort.get(b.renderer);
        const priority = a.priority - b.priority;
        if (zIndex === 0) {
          if (priority === 0) {
            return originalSortOrder;
          }
          return priority;
        }
        return zIndex;
      });
      const oldTransform = this._transform.current;
      const oldState = this._state.current;
      if (this._drawCalls.length && this._drawCallIndex) {
        let currentRendererName = this._drawCalls[0].renderer;
        let currentRenderer = this.get(currentRendererName);
        for (let i = 0; i < this._drawCallIndex; i++) {
          this._transform.current = this._drawCalls[i].transform;
          this._state.current = this._drawCalls[i].state;
          if (this._drawCalls[i].renderer !== currentRendererName) {
            currentRenderer.flush();
            currentRendererName = this._drawCalls[i].renderer;
            currentRenderer = this.get(currentRendererName);
            GraphicsDiagnostics.RendererSwaps++;
          }
          if (currentRenderer instanceof MaterialRenderer && this.material?.isUsingScreenTexture) {
            currentTarget.copyToTexture(this.materialScreenTexture);
            currentTarget.bind();
          }
          currentRenderer.draw(...this._drawCalls[i].args);
        }
        if (currentRenderer.hasPendingDraws) {
          currentRenderer.flush();
        }
      }
      this._transform.current = oldTransform;
      this._state.current = oldState;
      this._drawCallPool.done();
      this._drawCallIndex = 0;
      this._imageToHeight.clear();
      this._imageToWidth.clear();
    } else {
      for (const renderer of this._renderers.values()) {
        if (renderer.hasPendingDraws) {
          renderer.flush();
        }
      }
    }
    currentTarget.unbind();
    if (this._msaaTarget) {
      this._msaaTarget.copyToFramebuffer(this._renderTarget);
      currentTarget = this._renderTarget;
    }
    for (let i = 0; i < this._postprocessors.length; i++) {
      const postprocessor = this._postprocessors[i];
      const output = this._postProcessTargets[i % 2];
      postprocessor.process(currentTarget, output);
      currentTarget = output;
    }
    currentTarget.blitToScreen();
  }
}
export {
  ExcaliburGraphicsContextWebGL,
  pixelSnapEpsilon
};

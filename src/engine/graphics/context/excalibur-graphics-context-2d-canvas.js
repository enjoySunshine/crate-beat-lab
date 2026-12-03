import { Logger } from "../../util/log.js";
import { Color } from "../../color.js";
import { StateStack } from "./state-stack.js";
import { GraphicsDiagnostics } from "../graphics-diagnostics.js";
import { DebugText } from "./debug-text.js";
import { AffineMatrix } from "../../math/affine-matrix.js";
const pixelSnapEpsilon = 1e-4;
class ExcaliburGraphicsContext2DCanvasDebug {
  constructor(_ex) {
    this._ex = _ex;
    this._debugText = new DebugText();
  }
  /**
   * Draw a debug rectangle to the context
   * @param x
   * @param y
   * @param width
   * @param height
   */
  drawRect(x, y, width, height) {
    this._ex.__ctx.save();
    this._ex.__ctx.strokeStyle = "red";
    this._ex.__ctx.strokeRect(
      this._ex.snapToPixel ? ~~(x + pixelSnapEpsilon) : x,
      this._ex.snapToPixel ? ~~(y + pixelSnapEpsilon) : y,
      this._ex.snapToPixel ? ~~(width + pixelSnapEpsilon) : width,
      this._ex.snapToPixel ? ~~(height + pixelSnapEpsilon) : height
    );
    this._ex.__ctx.restore();
  }
  drawLine(start, end, lineOptions = { color: Color.Black }) {
    this._ex.__ctx.save();
    this._ex.__ctx.beginPath();
    this._ex.__ctx.strokeStyle = lineOptions.color?.toString() ?? "";
    this._ex.__ctx.moveTo(
      this._ex.snapToPixel ? ~~(start.x + pixelSnapEpsilon) : start.x,
      this._ex.snapToPixel ? ~~(start.y + pixelSnapEpsilon) : start.y
    );
    this._ex.__ctx.lineTo(
      this._ex.snapToPixel ? ~~(end.x + pixelSnapEpsilon) : end.x,
      this._ex.snapToPixel ? ~~(end.y + pixelSnapEpsilon) : end.y
    );
    this._ex.__ctx.lineWidth = 2;
    this._ex.__ctx.stroke();
    this._ex.__ctx.closePath();
    this._ex.__ctx.restore();
  }
  drawPoint(point, pointOptions = { color: Color.Black, size: 5 }) {
    this._ex.__ctx.save();
    this._ex.__ctx.beginPath();
    this._ex.__ctx.fillStyle = pointOptions.color.toString();
    this._ex.__ctx.arc(
      this._ex.snapToPixel ? ~~(point.x + pixelSnapEpsilon) : point.x,
      this._ex.snapToPixel ? ~~(point.y + pixelSnapEpsilon) : point.y,
      pointOptions.size,
      0,
      Math.PI * 2
    );
    this._ex.__ctx.fill();
    this._ex.__ctx.closePath();
    this._ex.__ctx.restore();
  }
  drawCircle(pos, radius, color, stroke, thickness) {
    this._ex.__ctx.save();
    this._ex.__ctx.beginPath();
    if (stroke) {
      this._ex.__ctx.strokeStyle = stroke.toString();
    }
    if (thickness) {
      this._ex.__ctx.lineWidth = thickness;
    }
    this._ex.__ctx.fillStyle = color.toString();
    this._ex.__ctx.arc(
      this._ex.snapToPixel ? ~~(pos.x + pixelSnapEpsilon) : pos.x,
      this._ex.snapToPixel ? ~~(pos.y + pixelSnapEpsilon) : pos.y,
      radius,
      0,
      Math.PI * 2
    );
    this._ex.__ctx.fill();
    if (stroke) {
      this._ex.__ctx.stroke();
    }
    this._ex.__ctx.closePath();
    this._ex.__ctx.restore();
  }
  drawText(text, pos, options) {
    this._debugText.write(this._ex, text, pos, options?.foreground, options?.background, options?.scale);
  }
  measureText(text, scale = 1) {
    const bounds = this._debugText.measureText(text, scale);
    return { width: bounds.width, height: bounds.height };
  }
}
class ExcaliburGraphicsContext2DCanvas {
  constructor(options) {
    this._ctx = null;
    /**
     * Unused in Canvas implementation
     */
    this.useDrawSorting = false;
    /**
     * Unused in Canvas implementation
     */
    this.z = 0;
    this.backgroundColor = Color.ExcaliburBlue;
    this._state = new StateStack();
    this.snapToPixel = false;
    this.debug = new ExcaliburGraphicsContext2DCanvasDebug(this);
    const { canvasElement, context, enableTransparency, snapToPixel, antialiasing: smoothing, backgroundColor } = options;
    this._ctx = context ?? canvasElement.getContext("2d", {
      alpha: enableTransparency ?? true
    });
    if (!this._ctx) {
      throw new Error("Cannot build new ExcaliburGraphicsContext2D for some reason!");
    }
    this.backgroundColor = backgroundColor ?? this.backgroundColor;
    this.snapToPixel = snapToPixel ?? this.snapToPixel;
    this.smoothing = smoothing ?? this.smoothing;
  }
  /**
   * Meant for internal use only. Access the internal context at your own risk and no guarantees this will exist in the future.
   * @internal
   */
  get __ctx() {
    return this._ctx;
  }
  get width() {
    return this.__ctx.canvas.width;
  }
  get height() {
    return this.__ctx.canvas.height;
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
  get smoothing() {
    return this.__ctx.imageSmoothingEnabled;
  }
  set smoothing(value) {
    this.__ctx.imageSmoothingEnabled = value;
  }
  resetTransform() {
    this.__ctx.resetTransform();
  }
  updateViewport(_resolution) {
  }
  drawImage(image, sx, sy, swidth, sheight, dx, dy, dwidth, dheight) {
    if (swidth === 0 || sheight === 0) {
      return;
    } else if (dwidth === 0 || dheight === 0) {
      return;
    } else if (image.width === 0 || image.height === 0) {
      return;
    }
    this.__ctx.globalAlpha = this.opacity;
    const args = [image, sx, sy, swidth, sheight, dx, dy, dwidth, dheight].filter((a) => a !== void 0).map((a) => typeof a === "number" && this.snapToPixel ? ~~a : a);
    this.__ctx.drawImage.apply(this.__ctx, args);
    GraphicsDiagnostics.DrawCallCount++;
    GraphicsDiagnostics.DrawnImagesCount = 1;
  }
  drawLine(start, end, color, thickness = 1) {
    this.__ctx.save();
    this.__ctx.beginPath();
    this.__ctx.strokeStyle = color.toString();
    this.__ctx.moveTo(
      this.snapToPixel ? ~~(start.x + pixelSnapEpsilon) : start.x,
      this.snapToPixel ? ~~(start.y + pixelSnapEpsilon) : start.y
    );
    this.__ctx.lineTo(this.snapToPixel ? ~~(end.x + pixelSnapEpsilon) : end.x, this.snapToPixel ? ~~(end.y + pixelSnapEpsilon) : end.y);
    this.__ctx.lineWidth = thickness;
    this.__ctx.stroke();
    this.__ctx.closePath();
    this.__ctx.restore();
  }
  drawRectangle(pos, width, height, color) {
    this.__ctx.save();
    this.__ctx.fillStyle = color.toString();
    this.__ctx.fillRect(
      this.snapToPixel ? ~~(pos.x + pixelSnapEpsilon) : pos.x,
      this.snapToPixel ? ~~(pos.y + pixelSnapEpsilon) : pos.y,
      this.snapToPixel ? ~~(width + pixelSnapEpsilon) : width,
      this.snapToPixel ? ~~(height + pixelSnapEpsilon) : height
    );
    this.__ctx.restore();
  }
  drawCircle(pos, radius, color, stroke, thickness) {
    this.__ctx.save();
    this.__ctx.beginPath();
    if (stroke) {
      this.__ctx.strokeStyle = stroke.toString();
    }
    if (thickness) {
      this.__ctx.lineWidth = thickness;
    }
    this.__ctx.fillStyle = color.toString();
    this.__ctx.arc(
      this.snapToPixel ? ~~(pos.x + pixelSnapEpsilon) : pos.x,
      this.snapToPixel ? ~~(pos.y + pixelSnapEpsilon) : pos.y,
      radius,
      0,
      Math.PI * 2
    );
    this.__ctx.fill();
    if (stroke) {
      this.__ctx.stroke();
    }
    this.__ctx.closePath();
    this.__ctx.restore();
  }
  /**
   * Save the current state of the canvas to the stack (transforms and opacity)
   */
  save() {
    this.__ctx.save();
    this._state.save();
  }
  /**
   * Restore the state of the canvas from the stack
   */
  restore() {
    this.__ctx.restore();
    this._state.restore();
  }
  /**
   * Translate the origin of the context by an x and y
   * @param x
   * @param y
   */
  translate(x, y) {
    this.__ctx.translate(this.snapToPixel ? ~~(x + pixelSnapEpsilon) : x, this.snapToPixel ? ~~(y + pixelSnapEpsilon) : y);
  }
  /**
   * Rotate the context about the current origin
   */
  rotate(angle) {
    this.__ctx.rotate(angle);
  }
  /**
   * Scale the context by an x and y factor
   * @param x
   * @param y
   */
  scale(x, y) {
    this.__ctx.scale(x, y);
  }
  getTransform() {
    const domMatrix = this.__ctx.getTransform();
    const affine = new AffineMatrix();
    affine.data[0] = domMatrix.a;
    affine.data[1] = domMatrix.b;
    affine.data[2] = domMatrix.c;
    affine.data[3] = domMatrix.d;
    affine.data[4] = domMatrix.e;
    affine.data[5] = domMatrix.f;
    return affine;
  }
  multiply(_m) {
    this.__ctx.setTransform(this.__ctx.getTransform().multiply(_m.toDOMMatrix()));
  }
  addPostProcessor(_postprocessor) {
  }
  removePostProcessor(_postprocessor) {
  }
  clearPostProcessors() {
  }
  updatePostProcessors(elapsed) {
  }
  asWebGL(feature) {
    Logger.getInstance().warnOnce(
      `${feature} requires the WebGL graphics context, but Excalibur is using the Canvas 2D fallback, it will have no effect.`
    );
    return null;
  }
  register(_renderer) {
    this.asWebGL("ExcaliburGraphicsContext.register()");
  }
  lazyRegister(_type, _renderer) {
    this.asWebGL("ExcaliburGraphicsContext.lazyRegister()");
  }
  get(_rendererName) {
    return null;
  }
  draw(_rendererName, ..._args) {
    this.asWebGL("ExcaliburGraphicsContext.draw()");
  }
  beginDrawLifecycle() {
  }
  endDrawLifecycle() {
  }
  set material(material) {
    this._state.current.material = material;
  }
  get material() {
    return this._state.current.material;
  }
  createMaterial(options) {
    this.asWebGL("ExcaliburGraphicsContext.createMaterial()");
    return null;
  }
  clear() {
    this.__ctx.clearRect(0, 0, this.width, this.height);
    this.__ctx.fillStyle = this.backgroundColor.toString();
    this.__ctx.fillRect(0, 0, this.width, this.height);
    GraphicsDiagnostics.clear();
  }
  /**
   * Flushes the batched draw calls to the screen
   */
  flush() {
  }
  dispose() {
    this._ctx = null;
  }
}
export {
  ExcaliburGraphicsContext2DCanvas
};

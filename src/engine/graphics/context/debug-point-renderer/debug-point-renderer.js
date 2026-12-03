import pointVertexSource from "../../../_asset_stub.js";
import pointFragmentSource from "../../../_asset_stub.js";
import { pixelSnapEpsilon } from "../excalibur-graphics-context-webgl.js";
import { Shader } from "../shader.js";
import { VertexBuffer } from "../vertex-buffer.js";
import { VertexLayout } from "../vertex-layout.js";
import { GraphicsDiagnostics } from "../../graphics-diagnostics.js";
class DebugPointRenderer {
  constructor() {
    this.type = "ex.debug-point";
    this.priority = 0;
    this._maxPoints = 10922;
    this._pointCount = 0;
    this._vertexIndex = 0;
  }
  initialize(gl, context) {
    this._gl = gl;
    this._context = context;
    this._shader = new Shader({
      graphicsContext: context,
      vertexSource: pointVertexSource,
      fragmentSource: pointFragmentSource
    });
    this._shader.compile();
    this._shader.use();
    this._shader.setUniformMatrix("u_matrix", this._context.ortho);
    this._buffer = new VertexBuffer({
      gl,
      size: 7 * this._maxPoints,
      type: "dynamic"
    });
    this._layout = new VertexLayout({
      gl,
      shader: this._shader,
      vertexBuffer: this._buffer,
      attributes: [
        ["a_position", 2],
        ["a_color", 4],
        ["a_size", 1]
      ]
    });
  }
  dispose() {
    this._buffer.dispose();
    this._shader.dispose();
    this._context = null;
    this._gl = null;
  }
  draw(point, color, size) {
    if (this._isFull()) {
      this.flush();
    }
    this._pointCount++;
    const transform = this._context.getTransform();
    const opacity = this._context.opacity;
    const snapToPixel = this._context.snapToPixel;
    const finalPoint = transform.multiply(point);
    if (snapToPixel) {
      finalPoint.x = ~~(finalPoint.x + pixelSnapEpsilon);
      finalPoint.y = ~~(finalPoint.y + pixelSnapEpsilon);
    }
    const vertexBuffer = this._buffer.bufferData;
    vertexBuffer[this._vertexIndex++] = finalPoint.x;
    vertexBuffer[this._vertexIndex++] = finalPoint.y;
    vertexBuffer[this._vertexIndex++] = color.r / 255;
    vertexBuffer[this._vertexIndex++] = color.g / 255;
    vertexBuffer[this._vertexIndex++] = color.b / 255;
    vertexBuffer[this._vertexIndex++] = color.a * opacity;
    vertexBuffer[this._vertexIndex++] = size;
  }
  _isFull() {
    if (this._pointCount >= this._maxPoints) {
      return true;
    }
    return false;
  }
  get hasPendingDraws() {
    return this._pointCount !== 0;
  }
  flush() {
    if (this._pointCount === 0) {
      return;
    }
    const gl = this._gl;
    this._shader.use();
    this._layout.use(true);
    this._shader.setUniformMatrix("u_matrix", this._context.ortho);
    gl.drawArrays(gl.POINTS, 0, this._pointCount);
    GraphicsDiagnostics.DrawnImagesCount += this._pointCount;
    GraphicsDiagnostics.DrawCallCount++;
    this._pointCount = 0;
    this._vertexIndex = 0;
  }
}
export {
  DebugPointRenderer
};

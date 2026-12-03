import { Color } from "../../../color.js";
import { vec } from "../../../math/vector.js";
import { GraphicsDiagnostics } from "../../graphics-diagnostics.js";
import { pixelSnapEpsilon } from "../excalibur-graphics-context-webgl.js";
import { QuadIndexBuffer } from "../quad-index-buffer.js";
import { Shader } from "../shader.js";
import { VertexBuffer } from "../vertex-buffer.js";
import { VertexLayout } from "../vertex-layout.js";
import frag from "../../../_asset_stub.js";
import vert from "../../../_asset_stub.js";
class CircleRenderer {
  constructor() {
    this.type = "ex.circle";
    this.priority = 0;
    this._maxCircles = 10922;
    this._circleCount = 0;
    this._vertexIndex = 0;
    this._scratchTopLeft = vec(0, 0);
    this._scratchTopRight = vec(0, 0);
    this._scratchBottomRight = vec(0, 0);
    this._scratchBottomLeft = vec(0, 0);
    this._scratchRadius = vec(0, 0);
  }
  initialize(gl, context) {
    this._gl = gl;
    this._context = context;
    this._shader = new Shader({
      graphicsContext: context,
      fragmentSource: frag,
      vertexSource: vert
    });
    this._shader.compile();
    this._shader.use();
    this._shader.setUniformMatrix("u_matrix", context.ortho);
    this._buffer = new VertexBuffer({
      gl,
      size: 14 * 4 * this._maxCircles,
      type: "dynamic"
    });
    this._layout = new VertexLayout({
      gl,
      shader: this._shader,
      vertexBuffer: this._buffer,
      attributes: [
        ["a_position", 2],
        ["a_uv", 2],
        ["a_opacity", 1],
        ["a_color", 4],
        ["a_strokeColor", 4],
        ["a_strokeThickness", 1]
      ]
    });
    this._quads = new QuadIndexBuffer(gl, this._maxCircles, true);
  }
  dispose() {
    this._buffer.dispose();
    this._quads.dispose();
    this._shader.dispose();
    this._context = null;
    this._gl = null;
  }
  _isFull() {
    if (this._circleCount >= this._maxCircles) {
      return true;
    }
    return false;
  }
  draw(pos, radius, color, stroke = Color.Transparent, strokeThickness = 0) {
    if (this._isFull()) {
      this.flush();
    }
    this._circleCount++;
    const transform = this._context.getTransform();
    const opacity = this._context.opacity;
    const snapToPixel = this._context.snapToPixel;
    this._scratchRadius.x = -radius;
    this._scratchRadius.y = -radius;
    const topLeft = transform.multiply(pos.add(this._scratchRadius, this._scratchTopLeft), this._scratchTopLeft);
    this._scratchRadius.x = radius;
    this._scratchRadius.y = -radius;
    const topRight = transform.multiply(pos.add(this._scratchRadius, this._scratchTopRight), this._scratchTopRight);
    this._scratchRadius.x = radius;
    this._scratchRadius.y = radius;
    const bottomRight = transform.multiply(pos.add(this._scratchRadius, this._scratchBottomRight), this._scratchBottomRight);
    this._scratchRadius.x = -radius;
    this._scratchRadius.y = radius;
    const bottomLeft = transform.multiply(pos.add(this._scratchRadius, this._scratchBottomLeft), this._scratchBottomLeft);
    if (snapToPixel) {
      topLeft.x = ~~(topLeft.x + pixelSnapEpsilon);
      topLeft.y = ~~(topLeft.y + pixelSnapEpsilon);
      topRight.x = ~~(topRight.x + pixelSnapEpsilon);
      topRight.y = ~~(topRight.y + pixelSnapEpsilon);
      bottomLeft.x = ~~(bottomLeft.x + pixelSnapEpsilon);
      bottomLeft.y = ~~(bottomLeft.y + pixelSnapEpsilon);
      bottomRight.x = ~~(bottomRight.x + pixelSnapEpsilon);
      bottomRight.y = ~~(bottomRight.y + pixelSnapEpsilon);
    }
    const uvx0 = 0;
    const uvy0 = 0;
    const uvx1 = 1;
    const uvy1 = 1;
    const vertexBuffer = this._layout.vertexBuffer.bufferData;
    vertexBuffer[this._vertexIndex++] = topLeft.x;
    vertexBuffer[this._vertexIndex++] = topLeft.y;
    vertexBuffer[this._vertexIndex++] = uvx0;
    vertexBuffer[this._vertexIndex++] = uvy0;
    vertexBuffer[this._vertexIndex++] = opacity;
    vertexBuffer[this._vertexIndex++] = color.r / 255;
    vertexBuffer[this._vertexIndex++] = color.g / 255;
    vertexBuffer[this._vertexIndex++] = color.b / 255;
    vertexBuffer[this._vertexIndex++] = color.a;
    vertexBuffer[this._vertexIndex++] = stroke.r / 255;
    vertexBuffer[this._vertexIndex++] = stroke.g / 255;
    vertexBuffer[this._vertexIndex++] = stroke.b / 255;
    vertexBuffer[this._vertexIndex++] = stroke.a;
    vertexBuffer[this._vertexIndex++] = strokeThickness / radius;
    vertexBuffer[this._vertexIndex++] = bottomLeft.x;
    vertexBuffer[this._vertexIndex++] = bottomLeft.y;
    vertexBuffer[this._vertexIndex++] = uvx0;
    vertexBuffer[this._vertexIndex++] = uvy1;
    vertexBuffer[this._vertexIndex++] = opacity;
    vertexBuffer[this._vertexIndex++] = color.r / 255;
    vertexBuffer[this._vertexIndex++] = color.g / 255;
    vertexBuffer[this._vertexIndex++] = color.b / 255;
    vertexBuffer[this._vertexIndex++] = color.a;
    vertexBuffer[this._vertexIndex++] = stroke.r / 255;
    vertexBuffer[this._vertexIndex++] = stroke.g / 255;
    vertexBuffer[this._vertexIndex++] = stroke.b / 255;
    vertexBuffer[this._vertexIndex++] = stroke.a;
    vertexBuffer[this._vertexIndex++] = strokeThickness / radius;
    vertexBuffer[this._vertexIndex++] = topRight.x;
    vertexBuffer[this._vertexIndex++] = topRight.y;
    vertexBuffer[this._vertexIndex++] = uvx1;
    vertexBuffer[this._vertexIndex++] = uvy0;
    vertexBuffer[this._vertexIndex++] = opacity;
    vertexBuffer[this._vertexIndex++] = color.r / 255;
    vertexBuffer[this._vertexIndex++] = color.g / 255;
    vertexBuffer[this._vertexIndex++] = color.b / 255;
    vertexBuffer[this._vertexIndex++] = color.a;
    vertexBuffer[this._vertexIndex++] = stroke.r / 255;
    vertexBuffer[this._vertexIndex++] = stroke.g / 255;
    vertexBuffer[this._vertexIndex++] = stroke.b / 255;
    vertexBuffer[this._vertexIndex++] = stroke.a;
    vertexBuffer[this._vertexIndex++] = strokeThickness / radius;
    vertexBuffer[this._vertexIndex++] = bottomRight.x;
    vertexBuffer[this._vertexIndex++] = bottomRight.y;
    vertexBuffer[this._vertexIndex++] = uvx1;
    vertexBuffer[this._vertexIndex++] = uvy1;
    vertexBuffer[this._vertexIndex++] = opacity;
    vertexBuffer[this._vertexIndex++] = color.r / 255;
    vertexBuffer[this._vertexIndex++] = color.g / 255;
    vertexBuffer[this._vertexIndex++] = color.b / 255;
    vertexBuffer[this._vertexIndex++] = color.a;
    vertexBuffer[this._vertexIndex++] = stroke.r / 255;
    vertexBuffer[this._vertexIndex++] = stroke.g / 255;
    vertexBuffer[this._vertexIndex++] = stroke.b / 255;
    vertexBuffer[this._vertexIndex++] = stroke.a;
    vertexBuffer[this._vertexIndex++] = strokeThickness / radius;
  }
  get hasPendingDraws() {
    return this._circleCount !== 0;
  }
  flush() {
    if (this._circleCount === 0) {
      return;
    }
    const gl = this._gl;
    this._shader.use();
    this._layout.use(true);
    this._shader.setUniformMatrix("u_matrix", this._context.ortho);
    this._quads.bind();
    gl.drawElements(gl.TRIANGLES, this._circleCount * 6, this._quads.bufferGlType, 0);
    GraphicsDiagnostics.DrawnImagesCount += this._circleCount;
    GraphicsDiagnostics.DrawCallCount++;
    this._circleCount = 0;
    this._vertexIndex = 0;
  }
}
export {
  CircleRenderer
};

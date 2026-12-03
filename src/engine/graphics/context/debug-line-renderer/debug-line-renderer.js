import { vec } from "../../../math/vector.js";
import lineVertexSource from "../../../_asset_stub.js";
import lineFragmentSource from "../../../_asset_stub.js";
import { Shader, VertexBuffer, VertexLayout } from "../../index.js";
import { GraphicsDiagnostics } from "../../graphics-diagnostics.js";
class DebugLineRenderer {
  constructor() {
    this.type = "ex.debug-line";
    this.priority = 0;
    this._maxLines = 10922;
    this._vertexIndex = 0;
    this._lineCount = 0;
    this._startScratch = vec(0, 0);
    this._endScratch = vec(0, 0);
    this._lengthSoFar = 0;
    this._currentlyDashed = false;
  }
  initialize(gl, context) {
    this._gl = gl;
    this._context = context;
    this._shader = new Shader({
      graphicsContext: context,
      vertexSource: lineVertexSource,
      fragmentSource: lineFragmentSource
    });
    this._shader.compile();
    this._shader.use();
    this._shader.setUniformMatrix("u_matrix", this._context.ortho);
    this._vertexBuffer = new VertexBuffer({
      gl,
      size: 7 * 6 * this._maxLines,
      // 7 floats per vert, 6 verts per line
      type: "dynamic"
    });
    this._layout = new VertexLayout({
      gl,
      vertexBuffer: this._vertexBuffer,
      shader: this._shader,
      attributes: [
        ["a_position", 2],
        ["a_color", 4],
        ["a_lengthSoFar", 1]
      ]
    });
  }
  dispose() {
    this._vertexBuffer.dispose();
    this._shader.dispose();
    this._context = null;
    this._gl = null;
  }
  draw(start, end, color, width = 2, dashed = false) {
    if (this._isFull() || this._currentlyDashed !== dashed) {
      this._currentlyDashed = dashed;
      this.flush();
    }
    this._lineCount++;
    const transform = this._context.getTransform();
    const finalStart = transform.multiply(start, this._startScratch);
    const finalEnd = transform.multiply(end, this._endScratch);
    const dir = finalEnd.sub(finalStart);
    const dist = finalStart.distance(finalEnd);
    const normal = dir.normal();
    const halfWidth = width / 2;
    const vertexBuffer = this._vertexBuffer.bufferData;
    vertexBuffer[this._vertexIndex++] = finalStart.x - normal.x * halfWidth;
    vertexBuffer[this._vertexIndex++] = finalStart.y - normal.y * halfWidth;
    vertexBuffer[this._vertexIndex++] = color.r / 255;
    vertexBuffer[this._vertexIndex++] = color.g / 255;
    vertexBuffer[this._vertexIndex++] = color.b / 255;
    vertexBuffer[this._vertexIndex++] = color.a;
    vertexBuffer[this._vertexIndex++] = this._lengthSoFar;
    vertexBuffer[this._vertexIndex++] = finalStart.x + normal.x * halfWidth;
    vertexBuffer[this._vertexIndex++] = finalStart.y + normal.y * halfWidth;
    vertexBuffer[this._vertexIndex++] = color.r / 255;
    vertexBuffer[this._vertexIndex++] = color.g / 255;
    vertexBuffer[this._vertexIndex++] = color.b / 255;
    vertexBuffer[this._vertexIndex++] = color.a;
    vertexBuffer[this._vertexIndex++] = this._lengthSoFar;
    vertexBuffer[this._vertexIndex++] = finalEnd.x - normal.x * halfWidth;
    vertexBuffer[this._vertexIndex++] = finalEnd.y - normal.y * halfWidth;
    vertexBuffer[this._vertexIndex++] = color.r / 255;
    vertexBuffer[this._vertexIndex++] = color.g / 255;
    vertexBuffer[this._vertexIndex++] = color.b / 255;
    vertexBuffer[this._vertexIndex++] = color.a;
    vertexBuffer[this._vertexIndex++] = this._lengthSoFar + dist;
    vertexBuffer[this._vertexIndex++] = finalEnd.x - normal.x * halfWidth;
    vertexBuffer[this._vertexIndex++] = finalEnd.y - normal.y * halfWidth;
    vertexBuffer[this._vertexIndex++] = color.r / 255;
    vertexBuffer[this._vertexIndex++] = color.g / 255;
    vertexBuffer[this._vertexIndex++] = color.b / 255;
    vertexBuffer[this._vertexIndex++] = color.a;
    vertexBuffer[this._vertexIndex++] = this._lengthSoFar + dist;
    vertexBuffer[this._vertexIndex++] = finalStart.x + normal.x * halfWidth;
    vertexBuffer[this._vertexIndex++] = finalStart.y + normal.y * halfWidth;
    vertexBuffer[this._vertexIndex++] = color.r / 255;
    vertexBuffer[this._vertexIndex++] = color.g / 255;
    vertexBuffer[this._vertexIndex++] = color.b / 255;
    vertexBuffer[this._vertexIndex++] = color.a;
    vertexBuffer[this._vertexIndex++] = this._lengthSoFar;
    vertexBuffer[this._vertexIndex++] = finalEnd.x + normal.x * halfWidth;
    vertexBuffer[this._vertexIndex++] = finalEnd.y + normal.y * halfWidth;
    vertexBuffer[this._vertexIndex++] = color.r / 255;
    vertexBuffer[this._vertexIndex++] = color.g / 255;
    vertexBuffer[this._vertexIndex++] = color.b / 255;
    vertexBuffer[this._vertexIndex++] = color.a;
    vertexBuffer[this._vertexIndex++] = this._lengthSoFar + dist;
  }
  _isFull() {
    if (this._lineCount >= this._maxLines) {
      return true;
    }
    return false;
  }
  get hasPendingDraws() {
    return this._lineCount !== 0;
  }
  flush() {
    if (this._lineCount === 0) {
      return;
    }
    const gl = this._gl;
    this._shader.use();
    this._layout.use(true);
    this._shader.setUniformMatrix("u_matrix", this._context.ortho);
    this._shader.setUniformBoolean("u_dashed", this._currentlyDashed);
    gl.drawArrays(gl.TRIANGLES, 0, this._lineCount * 6);
    GraphicsDiagnostics.DrawnImagesCount += this._lineCount;
    GraphicsDiagnostics.DrawCallCount++;
    this._vertexIndex = 0;
    this._lineCount = 0;
    this._lengthSoFar = 0;
  }
}
export {
  DebugLineRenderer
};

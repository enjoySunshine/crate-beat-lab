import { Logger } from "../../index.js";
class QuadIndexBuffer {
  /**
   * @param gl WebGL2RenderingContext this layout will be attached to, these cannot be reused across contexts.
   * @param numberOfQuads Specify the max number of quads you want to draw
   * @param useUint16 Optionally force a uint16 buffer
   */
  constructor(gl, numberOfQuads, useUint16) {
    this._logger = Logger.getInstance();
    this._gl = gl;
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffer);
    const totalVertices = numberOfQuads * 6;
    if (!useUint16) {
      this.bufferData = new Uint32Array(totalVertices);
    } else {
      const maxUint16 = 65535;
      const maxUint16Index = Math.floor((maxUint16 - 1) / 4);
      this.bufferGlType = gl.UNSIGNED_SHORT;
      this.bufferData = new Uint16Array(totalVertices);
      if (numberOfQuads > maxUint16Index) {
        this._logger.warn(
          `Total quads exceeds hardware index buffer limit (uint16), max(${maxUint16Index}) requested quads(${numberOfQuads})`
        );
      }
    }
    let currentQuad = 0;
    for (let i = 0; i < totalVertices; i += 6) {
      this.bufferData[i + 0] = currentQuad + 0;
      this.bufferData[i + 1] = currentQuad + 1;
      this.bufferData[i + 2] = currentQuad + 2;
      this.bufferData[i + 3] = currentQuad + 2;
      this.bufferData[i + 4] = currentQuad + 1;
      this.bufferData[i + 5] = currentQuad + 3;
      currentQuad += 4;
    }
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.bufferData, gl.STATIC_DRAW);
  }
  get size() {
    return this.bufferData.length;
  }
  /**
   * Upload data to the GPU
   */
  upload() {
    const gl = this._gl;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.bufferData, gl.STATIC_DRAW);
  }
  /**
   * Bind this index buffer
   */
  bind() {
    const gl = this._gl;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffer);
  }
  dispose() {
    const gl = this._gl;
    gl.deleteBuffer(this.buffer);
    this._gl = null;
  }
}
export {
  QuadIndexBuffer
};

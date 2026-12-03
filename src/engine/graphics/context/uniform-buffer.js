class UniformBuffer {
  constructor(options) {
    this.type = "static";
    const { gl, size, type, data } = options;
    this._gl = gl;
    this.buffer = gl.createBuffer();
    this._maxFloats = gl.getParameter(gl.MAX_UNIFORM_BLOCK_SIZE) / 32;
    if (!data && !size) {
      throw Error("Must either provide data or a size to the UniformBuffer");
    }
    if (!data) {
      this.bufferData = new Float32Array(size);
    } else {
      this.bufferData = data;
    }
    if (this.bufferData.length > this._maxFloats) {
      throw Error(`UniformBuffer exceeds browsers allowed number of floats ${this._maxFloats}`);
    }
    this.type = type ?? this.type;
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.buffer);
    gl.bufferData(gl.UNIFORM_BUFFER, this.bufferData, this.type === "static" ? gl.STATIC_DRAW : gl.DYNAMIC_DRAW);
  }
  /**
   * Bind this uniform buffer
   */
  bind() {
    const gl = this._gl;
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.buffer);
  }
  unbind() {
    const gl = this._gl;
    gl.bindBuffer(gl.UNIFORM_BUFFER, null);
  }
  upload(count) {
    const gl = this._gl;
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.buffer);
    if (count) {
      gl.bufferSubData(gl.UNIFORM_BUFFER, 0, this.bufferData, 0, count);
    } else {
      gl.bufferData(gl.UNIFORM_BUFFER, this.bufferData, this.type === "static" ? gl.STATIC_DRAW : gl.DYNAMIC_DRAW);
    }
  }
  dispose() {
    const gl = this._gl;
    gl.deleteBuffer(this.buffer);
    this._gl = null;
  }
}
export {
  UniformBuffer
};

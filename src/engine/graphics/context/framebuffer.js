import { ImageFiltering } from "../filtering.js";
import { ImageWrapping } from "../wrapping.js";
class Framebuffer {
  constructor(options) {
    this._disposed = false;
    const { graphicsContext, width, height, filtering, wrapping, transparency } = options;
    this._graphicsContext = graphicsContext;
    this._gl = graphicsContext.__gl;
    this._width = width;
    this._height = height;
    this._texelSize = [1 / width, 1 / height];
    this.transparency = transparency ?? true;
    this.filtering = filtering ?? ImageFiltering.Pixel;
    if (typeof wrapping === "object") {
      this.wrapping = wrapping;
    } else {
      this.wrapping = { x: wrapping ?? ImageWrapping.Clamp, y: wrapping ?? ImageWrapping.Clamp };
    }
    const gl = this._gl;
    if (gl.drawingBufferFormat) {
      this.bufferFormat = gl.drawingBufferFormat;
    } else {
      if (this.transparency) {
        this.bufferFormat = gl.RGBA8;
      } else {
        this.bufferFormat = gl.RGB8;
      }
    }
    this._setupFramebuffer();
  }
  get width() {
    return this._width;
  }
  get height() {
    return this._height;
  }
  /**
   * `[1 / width, 1 / height]`, useful for passing to shaders that sample neighboring texels (blurs etc.)
   */
  get texelSize() {
    return this._texelSize;
  }
  /**
   * The color texture backing this framebuffer, for sampling as a source.
   *
   * On a {@apilink MultisampleFramebuffer} reading this resolves the MSAA renderbuffer first.
   */
  get texture() {
    return this._frameTexture;
  }
  /**
   * The framebuffer to bind when drawing **into** this framebuffer.
   *
   * On a {@apilink MultisampleFramebuffer} this is the multisampled renderbuffer framebuffer.
   */
  get glFramebuffer() {
    return this._frameBuffer;
  }
  /**
   * The framebuffer with the resolved color texture attached
   * @internal
   */
  get _textureFramebuffer() {
    return this._frameBuffer;
  }
  _toGlFiltering(filtering) {
    const gl = this._gl;
    return filtering === ImageFiltering.Pixel ? gl.NEAREST : gl.LINEAR;
  }
  _toGlWrapping(wrapping) {
    const gl = this._gl;
    switch (wrapping) {
      case ImageWrapping.Repeat:
        return gl.REPEAT;
      case ImageWrapping.Mirror:
        return gl.MIRRORED_REPEAT;
      default:
        return gl.CLAMP_TO_EDGE;
    }
  }
  _setupFramebuffer() {
    const gl = this._gl;
    this._frameTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this._frameTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this._width, this._height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const filtering = this._toGlFiltering(this.filtering);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtering);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtering);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, this._toGlWrapping(this.wrapping.x));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, this._toGlWrapping(this.wrapping.y));
    this._frameBuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this._frameBuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this._frameTexture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }
  /**
   * Resize the framebuffer, contents are discarded
   */
  resize(width, height) {
    if (width === this._width && height === this._height) {
      return;
    }
    const gl = this._gl;
    this._width = width;
    this._height = height;
    this._texelSize[0] = 1 / width;
    this._texelSize[1] = 1 / height;
    gl.bindTexture(gl.TEXTURE_2D, this._frameTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this._width, this._height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }
  /**
   * Clears the framebuffer to the provided color (transparent black by default)
   *
   * Leaves this framebuffer bound
   */
  clear(color) {
    const gl = this._gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.glFramebuffer);
    if (color) {
      gl.clearColor(color.r / 255 * color.a, color.g / 255 * color.a, color.b / 255 * color.a, color.a);
    } else {
      gl.clearColor(0, 0, 0, 0);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  /**
   * Copies the current (resolved) contents into the provided texture, which is
   * reallocated at this framebuffer's dimensions
   */
  copyToTexture(texture) {
    const gl = this._gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this._resolve());
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, this._width, this._height, 0);
  }
  copyToFramebuffer(dest) {
    const gl = this._gl;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.glFramebuffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dest.glFramebuffer);
    gl.blitFramebuffer(0, 0, this.width, this.height, 0, 0, this.width, this.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /**
   * Blits the (resolved) contents 1:1 to the canvas drawing buffer
   */
  blitToScreen() {
    const gl = this._gl;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this._resolve());
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 1, 1]);
    gl.blitFramebuffer(0, 0, this._width, this._height, 0, 0, this._width, this._height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
  }
  /**
   * Performs any resolve necessary to make {@apilink Framebuffer._textureFramebuffer} current, returns it
   * @internal
   */
  _resolve() {
    return this._frameBuffer;
  }
  /**
   * Binds this framebuffer for drawing and sets the viewport to its dimensions.
   *
   * Meant for internal use by the context's batched flush, pipeline code passes framebuffers
   * explicitly as destinations instead.
   * @internal
   */
  bind() {
    const gl = this._gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.glFramebuffer);
    gl.viewport(0, 0, this._width, this._height);
  }
  /**
   * Returns drawing to the canvas
   * @internal
   */
  unbind() {
    const gl = this._gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }
  /**
   * Deletes the GL resources owned by this framebuffer, it cannot be used afterwards
   */
  dispose() {
    if (!this._disposed) {
      this._disposed = true;
      const gl = this._gl;
      gl.deleteFramebuffer(this._frameBuffer);
      gl.deleteTexture(this._frameTexture);
    }
  }
}
class MultisampleFramebuffer extends Framebuffer {
  constructor(options) {
    super(options);
    this._msaaDisposed = false;
    const gl = this._gl;
    this.samples = Math.min(options.samples ?? gl.getParameter(gl.MAX_SAMPLES), gl.getParameter(gl.MAX_SAMPLES));
    this._renderBuffer = gl.createRenderbuffer();
    this._renderFrameBuffer = gl.createFramebuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, this._renderBuffer);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, gl.RGBA8, this.width, this.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this._renderFrameBuffer);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this._renderBuffer);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
  }
  get glFramebuffer() {
    return this._renderFrameBuffer;
  }
  get texture() {
    this._resolve();
    return super.texture;
  }
  resize(width, height) {
    if (width === this.width && height === this.height) {
      return;
    }
    super.resize(width, height);
    const gl = this._gl;
    gl.bindRenderbuffer(gl.RENDERBUFFER, this._renderBuffer);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, gl.RGBA8, width, height);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
  }
  _resolve() {
    const gl = this._gl;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this._renderFrameBuffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this._textureFramebuffer);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 1, 1]);
    gl.blitFramebuffer(0, 0, this.width, this.height, 0, 0, this.width, this.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    return this._textureFramebuffer;
  }
  dispose() {
    if (!this._msaaDisposed) {
      this._msaaDisposed = true;
      const gl = this._gl;
      gl.deleteFramebuffer(this._renderFrameBuffer);
      gl.deleteRenderbuffer(this._renderBuffer);
      super.dispose();
    }
  }
}
export {
  Framebuffer,
  MultisampleFramebuffer
};

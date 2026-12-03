import { Color } from "../../../color.js";
import { parseImageFiltering } from "../../filtering.js";
import { GraphicsDiagnostics } from "../../graphics-diagnostics.js";
import { ImageSourceAttributeConstants } from "../../image-source.js";
import { parseImageWrapping } from "../../wrapping.js";
import { pixelSnapEpsilon } from "../excalibur-graphics-context-webgl.js";
import { Shader } from "../shader.js";
import { VertexBuffer } from "../vertex-buffer.js";
import { getMaxShaderComplexity } from "../webgl-util.js";
import frag from "../../../_asset_stub.js";
import vert from "../../../_asset_stub.js";
class ImageRendererV2 {
  constructor(options) {
    this.type = "ex.image-v2";
    this.priority = 0;
    // TODO this could be bigger probably
    this._maxImages = 2e4;
    // max(uint16) / 6 verts
    this._maxTextures = 0;
    this._components = 2 + 2 + 2 + 2 + 1 + 2 + 2 + 1 + 2 + 2 + 4;
    // Per flush vars
    this._imageCount = 0;
    this._textures = [];
    this._textureIndex = 0;
    this._textureToIndex = /* @__PURE__ */ new Map();
    this._images = /* @__PURE__ */ new Set();
    this._vertexIndex = 0;
    this._imageToWidth = /* @__PURE__ */ new Map();
    this._imageToHeight = /* @__PURE__ */ new Map();
    this._view = [0, 0, 0, 0];
    this._dest = [0, 0];
    this._defaultTint = Color.White;
    this.pixelArtSampler = options.pixelArtSampler;
    this.uvPadding = options.uvPadding;
  }
  initialize(gl, context) {
    this._gl = gl;
    this._context = context;
    const maxTexture = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS);
    const maxComplexity = getMaxShaderComplexity(gl, maxTexture);
    this._maxTextures = Math.min(maxTexture, maxComplexity);
    const transformedFrag = this._transformFragmentSource(frag, this._maxTextures);
    this._shader = new Shader({
      graphicsContext: context,
      fragmentSource: transformedFrag,
      vertexSource: vert
    });
    this._shader.compile();
    this._shader.use();
    this._shader.setUniformMatrix("u_matrix", context.ortho);
    this._shader.setUniformIntArray(
      "u_textures",
      [...Array(this._maxTextures)].map((_, i) => i)
    );
    this._vao = gl.createVertexArray();
    gl.bindVertexArray(this._vao);
    this._quadMesh = new Float32Array([
      // pos       uv
      0,
      0,
      0,
      0,
      0,
      1,
      0,
      1,
      1,
      0,
      1,
      0,
      1,
      0,
      1,
      0,
      0,
      1,
      0,
      1,
      1,
      1,
      1,
      1
    ]);
    this._meshBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this._meshBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this._quadMesh, gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    gl.enableVertexAttribArray(1);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    const components = this._components;
    this._transformData = new VertexBuffer({
      gl,
      size: components * this._maxImages,
      // components * images
      type: "dynamic"
    });
    this._transformData.bind();
    let offset = 0;
    let start = 2;
    const bytesPerFloat = 4;
    const totalSize = components * 4;
    gl.vertexAttribPointer(start++, 2, gl.FLOAT, false, totalSize, offset);
    gl.enableVertexAttribArray(2);
    offset += 2 * bytesPerFloat;
    gl.vertexAttribPointer(start++, 2, gl.FLOAT, false, totalSize, offset);
    gl.enableVertexAttribArray(3);
    offset += 2 * bytesPerFloat;
    gl.vertexAttribPointer(start++, 2, gl.FLOAT, false, totalSize, offset);
    gl.enableVertexAttribArray(4);
    offset += 2 * bytesPerFloat;
    gl.vertexAttribPointer(start++, 2, gl.FLOAT, false, totalSize, offset);
    gl.enableVertexAttribArray(5);
    offset += 2 * bytesPerFloat;
    gl.vertexAttribPointer(start++, 1, gl.FLOAT, false, totalSize, offset);
    gl.enableVertexAttribArray(6);
    offset += 1 * bytesPerFloat;
    gl.vertexAttribPointer(start++, 2, gl.FLOAT, false, totalSize, offset);
    gl.enableVertexAttribArray(7);
    offset += 2 * bytesPerFloat;
    gl.vertexAttribPointer(start++, 2, gl.FLOAT, false, totalSize, offset);
    gl.enableVertexAttribArray(8);
    offset += 2 * bytesPerFloat;
    gl.vertexAttribPointer(start++, 1, gl.FLOAT, false, totalSize, offset);
    gl.enableVertexAttribArray(9);
    offset += 1 * bytesPerFloat;
    gl.vertexAttribPointer(start++, 2, gl.FLOAT, false, totalSize, offset);
    gl.enableVertexAttribArray(10);
    offset += 2 * bytesPerFloat;
    gl.vertexAttribPointer(start++, 2, gl.FLOAT, false, totalSize, offset);
    gl.enableVertexAttribArray(11);
    offset += 2 * bytesPerFloat;
    gl.vertexAttribPointer(start++, 4, gl.FLOAT, false, totalSize, offset);
    gl.enableVertexAttribArray(12);
    offset += 4 * bytesPerFloat;
    gl.vertexAttribDivisor(2, 1);
    gl.vertexAttribDivisor(3, 1);
    gl.vertexAttribDivisor(4, 1);
    gl.vertexAttribDivisor(5, 1);
    gl.vertexAttribDivisor(6, 1);
    gl.vertexAttribDivisor(7, 1);
    gl.vertexAttribDivisor(8, 1);
    gl.vertexAttribDivisor(9, 1);
    gl.vertexAttribDivisor(10, 1);
    gl.vertexAttribDivisor(11, 1);
    gl.vertexAttribDivisor(12, 1);
    gl.bindVertexArray(null);
  }
  _bindData(gl) {
    const components = this._components;
    this._transformData.bind();
    this._transformData.upload(components * this._imageCount);
    gl.bindVertexArray(this._vao);
  }
  dispose() {
    this._transformData.dispose();
    this._shader.dispose();
    this._textures.length = 0;
    this._context = null;
    this._gl = null;
  }
  _transformFragmentSource(source, maxTextures) {
    let newSource = source.replace("%%count%%", maxTextures.toString());
    let texturePickerBuilder = "";
    for (let i = 0; i < maxTextures; i++) {
      if (i === 0) {
        texturePickerBuilder += `if (v_texture_index <= ${i}.5) {
`;
      } else {
        texturePickerBuilder += `   else if (v_texture_index <= ${i}.5) {
`;
      }
      texturePickerBuilder += `      color = texture(u_textures[${i}], uv);
`;
      texturePickerBuilder += `   }
`;
    }
    newSource = newSource.replace("%%texture_picker%%", texturePickerBuilder);
    return newSource;
  }
  _addImageAsTexture(image) {
    if (this._images.has(image)) {
      return;
    }
    const maybeFiltering = image.getAttribute(ImageSourceAttributeConstants.Filtering);
    const filtering = maybeFiltering ? parseImageFiltering(maybeFiltering) : null;
    const wrapX = parseImageWrapping(image.getAttribute(ImageSourceAttributeConstants.WrappingX));
    const wrapY = parseImageWrapping(image.getAttribute(ImageSourceAttributeConstants.WrappingY));
    const force = image.getAttribute("forceUpload") === "true" ? true : false;
    const texture = this._context.textureLoader.load(
      image,
      {
        filtering,
        wrapping: { x: wrapX, y: wrapY }
      },
      force
    );
    image.removeAttribute("forceUpload");
    if (this._textures.indexOf(texture) === -1) {
      this._textures.push(texture);
      this._textureToIndex.set(texture, this._textureIndex++);
      this._images.add(image);
    }
  }
  _bindTextures(gl) {
    const max = Math.min(this._textureIndex, this._maxTextures);
    for (let i = 0; i < max; i++) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this._textures[i] || this._textures[0]);
    }
  }
  _getTextureIdForImage(image) {
    if (image) {
      const maybeTexture = this._context.textureLoader.get(image);
      return this._textureToIndex.get(maybeTexture) ?? -1;
    }
    return -1;
  }
  _isFull() {
    if (this._imageCount >= this._maxImages) {
      return true;
    }
    if (this._textures.length >= this._maxTextures) {
      return true;
    }
    return false;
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
  draw(image, sx, sy, swidth, sheight, dx, dy, dwidth, dheight) {
    if (this._isFull()) {
      this.flush();
    }
    this._imageCount++;
    this._addImageAsTexture(image);
    const maybeImageWidth = this._getImageWidth(image);
    const maybeImageHeight = this._getImageHeight(image);
    let width = maybeImageWidth || swidth || 0;
    let height = maybeImageHeight || sheight || 0;
    this._view[0] = 0;
    this._view[1] = 0;
    this._view[2] = swidth ?? maybeImageWidth ?? 0;
    this._view[3] = sheight ?? maybeImageHeight ?? 0;
    this._dest[0] = sx ?? 1;
    this._dest[1] = sy ?? 1;
    if (dx !== void 0 && dy !== void 0 && dwidth !== void 0 && dheight !== void 0) {
      this._view[0] = sx ?? 1;
      this._view[1] = sy ?? 1;
      this._view[2] = swidth ?? maybeImageWidth ?? 0;
      this._view[3] = sheight ?? maybeImageHeight ?? 0;
      this._dest[0] = dx;
      this._dest[1] = dy;
      width = dwidth;
      height = dheight;
    }
    sx = this._view[0];
    sy = this._view[1];
    const sw = this._view[2];
    const sh = this._view[3];
    const transform = this._context.getTransform();
    const opacity = this._context.opacity;
    const snapToPixel = this._context.snapToPixel;
    if (snapToPixel) {
      this._dest[0] = ~~(this._dest[0] + pixelSnapEpsilon);
      this._dest[1] = ~~(this._dest[1] + pixelSnapEpsilon);
    }
    const tint = this._context.tint || this._defaultTint;
    const textureId = this._getTextureIdForImage(image);
    const imageWidth = maybeImageWidth || width;
    const imageHeight = maybeImageHeight || height;
    const uvx0 = (sx + this.uvPadding) / imageWidth;
    const uvy0 = (sy + this.uvPadding) / imageHeight;
    const uvx1 = (sx + sw - this.uvPadding) / imageWidth;
    const uvy1 = (sy + sh - this.uvPadding) / imageHeight;
    const txWidth = maybeImageWidth;
    const txHeight = maybeImageHeight;
    const vertexBuffer = this._transformData.bufferData;
    vertexBuffer[this._vertexIndex++] = this._dest[0];
    vertexBuffer[this._vertexIndex++] = this._dest[1];
    vertexBuffer[this._vertexIndex++] = transform.data[0];
    vertexBuffer[this._vertexIndex++] = transform.data[1];
    vertexBuffer[this._vertexIndex++] = transform.data[2];
    vertexBuffer[this._vertexIndex++] = transform.data[3];
    vertexBuffer[this._vertexIndex++] = transform.data[4];
    vertexBuffer[this._vertexIndex++] = transform.data[5];
    vertexBuffer[this._vertexIndex++] = opacity;
    vertexBuffer[this._vertexIndex++] = width;
    vertexBuffer[this._vertexIndex++] = height;
    vertexBuffer[this._vertexIndex++] = txWidth;
    vertexBuffer[this._vertexIndex++] = txHeight;
    vertexBuffer[this._vertexIndex++] = textureId;
    vertexBuffer[this._vertexIndex++] = uvx0;
    vertexBuffer[this._vertexIndex++] = uvy0;
    vertexBuffer[this._vertexIndex++] = uvx1;
    vertexBuffer[this._vertexIndex++] = uvy1;
    vertexBuffer[this._vertexIndex++] = tint.r / 255;
    vertexBuffer[this._vertexIndex++] = tint.g / 255;
    vertexBuffer[this._vertexIndex++] = tint.b / 255;
    vertexBuffer[this._vertexIndex++] = tint.a;
  }
  get hasPendingDraws() {
    return this._imageCount !== 0;
  }
  flush() {
    if (this._imageCount === 0) {
      return;
    }
    const gl = this._gl;
    this._shader.use();
    this._bindData(gl);
    this._shader.setUniformMatrix("u_matrix", this._context.ortho);
    this._shader.setUniformBoolean("u_pixelart", this.pixelArtSampler);
    this._bindTextures(gl);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this._imageCount);
    GraphicsDiagnostics.DrawnImagesCount += this._imageCount;
    GraphicsDiagnostics.DrawCallCount++;
    gl.bindVertexArray(null);
    this._imageCount = 0;
    this._vertexIndex = 0;
    this._textures.length = 0;
    this._textureIndex = 0;
    this._textureToIndex.clear();
    this._images.clear();
    this._imageToWidth.clear();
    this._imageToHeight.clear();
  }
}
export {
  ImageRendererV2
};

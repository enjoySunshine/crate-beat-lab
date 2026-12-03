import { Logger } from "../../util/log.js";
import { ImageFiltering } from "../filtering.js";
import { ImageWrapping } from "../wrapping.js";
class TextureLoader {
  constructor(gl, _garbageCollector) {
    this._garbageCollector = _garbageCollector;
    this._textureMap = /* @__PURE__ */ new Map();
    /**
     * Looks for textures that haven't been drawn in a while
     */
    this._collect = (image) => {
      if (this._gl) {
        const name = image.dataset.originalSrc ?? image.constructor.name;
        TextureLoader._LOGGER.debug(`WebGL Texture for ${name} collected`);
        this.delete(image);
        return true;
      }
      return false;
    };
    this._gl = gl;
    TextureLoader._MAX_TEXTURE_SIZE = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if (this._garbageCollector) {
      TextureLoader._LOGGER.debug("WebGL Texture collection interval:", this._garbageCollector.collectionInterval);
      this._garbageCollector.garbageCollector?.registerCollector("texture", this._garbageCollector.collectionInterval, this._collect);
    }
  }
  static {
    this._LOGGER = Logger.getInstance();
  }
  dispose() {
    for (const [image] of this._textureMap) {
      this.delete(image);
    }
    this._textureMap.clear();
    this._gl = null;
  }
  static {
    /**
     * Sets the default filtering for the Excalibur texture loader, default {@apilink ImageFiltering.Blended}
     */
    this.filtering = ImageFiltering.Blended;
  }
  static {
    this.wrapping = { x: ImageWrapping.Clamp, y: ImageWrapping.Clamp };
  }
  static {
    this._MAX_TEXTURE_SIZE = 4096;
  }
  /**
   * Get the WebGL Texture from a source image
   * @param image
   */
  get(image) {
    return this._textureMap.get(image);
  }
  /**
   * Returns whether a source image has been loaded as a texture
   * @param image
   */
  has(image) {
    return this._textureMap.has(image);
  }
  /**
   * Loads a graphic into webgl and returns it's texture info, a webgl context must be previously registered
   * @param image Source graphic
   * @param options {ImageSourceOptions} Optionally configure the ImageFiltering and ImageWrapping mode to apply to the loaded texture
   * @param forceUpdate Optionally force a texture to be reloaded, useful if the source graphic has changed
   */
  load(image, options, forceUpdate = false) {
    const gl = this._gl;
    if (!gl) {
      return null;
    }
    const { filtering, wrapping } = { ...options };
    let tex = null;
    if (this.has(image)) {
      tex = this.get(image);
    }
    if (tex) {
      if (forceUpdate) {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      }
      this._garbageCollector?.garbageCollector.touch(image);
      return tex;
    }
    tex = gl.createTexture();
    TextureLoader.checkImageSizeSupportedAndLog(image);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    let wrappingConfig;
    if (wrapping) {
      if (typeof wrapping === "string") {
        wrappingConfig = {
          x: wrapping,
          y: wrapping
        };
      } else {
        wrappingConfig = {
          x: wrapping.x,
          y: wrapping.y
        };
      }
    }
    const { x: xWrap, y: yWrap } = wrappingConfig ?? TextureLoader.wrapping;
    switch (xWrap) {
      case ImageWrapping.Clamp:
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        break;
      case ImageWrapping.Repeat:
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        break;
      case ImageWrapping.Mirror:
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
        break;
      default:
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    }
    switch (yWrap) {
      case ImageWrapping.Clamp:
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        break;
      case ImageWrapping.Repeat:
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        break;
      case ImageWrapping.Mirror:
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
        break;
      default:
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    const filterMode = filtering ?? TextureLoader.filtering;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filterMode === ImageFiltering.Pixel ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filterMode === ImageFiltering.Pixel ? gl.NEAREST : gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    this._textureMap.set(image, tex);
    this._garbageCollector?.garbageCollector.addCollectableResource("texture", image);
    return tex;
  }
  delete(image) {
    const gl = this._gl;
    if (!gl) {
      return;
    }
    if (this.has(image)) {
      const texture = this.get(image);
      if (texture) {
        this._textureMap.delete(image);
        gl.deleteTexture(texture);
      }
    }
  }
  /**
   * Takes an image and returns if it meets size criteria for hardware
   * @param image
   * @returns if the image will be supported at runtime
   */
  static checkImageSizeSupportedAndLog(image) {
    const originalSrc = image.dataset.originalSrc ?? "internal canvas bitmap";
    if (image.width > TextureLoader._MAX_TEXTURE_SIZE || image.height > TextureLoader._MAX_TEXTURE_SIZE) {
      TextureLoader._LOGGER.error(
        `The image [${originalSrc}] provided to Excalibur is too large for the device's maximum texture size of (${TextureLoader._MAX_TEXTURE_SIZE}x${TextureLoader._MAX_TEXTURE_SIZE}) please resize to an image for excalibur to render properly.

Images will likely render as black rectangles.

Read more here: https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices#understand_system_limits`
      );
      return false;
    } else if (image.width > 4096 || image.height > 4096) {
      TextureLoader._LOGGER.warn(
        `The image [${originalSrc}] provided to excalibur is too large may not work on all mobile devices, it is recommended you resize images to a maximum (4096x4096).

Images will likely render as black rectangles on some mobile platforms.

Read more here: https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices#understand_system_limits`
      );
    }
    return true;
  }
}
export {
  TextureLoader
};

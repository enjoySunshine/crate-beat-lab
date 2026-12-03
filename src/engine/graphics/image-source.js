import { Resource } from "../resources/resource.js";
import { Sprite } from "./sprite.js";
import { Logger } from "../util/log.js";
import { ImageFiltering } from "./filtering.js";
import { Future } from "../util/future.js";
import { TextureLoader } from "../graphics/context/texture-loader.js";
import { ImageWrapping } from "./wrapping.js";
const ImageSourceAttributeConstants = {
  Filtering: "filtering",
  WrappingX: "wrapping-x",
  WrappingY: "wrapping-y",
  ForceUpload: "forceUpload"
};
class ImageSource {
  constructor(pathOrBase64, bustCacheOrOptions, filtering) {
    this._logger = Logger.getInstance();
    /**
     * Access to the underlying html image element
     */
    this.data = new Image();
    this._readyFuture = new Future();
    /**
     * Promise the resolves when the image is loaded and ready for use, does not initiate loading
     */
    this.ready = this._readyFuture.promise;
    this.path = pathOrBase64;
    let bustCache = false;
    let wrapping;
    if (typeof bustCacheOrOptions === "boolean") {
      bustCache = bustCacheOrOptions;
    } else {
      ({ filtering, wrapping, bustCache } = { ...bustCacheOrOptions });
    }
    this._resource = new Resource(pathOrBase64, "blob", bustCache);
    this.filtering = filtering ?? this.filtering;
    if (typeof wrapping === "string") {
      this.wrapping = {
        x: wrapping,
        y: wrapping
      };
    } else {
      this.wrapping = wrapping ?? this.wrapping;
    }
    if (pathOrBase64.endsWith(".gif")) {
      this._logger.warn(
        `Use the ex.Gif type to load gifs, you may have mixed results with ${pathOrBase64} in ex.ImageSource. Fully supported: svg, jpg, bmp, and png`
      );
    }
    this.ready.catch(() => void 0);
  }
  /**
   * The original size of the source image in pixels
   */
  get width() {
    return this.image.naturalWidth;
  }
  /**
   * The original height of the source image in pixels
   */
  get height() {
    return this.image.naturalHeight;
  }
  /**
   * Returns true if the Texture is completely loaded and is ready
   * to be drawn.
   */
  get isLoaded() {
    if (!this._src) {
      this._src = this.data.src;
    }
    return !!this._src;
  }
  get image() {
    return this.data;
  }
  /**
   * Create an ImageSource from and HTML <image> tag element
   * @param image
   */
  static fromHtmlImageElement(image, options) {
    const imageSource = new ImageSource("");
    imageSource._src = "image-element";
    imageSource.data = image;
    imageSource.data.setAttribute("data-original-src", "image-element");
    if (options?.filtering) {
      imageSource.data.setAttribute(ImageSourceAttributeConstants.Filtering, options?.filtering);
    } else {
      imageSource.data.setAttribute(ImageSourceAttributeConstants.Filtering, ImageFiltering.Blended);
    }
    if (options?.wrapping) {
      let wrapping;
      if (typeof options.wrapping === "string") {
        wrapping = {
          x: options.wrapping,
          y: options.wrapping
        };
      } else {
        wrapping = {
          x: options.wrapping.x,
          y: options.wrapping.y
        };
      }
      imageSource.data.setAttribute(ImageSourceAttributeConstants.WrappingX, wrapping.x);
      imageSource.data.setAttribute(ImageSourceAttributeConstants.WrappingY, wrapping.y);
    } else {
      imageSource.data.setAttribute(ImageSourceAttributeConstants.WrappingX, ImageWrapping.Clamp);
      imageSource.data.setAttribute(ImageSourceAttributeConstants.WrappingY, ImageWrapping.Clamp);
    }
    TextureLoader.checkImageSizeSupportedAndLog(image);
    imageSource._readyFuture.resolve(image);
    return imageSource;
  }
  static fromHtmlCanvasElement(image, options) {
    const imageSource = new ImageSource("");
    imageSource._src = "canvas-element-blob";
    imageSource.data.setAttribute("data-original-src", "canvas-element-blob");
    if (options?.filtering) {
      imageSource.data.setAttribute(ImageSourceAttributeConstants.Filtering, options?.filtering);
    } else {
      imageSource.data.setAttribute(ImageSourceAttributeConstants.Filtering, ImageFiltering.Blended);
    }
    if (options?.wrapping) {
      let wrapping;
      if (typeof options.wrapping === "string") {
        wrapping = {
          x: options.wrapping,
          y: options.wrapping
        };
      } else {
        wrapping = {
          x: options.wrapping.x,
          y: options.wrapping.y
        };
      }
      imageSource.data.setAttribute(ImageSourceAttributeConstants.WrappingX, wrapping.x);
      imageSource.data.setAttribute(ImageSourceAttributeConstants.WrappingY, wrapping.y);
    } else {
      imageSource.data.setAttribute(ImageSourceAttributeConstants.WrappingX, ImageWrapping.Clamp);
      imageSource.data.setAttribute(ImageSourceAttributeConstants.WrappingY, ImageWrapping.Clamp);
    }
    TextureLoader.checkImageSizeSupportedAndLog(image);
    image.toBlob((blob) => {
      if (!blob) {
        const message = `Unable to create an image from the canvas element, the canvas may be too large for this browser`;
        imageSource._logger.error(message);
        imageSource._readyFuture.reject(new Error(message));
        return;
      }
      const url = URL.createObjectURL(blob);
      imageSource.image.onload = () => {
        URL.revokeObjectURL(url);
        imageSource.data = imageSource.image;
        imageSource._readyFuture.resolve(imageSource.image);
      };
      imageSource.image.onerror = () => {
        URL.revokeObjectURL(url);
        const message = `Unable to decode the canvas image blob (${blob.type}, ${blob.size} bytes) into an image`;
        imageSource._logger.error(message);
        imageSource._readyFuture.reject(new Error(message));
      };
      imageSource.image.src = url;
    });
    return imageSource;
  }
  static fromSvgString(svgSource, options) {
    const blob = new Blob([svgSource], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    return new ImageSource(url, options);
  }
  /**
   * Should excalibur add a cache busting querystring? By default false.
   * Must be set before loading
   */
  get bustCache() {
    return this._resource.bustCache;
  }
  set bustCache(val) {
    this._resource.bustCache = val;
  }
  /**
   * Begins loading the image and returns a promise that resolves when the image is loaded
   */
  async load() {
    if (this.isLoaded) {
      return this.data;
    }
    let objectUrl = null;
    let contentType = "unknown content";
    try {
      let url;
      if (!this.path.includes("data:image/")) {
        const blob = await this._resource.load();
        contentType = `${blob.type || "unknown type"}, ${blob.size} bytes`;
        url = objectUrl = URL.createObjectURL(blob);
      } else {
        url = this.path;
        contentType = `${/^data:([^;,]+)/.exec(this.path)?.[1] ?? "unknown type"} (data url)`;
      }
      const image = new Image();
      const loadedFuture = new Future();
      image.onload = () => loadedFuture.resolve();
      image.onerror = () => loadedFuture.reject(new Error(`the response could not be decoded as an image, received ${contentType}`));
      image.src = url;
      image.setAttribute("data-original-src", this.path);
      await loadedFuture.promise;
      this.data = image;
      TextureLoader.checkImageSizeSupportedAndLog(this.data);
    } catch (error) {
      const message = `Error loading ImageSource from path '${this.path}' with error [${error instanceof Error ? error.message : String(error)}]`;
      this._logger.error(message);
      this._readyFuture.reject(new Error(message));
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
      throw new Error(message);
    }
    this.data.setAttribute(ImageSourceAttributeConstants.Filtering, this.filtering);
    this.data.setAttribute(ImageSourceAttributeConstants.WrappingX, this.wrapping?.x ?? ImageWrapping.Clamp);
    this.data.setAttribute(ImageSourceAttributeConstants.WrappingY, this.wrapping?.y ?? ImageWrapping.Clamp);
    this._readyFuture.resolve(this.data);
    return this.data;
  }
  /**
   * Build a sprite from this ImageSource
   */
  toSprite(options) {
    return Sprite.from(this, options);
  }
  /**
   * Unload images from memory
   */
  unload() {
    this.data = new Image();
  }
}
export {
  ImageSource,
  ImageSourceAttributeConstants
};

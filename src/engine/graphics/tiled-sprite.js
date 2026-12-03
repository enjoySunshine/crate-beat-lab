import { Future } from "../util/future.js";
import { ImageSource } from "./image-source.js";
import { Sprite } from "./sprite.js";
import { ImageWrapping } from "./wrapping.js";
class TiledSprite extends Sprite {
  constructor(options) {
    super({
      image: options.image,
      sourceView: options.sourceView,
      destSize: { width: options.width, height: options.height },
      flipHorizontal: options.flipHorizontal,
      flipVertical: options.flipVertical,
      rotation: options.rotation,
      scale: options.scale,
      opacity: options.opacity,
      tint: options.tint,
      origin: options.origin
    });
    this._ready = new Future();
    this.ready = this._ready.promise;
    this._options = options;
    if (this.image.isLoaded) {
      this._applyTiling();
    } else {
      this.image.ready.then(() => this._applyTiling());
    }
  }
  static fromSprite(sprite, options) {
    return new TiledSprite({
      sourceView: { ...sprite.sourceView },
      width: sprite.width,
      height: sprite.height,
      ...options,
      image: sprite.image
    });
  }
  _applyTiling() {
    const { width, height, filtering, wrapping } = { ...this._options };
    const spriteCanvas = document.createElement("canvas");
    spriteCanvas.width = this.sourceView.width;
    spriteCanvas.height = this.sourceView.height;
    const spriteCtx = spriteCanvas.getContext("2d");
    spriteCtx.drawImage(
      this.image.image,
      this.sourceView.x,
      this.sourceView.y,
      this.sourceView.width,
      this.sourceView.height,
      0,
      0,
      this.sourceView.width,
      this.sourceView.height
    );
    const tiledImageSource = ImageSource.fromHtmlCanvasElement(spriteCanvas, {
      wrapping: wrapping ?? ImageWrapping.Repeat,
      filtering
    });
    if (width) {
      this.destSize.width = width;
      this.sourceView.width = width;
    }
    if (height) {
      this.destSize.height = height;
      this.sourceView.height = height;
    }
    this.sourceView.x = 0;
    this.sourceView.y = 0;
    this.image = tiledImageSource;
    this.image.ready.then(() => this._ready.resolve());
  }
}
export {
  TiledSprite
};

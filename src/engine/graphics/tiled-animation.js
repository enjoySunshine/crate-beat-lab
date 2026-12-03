import { Sprite } from "./sprite.js";
import { Animation } from "./animation.js";
import { TiledSprite } from "./tiled-sprite.js";
import { watch } from "../util/watch.js";
import { Future } from "../util/future.js";
class TiledAnimation extends Animation {
  constructor(options) {
    super({
      ...options,
      frames: options.animation.frames.slice(),
      strategy: options.animation.strategy,
      frameDuration: options.animation.frameDuration,
      speed: options.animation.speed,
      reverse: options.animation.isReversed
    });
    this._ready = new Future();
    this.ready = this._ready.promise;
    this._tiledWidth = 0;
    this._tiledHeight = 0;
    this._sourceView = {};
    this._sourceView = { ...options.sourceView };
    this._tiledWidth = options.width;
    this._tiledHeight = options.height;
    const promises = [];
    for (let i = 0; i < this.frames.length; i++) {
      const graphic = this.frames[i].graphic;
      if (graphic && graphic instanceof Sprite) {
        const tiledSprite = new TiledSprite({
          image: graphic.image,
          width: options.width,
          height: options.height,
          sourceView: { ...graphic.sourceView },
          wrapping: options.wrapping,
          filtering: options.filtering
        });
        this.frames[i].graphic = tiledSprite;
        tiledSprite.ready.then(() => {
          tiledSprite.sourceView = { ...tiledSprite.sourceView, ...this._sourceView };
        });
        promises.push(tiledSprite.ready);
      }
    }
    Promise.all(promises).then(() => this._ready.resolve());
  }
  static fromAnimation(animation, options) {
    return new TiledAnimation({
      width: animation.width,
      height: animation.height,
      ...options,
      animation
    });
  }
  _updateSourceView() {
    for (let i = 0; i < this.frames.length; i++) {
      const graphic = this.frames[i].graphic;
      if (graphic && graphic instanceof Sprite) {
        graphic.sourceView = { ...graphic.sourceView, ...this._sourceView };
      }
    }
  }
  get sourceView() {
    return watch(this._sourceView, () => this._updateSourceView());
  }
  set sourceView(sourceView) {
    this._sourceView = watch(sourceView, () => this._updateSourceView());
    this._updateSourceView();
  }
  _updateWidthHeight() {
    for (let i = 0; i < this.frames.length; i++) {
      const graphic = this.frames[i].graphic;
      if (graphic && graphic instanceof Sprite) {
        graphic.sourceView.height = this._tiledHeight || graphic.height;
        graphic.destSize.height = this._tiledHeight || graphic.height;
        graphic.sourceView.width = this._tiledWidth || graphic.width;
        graphic.destSize.width = this._tiledWidth || graphic.width;
      }
    }
  }
  get width() {
    return this._tiledWidth;
  }
  get height() {
    return this._tiledHeight;
  }
  set width(width) {
    this._tiledWidth = width;
    this._updateWidthHeight();
  }
  set height(height) {
    this._tiledHeight = height;
    this._updateWidthHeight();
  }
}
export {
  TiledAnimation
};

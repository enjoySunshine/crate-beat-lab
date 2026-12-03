import { Raster } from "./raster.js";
class Canvas extends Raster {
  constructor(_options = {}) {
    super(_options);
    this._options = _options;
  }
  /**
   * Return the 2D graphics context of this canvas
   */
  get ctx() {
    return this._ctx;
  }
  clone() {
    return new Canvas({
      ...this._options,
      ...this.cloneGraphicOptions(),
      ...this.cloneRasterOptions()
    });
  }
  execute(ctx) {
    if (this._options?.draw) {
      this._options?.draw(ctx);
    }
    if (!this._options.cache) {
      this.flagDirty();
    }
  }
}
export {
  Canvas
};

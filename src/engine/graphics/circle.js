import { ImageFiltering } from "./filtering.js";
import { Raster } from "./raster.js";
class Circle extends Raster {
  constructor(options) {
    super(options);
    this._radius = 0;
    const lineWidth = options.lineWidth ?? (options.strokeColor ? 1 : 0);
    this.padding = options.padding ?? 2 + lineWidth / 2;
    this.radius = options.radius;
    this.filtering = options.filtering ?? ImageFiltering.Blended;
    this.rasterize();
  }
  get radius() {
    return this._radius;
  }
  set radius(value) {
    this._radius = value;
    this.width = this._radius * 2;
    this.height = this._radius * 2;
    this.flagDirty();
  }
  clone() {
    return new Circle({
      radius: this.radius,
      ...this.cloneGraphicOptions(),
      ...this.cloneRasterOptions()
    });
  }
  execute(ctx) {
    if (this.radius > 0) {
      ctx.beginPath();
      ctx.arc(this.radius, this.radius, this.radius, 0, Math.PI * 2);
      if (this.color) {
        ctx.fill();
      }
      if (this.strokeColor) {
        ctx.stroke();
      }
    }
  }
}
export {
  Circle
};

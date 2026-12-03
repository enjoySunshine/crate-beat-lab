import { Graphic } from "./graphic.js";
import { Color } from "../color.js";
import { Vector } from "../math/vector.js";
import { BoundingBox } from "../collision/bounding-box.js";
import { watch } from "../util/watch.js";
import { omit } from "../util/util.js";
import { ImageSourceAttributeConstants } from "./image-source.js";
class Raster extends Graphic {
  constructor(options) {
    super(omit({ ...options }, ["width", "height"]));
    this.lineCap = "butt";
    this.quality = 1;
    this._dirty = true;
    this._smoothing = false;
    this._color = watch(Color.Black, () => this.flagDirty());
    this._lineWidth = 1;
    this._lineDash = [];
    this._padding = 0;
    if (options) {
      this.quality = options.quality ?? this.quality;
      this.color = options.color ?? Color.Black;
      this.strokeColor = options?.strokeColor;
      this.smoothing = options.smoothing ?? this.smoothing;
      this.lineWidth = options.lineWidth ?? this.lineWidth;
      this.lineDash = options.lineDash ?? this.lineDash;
      this.lineCap = options.lineCap ?? this.lineCap;
      this.padding = options.padding ?? this.padding;
      this.filtering = options.filtering ?? this.filtering;
    }
    this._bitmap = document.createElement("canvas");
    const bitmapWidth = options?.width ?? this._bitmap.width;
    const bitmapHeight = options?.height ?? this._bitmap.height;
    this.width = bitmapWidth;
    this.height = bitmapHeight;
    const maybeCtx = this._bitmap.getContext("2d");
    if (!maybeCtx) {
      throw new Error("Browser does not support 2d canvas drawing, cannot create Raster graphic");
    } else {
      this._ctx = maybeCtx;
    }
  }
  cloneRasterOptions() {
    return {
      color: this.color ? this.color.clone() : void 0,
      strokeColor: this.strokeColor ? this.strokeColor.clone() : void 0,
      smoothing: this.smoothing,
      lineWidth: this.lineWidth,
      lineDash: this.lineDash,
      lineCap: this.lineCap,
      quality: this.quality,
      padding: this.padding
    };
  }
  /**
   * Gets whether the graphic is dirty, this means there are changes that haven't been re-rasterized
   */
  get dirty() {
    return this._dirty;
  }
  /**
   * Flags the graphic as dirty, meaning it must be re-rasterized before draw.
   * This should be called any time the graphics state changes such that it affects the outputted drawing
   */
  flagDirty() {
    this._dirty = true;
  }
  /**
   * Gets or sets the current width of the Raster graphic. Setting the width will cause the raster
   * to be flagged dirty causing a re-raster on the next draw.
   *
   * Any `padding`s or `quality` set will be factored into the width
   */
  get width() {
    return Math.abs(this._getTotalWidth() * this.scale.x);
  }
  set width(value) {
    value /= Math.abs(this.scale.x);
    this._bitmap.width = value;
    this._originalWidth = value;
    this.flagDirty();
  }
  /**
   * Gets or sets the current height of the Raster graphic. Setting the height will cause the raster
   * to be flagged dirty causing a re-raster on the next draw.
   *
   * Any `padding` or `quality` set will be factored into the height
   */
  get height() {
    return Math.abs(this._getTotalHeight() * this.scale.y);
  }
  set height(value) {
    value /= Math.abs(this.scale.y);
    this._bitmap.height = value;
    this._originalHeight = value;
    this.flagDirty();
  }
  _getTotalWidth() {
    return ((this._originalWidth ?? this._bitmap.width) + this.padding * 2) * 1;
  }
  _getTotalHeight() {
    return ((this._originalHeight ?? this._bitmap.height) + this.padding * 2) * 1;
  }
  /**
   * Returns the local bounds of the Raster including the padding
   */
  get localBounds() {
    return BoundingBox.fromDimension(this._getTotalWidth() * this.scale.x, this._getTotalHeight() * this.scale.y, Vector.Zero);
  }
  /**
   * Gets or sets the smoothing (anti-aliasing of the graphic). Setting the height will cause the raster
   * to be flagged dirty causing a re-raster on the next draw.
   */
  get smoothing() {
    return this._smoothing;
  }
  set smoothing(value) {
    this._smoothing = value;
    this.flagDirty();
  }
  /**
   * Gets or sets the fillStyle of the Raster graphic. Setting the fillStyle will cause the raster to be
   * flagged dirty causing a re-raster on the next draw.
   */
  get color() {
    return this._color;
  }
  set color(value) {
    this.flagDirty();
    this._color = watch(value, () => this.flagDirty());
  }
  /**
   * Gets or sets the strokeStyle of the Raster graphic. Setting the strokeStyle will cause the raster to be
   * flagged dirty causing a re-raster on the next draw.
   */
  get strokeColor() {
    return this._strokeColor;
  }
  set strokeColor(value) {
    this.flagDirty();
    if (value) {
      this._strokeColor = watch(value, () => this.flagDirty());
    }
  }
  /**
   * Gets or sets the line width of the Raster graphic. Setting the lineWidth will cause the raster to be
   * flagged dirty causing a re-raster on the next draw.
   */
  get lineWidth() {
    return this._lineWidth;
  }
  set lineWidth(value) {
    this._lineWidth = value;
    this.flagDirty();
  }
  get lineDash() {
    return this._lineDash;
  }
  set lineDash(value) {
    this._lineDash = value;
    this.flagDirty();
  }
  get padding() {
    return this._padding;
  }
  set padding(value) {
    this._padding = value;
    this.flagDirty();
  }
  /**
   * Rasterize the graphic to a bitmap making it usable as in excalibur. Rasterize is called automatically if
   * the graphic is {@apilink Raster.dirty} on the next {@apilink Graphic.draw} call
   */
  rasterize() {
    this._dirty = false;
    this._ctx.clearRect(0, 0, this._getTotalWidth(), this._getTotalHeight());
    this._ctx.save();
    this._applyRasterProperties(this._ctx);
    this.execute(this._ctx);
    this._ctx.restore();
  }
  _applyRasterProperties(ctx) {
    this._bitmap.width = this._getTotalWidth() * this.quality;
    this._bitmap.height = this._getTotalHeight() * this.quality;
    this._bitmap.setAttribute(ImageSourceAttributeConstants.Filtering, this.filtering);
    this._bitmap.setAttribute(ImageSourceAttributeConstants.ForceUpload, "true");
    ctx.scale(this.quality, this.quality);
    ctx.translate(this.padding, this.padding);
    ctx.imageSmoothingEnabled = this.smoothing;
    ctx.lineWidth = this.lineWidth;
    ctx.setLineDash(this.lineDash ?? ctx.getLineDash());
    ctx.lineCap = this.lineCap;
    ctx.strokeStyle = this.strokeColor?.toString() ?? "";
    ctx.fillStyle = this.color?.toString();
  }
  _drawImage(ex, x, y) {
    if (this._dirty) {
      this.rasterize();
    }
    ex.scale(1 / this.quality, 1 / this.quality);
    ex.drawImage(this._bitmap, x, y);
  }
}
export {
  Raster
};

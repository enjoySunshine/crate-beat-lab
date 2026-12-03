import { BoundingBox } from "../collision/index.js";
import { Color } from "../color.js";
import { BaseAlign, TextDirection, FontStyle, FontUnit, TextAlign } from "./font-common.js";
import { Graphic } from "./graphic.js";
import { ImageFiltering } from "./filtering.js";
import { FontTextInstance } from "./font-text-instance.js";
import { FontCache } from "./font-cache.js";
import { combineHashes, hashString } from "../util/string.js";
class Font extends Graphic {
  constructor(options = {}) {
    super(options);
    /**
     * Set the font filtering mode, by default set to {@apilink ImageFiltering.Blended} regardless of the engine default smoothing
     *
     * If you have a pixel style font that may be a reason to switch this to {@apilink ImageFiltering.Pixel}
     */
    this.filtering = ImageFiltering.Blended;
    /**
     * Font quality determines the size of the underlying raster text, higher quality means less jagged edges.
     * If quality is set to 1, then just enough raster bitmap is generated to render the text.
     *
     * You can think of quality as how zoomed in to the text you can get before seeing jagged edges.
     *
     * (Default 2)
     */
    this.quality = 2;
    // Raster properties for fonts
    this.padding = 2;
    this.smoothing = false;
    this.lineWidth = 1;
    this.lineDash = [];
    this.color = Color.Black;
    this.family = "sans-serif";
    this.style = FontStyle.Normal;
    this.bold = false;
    this.unit = FontUnit.Px;
    this.textAlign = TextAlign.Left;
    this.baseAlign = BaseAlign.Top;
    this.direction = TextDirection.LeftToRight;
    /**
     * Font line height in pixels, default line height if unset
     */
    this.lineHeight = null;
    this.size = 10;
    this._textBounds = new BoundingBox();
    this.smoothing = options?.smoothing ?? this.smoothing;
    this.padding = options?.padding ?? this.padding;
    this.color = options?.color ?? this.color;
    this.strokeColor = options?.strokeColor ?? this.strokeColor;
    this.lineDash = options?.lineDash ?? this.lineDash;
    this.lineWidth = options?.lineWidth ?? this.lineWidth;
    this.filtering = options?.filtering ?? this.filtering;
    this.family = options?.family ?? this.family;
    this.style = options?.style ?? this.style;
    this.bold = options?.bold ?? this.bold;
    this.size = options?.size ?? this.size;
    this.unit = options?.unit ?? this.unit;
    this.textAlign = options?.textAlign ?? this.textAlign;
    this.baseAlign = options?.baseAlign ?? this.baseAlign;
    this.direction = options?.direction ?? this.direction;
    this.lineHeight = options?.lineHeight ?? this.lineHeight;
    this.quality = options?.quality ?? this.quality;
    if (options?.shadow) {
      this.shadow = {};
      this.shadow.blur = options.shadow.blur ?? this.shadow.blur;
      this.shadow.offset = options.shadow.offset ?? this.shadow.offset;
      this.shadow.color = options.shadow.color ?? this.shadow.color;
    }
    this._textMeasurement = new FontTextInstance(this, "", Color.Black);
  }
  get hashCode() {
    return combineHashes(
      hashString(this.fontString),
      +this.showDebug,
      hashString(this.textAlign),
      hashString(this.baseAlign),
      hashString(this.direction),
      +(this.lineHeight ?? 0),
      +(this.shadow?.blur ?? 0),
      +(this.shadow?.color?.hashCode ?? 0),
      +(this.shadow?.offset?.x ?? 0),
      +(this.shadow?.offset?.y ?? 0),
      +this.padding,
      +this.smoothing,
      +this.lineWidth,
      +this.lineDash.reduce((a, b) => a + b, 0),
      +(this.strokeColor?.hashCode ?? 0),
      this.color.hashCode
    );
  }
  clone() {
    return new Font({
      ...this.cloneGraphicOptions(),
      color: this.color?.clone(),
      strokeColor: this.strokeColor?.clone(),
      lineDash: this.lineDash ? [...this.lineDash] : void 0,
      lineWidth: this.lineWidth,
      smoothing: this.smoothing,
      padding: this.padding,
      filtering: this.filtering,
      lineHeight: this.lineHeight ?? void 0,
      quality: this.quality,
      size: this.size,
      unit: this.unit,
      family: this.family,
      style: this.style,
      bold: this.bold,
      textAlign: this.textAlign,
      baseAlign: this.baseAlign,
      direction: this.direction,
      shadow: this.shadow ? {
        blur: this.shadow.blur,
        offset: this.shadow.offset?.clone(),
        color: this.shadow.color?.clone()
      } : void 0
    });
  }
  get fontString() {
    return `${this.style} ${this.bold ? "bold" : ""} ${this.size}${this.unit} ${this.family}`;
  }
  get localBounds() {
    return this._textBounds;
  }
  _drawImage(_ex, _x, _y) {
  }
  _rotate(ex) {
    const origin = this.origin ?? this._textBounds.center;
    ex.translate(origin.x, origin.y);
    ex.rotate(this.rotation);
    ex.translate(-origin.x, -origin.y);
  }
  _flip(ex) {
    if (this.flipHorizontal) {
      ex.translate(this._textBounds.width / this.scale.x, 0);
      ex.scale(-1, 1);
    }
    if (this.flipVertical) {
      ex.translate(0, -this._textBounds.height / 2 / this.scale.y);
      ex.scale(1, -1);
    }
  }
  measureTextWithoutCache(text, maxWidth) {
    return this._textMeasurement.measureText(text, maxWidth);
  }
  /**
   * Returns a BoundingBox that is the total size of the text including multiple lines
   *
   * Does not include any padding or adjustment
   * @param text
   * @returns BoundingBox
   */
  measureText(text, maxWidth) {
    return FontCache.measureText(text, this, maxWidth);
  }
  _postDraw(ex) {
    ex.restore();
  }
  render(ex, text, colorOverride, x, y, maxWidth) {
    const textInstance = FontCache.getTextInstance(text, this, colorOverride);
    this._textBounds = textInstance.dimensions;
    this._preDraw(ex, x, y);
    textInstance.render(ex, x, y, maxWidth);
    this._postDraw(ex);
  }
}
export {
  Font
};

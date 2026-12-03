import { Graphic } from "./graphic.js";
import { Color } from "../color.js";
import { Font } from "./font.js";
class Text extends Graphic {
  constructor(options) {
    super(options);
    this._text = "";
    this._textWidth = 0;
    this._textHeight = 0;
    this.font = options.font ?? new Font();
    this.color = options.color ?? this.color;
    this.text = options.text;
    this.maxWidth = options.maxWidth;
  }
  clone() {
    return new Text({
      text: this.text.slice(),
      color: this.color?.clone(),
      font: this.font.clone(),
      maxWidth: this.maxWidth
    });
  }
  get text() {
    return this._text;
  }
  set text(value) {
    this._text = value;
    this._calculateDimension();
  }
  get font() {
    return this._font;
  }
  set font(font) {
    this._font = font;
  }
  get width() {
    if (this._textWidth === 0) {
      this._calculateDimension();
    }
    return this._textWidth * this.scale.x;
  }
  get height() {
    if (this._textHeight === 0) {
      this._calculateDimension();
    }
    return this._textHeight * this.scale.y;
  }
  _calculateDimension() {
    const { width, height } = this.font.measureText(this._text, this.maxWidth);
    this._textWidth = width;
    this._textHeight = height;
  }
  get localBounds() {
    return this.font.measureText(this._text, this.maxWidth).scale(this.scale);
  }
  _rotate(_ex) {
  }
  _flip(_ex) {
  }
  _preDraw(ex, x, y) {
    if (this.isStale || this.font.isStale) {
      this.font.flipHorizontal = this.flipHorizontal;
      this.font.flipVertical = this.flipVertical;
      this.font.rotation = this.rotation;
      this.font.origin = this.origin;
      this.font.opacity = this.opacity;
    }
    this.font.tint = this.tint;
    super._preDraw(ex, x, y);
  }
  _drawImage(ex, x, y) {
    let color = Color.Black;
    if (this.font instanceof Font) {
      color = this.color ?? this.font.color;
    }
    const { width, height } = this.font.measureText(this._text, this.maxWidth);
    this._textWidth = width;
    this._textHeight = height;
    this.font.render(ex, this._text, color, x, y, this.maxWidth);
    if (this.font.showDebug) {
      ex.debug.drawRect(x - width, y - height, width * 2, height * 2);
      if (this.maxWidth != null) {
        ex.debug.drawRect(x, y, this.maxWidth, this.height, {
          color: Color.Yellow
        });
      }
    }
  }
}
export {
  Text
};

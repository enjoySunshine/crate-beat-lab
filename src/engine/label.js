import { vec, Vector } from "./math/vector.js";
import { Text } from "./graphics/text.js";
import { GraphicsComponent } from "./graphics/index.js";
import { Font } from "./graphics/font.js";
import { Actor } from "./actor.js";
class Label extends Actor {
  /**
   * Build a new label
   * @param options
   */
  constructor(options) {
    super(options);
    this._font = new Font();
    this._text = new Text({ text: "", font: this._font });
    const { text, pos, x, y, spriteFont, font, color, maxWidth } = { text: "", ...options };
    this.pos = pos ?? (x && y ? vec(x, y) : this.pos);
    this.text = text ?? this.text;
    this.font = font ?? this.font;
    this.maxWidth = maxWidth ?? this.maxWidth;
    this.spriteFont = spriteFont ?? this.spriteFont;
    this._text.color = color ?? this.color;
    const gfx = this.get(GraphicsComponent);
    gfx.anchor = Vector.Zero;
    gfx.use(this._text);
  }
  set maxWidth(width) {
    this._text.maxWidth = width;
  }
  get maxWidth() {
    return this._text.maxWidth;
  }
  get font() {
    return this._font;
  }
  set font(newFont) {
    this._font = newFont;
    this._text.font = newFont;
  }
  /**
   * The text to draw.
   */
  get text() {
    return this._text.text;
  }
  set text(text) {
    this._text.text = text;
  }
  get color() {
    return this._text.color;
  }
  set color(color) {
    if (this._text) {
      this._text.color = color;
    }
  }
  get opacity() {
    return this.graphics.opacity;
  }
  set opacity(opacity) {
    this.graphics.opacity = opacity;
  }
  /**
   * The {@apilink SpriteFont} to use, if any. Overrides {@apilink Font | `font`} if present.
   */
  get spriteFont() {
    return this._spriteFont;
  }
  set spriteFont(sf) {
    if (sf) {
      this._spriteFont = sf;
      this._text.font = this._spriteFont;
    }
  }
  _initialize(engine) {
    super._initialize(engine);
  }
  /**
   * Returns the width of the text in the label (in pixels);
   */
  getTextWidth() {
    return this._text.width;
  }
}
export {
  Label
};

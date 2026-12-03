import { ImageSource } from "../image-source.js";
import { SpriteFont } from "../sprite-font.js";
import { SpriteSheet } from "../sprite-sheet.js";
import { BoundingBox } from "../../collision/bounding-box.js";
import { Vector as VectorClass } from "../../math/vector.js";
import debugFont2 from "../../_asset_stub.js";
import { Debug } from "../debug.js";
import { Color } from "../../color.js";
class DebugText {
  constructor() {
    /**
     * base64 font
     */
    this.fontSheet = debugFont2;
    this.size = 16;
    this.load();
  }
  get foregroundColor() {
    return Debug.config.settings.text.foreground;
  }
  get backgroundColor() {
    return Debug.config.settings.text.background;
  }
  get borderColor() {
    return Debug.config.settings.text.border;
  }
  load() {
    this._imageSource = new ImageSource(this.fontSheet);
    return this._imageSource.load().then(() => {
      this._spriteSheet = SpriteSheet.fromImageSource({
        image: this._imageSource,
        grid: {
          rows: 8,
          columns: 16,
          spriteWidth: 6 * 2 - 2,
          // hack to avoid sample bleed
          spriteHeight: 12 * 2
        },
        spacing: {
          // hack to avoid sample bleed
          originOffset: { x: 2, y: 0 },
          margin: { x: 2, y: 0 }
        }
      });
      this._spriteFont = new SpriteFont({
        alphabet: " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~?",
        caseInsensitive: false,
        spriteSheet: this._spriteSheet,
        spacing: 2
      });
    });
  }
  /**
   * Measures the pixel dimensions of `text` as it would be drawn by {@apilink DebugText.write},
   * accounting for the optional scale factor.
   * @param text   Text to measure
   * @param scale  Glyph scale factor, defaults to 1
   * @returns BoundingBox whose width/height are the rendered size in pixels (origin Zero)
   */
  measureText(text, scale = 1) {
    if (this._imageSource?.isLoaded && this._spriteFont) {
      const base = this._spriteFont.measureText(text);
      return BoundingBox.fromDimension(base.width * scale, base.height * scale, VectorClass.Zero);
    }
    return BoundingBox.fromDimension(text.length * 7 * scale, 12 * scale, VectorClass.Zero);
  }
  /**
   * Writes debug text using the built in sprint font
   * @param ctx
   * @param text
   * @param pos
   * @param foreground Optional foreground color override
   * @param background Optional background color override
   * @param scale Optional glyph scale factor, defaults to 1
   */
  write(ctx, text, pos, foreground, background, scale = 1) {
    if (this._imageSource.isLoaded) {
      const pos1 = ctx.getTransform().getPosition();
      ctx.save();
      ctx.resetTransform();
      ctx.z = Debug.config.settings.z.text;
      ctx.translate(pos1.x, pos1.y);
      if (scale !== 1) {
        ctx.scale(scale, scale);
      }
      const localPos = scale !== 1 ? pos.scale(1 / scale) : pos;
      const bounds = this._spriteFont.measureText(text);
      const color = foreground ?? this.foregroundColor ?? Color.Black;
      const bg = background ?? this.backgroundColor ?? Color.Transparent;
      ctx.save();
      ctx.z = Debug.config.settings.z.solid;
      ctx.drawRectangle(localPos, bounds.width, bounds.height, bg, this.borderColor ?? Color.Transparent, 1);
      ctx.restore();
      ctx.tint = color;
      this._spriteFont.render(ctx, text, null, localPos.x, localPos.y);
      ctx.restore();
    }
  }
}
export {
  DebugText
};

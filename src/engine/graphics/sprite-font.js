import { Vector } from "../math/vector.js";
import { Logger } from "../util/log.js";
import { Graphic } from "./graphic.js";
import { BoundingBox } from "../collision/bounding-box.js";
class SpriteFont extends Graphic {
  constructor(options) {
    super(options);
    this._text = "";
    this.alphabet = "";
    this.shadow = null;
    this.caseInsensitive = false;
    this.spacing = 0;
    this.lineHeight = null;
    this._logger = Logger.getInstance();
    const { alphabet, spriteSheet, caseInsensitive, spacing, shadow, lineHeight } = options;
    this.alphabet = alphabet;
    this.spriteSheet = spriteSheet;
    this.caseInsensitive = caseInsensitive ?? this.caseInsensitive;
    this.spacing = spacing ?? this.spacing;
    this.shadow = shadow ?? this.shadow;
    this.lineHeight = lineHeight ?? this.lineHeight;
  }
  _getCharacterSprites(text) {
    const results = [];
    const textToRender = this.caseInsensitive ? text.toLocaleLowerCase() : text;
    const alphabet = this.caseInsensitive ? this.alphabet.toLocaleLowerCase() : this.alphabet;
    for (let letterIndex = 0; letterIndex < textToRender.length; letterIndex++) {
      const letter = textToRender[letterIndex];
      let spriteIndex = alphabet.indexOf(letter);
      if (spriteIndex === -1) {
        spriteIndex = 0;
        this._logger.warnOnce(`SpriteFont - Cannot find letter '${letter}' in configured alphabet '${alphabet}'.`);
        this._logger.warnOnce("There maybe be more issues in the SpriteFont configuration. No additional warnings will be logged.");
      }
      const letterSprite = this.spriteSheet.sprites[spriteIndex];
      if (letterSprite) {
        results.push(letterSprite);
      } else {
        this._logger.warnOnce(`SpriteFont - Cannot find sprite for '${letter}' at index '${spriteIndex}' in configured SpriteSheet`);
        this._logger.warnOnce("There maybe be more issues in the SpriteFont configuration. No additional warnings will be logged.");
      }
    }
    return results;
  }
  measureText(text, maxWidth) {
    const lines = this._getLinesFromText(text, maxWidth);
    const maxWidthLine = lines.reduce((a, b) => {
      return a.length > b.length ? a : b;
    });
    const sprites = this._getCharacterSprites(maxWidthLine);
    let width = 0;
    let height = 0;
    for (const sprite of sprites) {
      width += sprite.width + this.spacing;
      height = Math.max(height, sprite.height);
    }
    return BoundingBox.fromDimension(width * this.scale.x, height * lines.length * this.scale.y, Vector.Zero);
  }
  _drawImage(ex, x, y, maxWidth) {
    let xCursor = 0;
    let yCursor = 0;
    let height = 0;
    const lines = this._getLinesFromText(this._text, maxWidth);
    for (const line of lines) {
      for (const sprite of this._getCharacterSprites(line)) {
        sprite.draw(ex, x + xCursor, y + yCursor);
        xCursor += sprite.width + this.spacing;
        height = Math.max(height, sprite.height);
      }
      xCursor = 0;
      yCursor += this.lineHeight ?? height;
    }
  }
  render(ex, text, _color, x, y, maxWidth) {
    this._text = text;
    const bounds = this.measureText(text, maxWidth);
    this.width = bounds.width;
    this.height = bounds.height;
    if (this.shadow) {
      ex.save();
      ex.translate(this.shadow.offset.x, this.shadow.offset.y);
      this._preDraw(ex, x, y);
      this._drawImage(ex, 0, 0, maxWidth);
      this._postDraw(ex);
      ex.restore();
    }
    this._preDraw(ex, x, y);
    this._drawImage(ex, 0, 0, maxWidth);
    this._postDraw(ex);
  }
  clone() {
    return new SpriteFont({
      alphabet: this.alphabet,
      spriteSheet: this.spriteSheet,
      spacing: this.spacing
    });
  }
  _getLinesFromText(text, maxWidth) {
    if (this._cachedText === text && this._cachedRenderWidth === maxWidth && this._cachedLines?.length) {
      return this._cachedLines;
    }
    const lines = text.split("\n");
    if (maxWidth == null) {
      return lines;
    }
    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      let newLine = "";
      if (this.measureText(line).width > maxWidth) {
        while (this.measureText(line).width > maxWidth) {
          newLine = line[line.length - 1] + newLine;
          line = line.slice(0, -1);
        }
        lines[i] = line;
        lines[i + 1] = newLine;
      }
    }
    this._cachedText = text;
    this._cachedLines = lines;
    this._cachedRenderWidth = maxWidth;
    return lines;
  }
}
export {
  SpriteFont
};

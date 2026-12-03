import { lerp, Random } from "./math/index.js";
class Color {
  /**
   * Creates a new instance of Color from an r, g, b, a
   * @param r  The red component of color (0-255)
   * @param g  The green component of color (0-255)
   * @param b  The blue component of color (0-255)
   * @param a  The alpha component of color (0-1.0)
   */
  constructor(r, g, b, a) {
    this.r = r;
    this.g = g;
    this.b = b;
    this.a = a != null ? a : 1;
  }
  get hashCode() {
    const r = Math.round(this.r) & 255;
    const g = Math.round(this.g) & 255;
    const b = Math.round(this.b) & 255;
    const a = Math.round(this.a * 255) & 255;
    let hash = 0;
    hash = (hash << 5) - hash + r;
    hash = (hash << 5) - hash + g;
    hash = (hash << 5) - hash + b;
    hash = (hash << 5) - hash + a;
    return hash | 0;
  }
  /**
   * Creates a new instance of Color from an r, g, b, a
   * @param r  The red component of color (0-255)
   * @param g  The green component of color (0-255)
   * @param b  The blue component of color (0-255)
   * @param a  The alpha component of color (0-1.0)
   */
  static fromRGB(r, g, b, a) {
    return new Color(r, g, b, a);
  }
  /**
   * Creates a new instance of Color from a rgb string
   * @param string  CSS color string of the form rgba(255, 255, 255, 1) or rgb(255, 255, 255)
   */
  static fromRGBString(string) {
    const rgbaRegEx = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*(\d+(?:\.\d+)?))?\)/i;
    let match = null;
    if (match = string.match(rgbaRegEx)) {
      const r = parseInt(match[1], 10);
      const g = parseInt(match[2], 10);
      const b = parseInt(match[3], 10);
      let a = 1;
      if (match[4]) {
        a = parseFloat(match[4]);
      }
      return new Color(r, g, b, a);
    } else {
      throw new Error("Invalid rgb/a string: " + string);
    }
  }
  /**
   * Creates a new instance of Color from a hex string
   * @param hex  CSS color string of the form #ffffff, the alpha component is optional
   */
  static fromHex(hex) {
    const hexRegEx = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})?$/i;
    let match = null;
    if (match = hex.match(hexRegEx)) {
      const r = parseInt(match[1], 16);
      const g = parseInt(match[2], 16);
      const b = parseInt(match[3], 16);
      let a = 1;
      if (match[4]) {
        a = parseInt(match[4], 16) / 255;
      }
      return new Color(r, g, b, a);
    } else {
      throw new Error("Invalid hex string: " + hex);
    }
  }
  /**
   * Creates a new instance of Color from hsla values
   * @param h  Hue is represented [0-1]
   * @param s  Saturation is represented [0-1]
   * @param l  Luminance is represented [0-1]
   * @param a  Alpha is represented [0-1]
   */
  static fromHSL(h, s, l, a = 1) {
    const temp = new HSLColor(h, s, l, a);
    return temp.toRGBA();
  }
  /**
   * Creates a new instance of Color from array of float components.
   * Missing components will be replaced with 0 for r, g, b, and 1 for a.
   * @param array  Array of [r, g, b, a] components
   */
  static fromFloatArray(array) {
    const components = [array[0] ?? 0, array[1] ?? 0, array[2] ?? 0].map((c) => Math.round(c * 255));
    return new Color(...components, array[3]);
  }
  /**
   * Lightens the current color by a specified amount
   * @param factor  The amount to lighten by [0-1]
   */
  lighten(factor = 0.1) {
    const temp = HSLColor.fromRGBA(this.r, this.g, this.b, this.a);
    temp.l += (1 - temp.l) * factor;
    return temp.toRGBA();
  }
  /**
   * Darkens the current color by a specified amount
   * @param factor  The amount to darken by [0-1]
   */
  darken(factor = 0.1) {
    const temp = HSLColor.fromRGBA(this.r, this.g, this.b, this.a);
    temp.l -= temp.l * factor;
    return temp.toRGBA();
  }
  /**
   * Saturates the current color by a specified amount
   * @param factor  The amount to saturate by [0-1]
   */
  saturate(factor = 0.1) {
    const temp = HSLColor.fromRGBA(this.r, this.g, this.b, this.a);
    temp.s += temp.s * factor;
    return temp.toRGBA();
  }
  /**
   * Desaturates the current color by a specified amount
   * @param factor  The amount to desaturate by [0-1]
   */
  desaturate(factor = 0.1) {
    const temp = HSLColor.fromRGBA(this.r, this.g, this.b, this.a);
    temp.s -= temp.s * factor;
    return temp.toRGBA();
  }
  /**
   * Multiplies a color by another, results in a darker color
   * @param color  The other color
   */
  multiply(color) {
    const newR = color.r / 255 * this.r / 255 * 255;
    const newG = color.g / 255 * this.g / 255 * 255;
    const newB = color.b / 255 * this.b / 255 * 255;
    const newA = color.a * this.a;
    return new Color(newR, newG, newB, newA);
  }
  /**
   * Screens a color by another, results in a lighter color
   * @param color  The other color
   */
  screen(color) {
    const r = 255 - (255 - this.r) * (255 - color.r) / 255;
    const g = 255 - (255 - this.g) * (255 - color.g) / 255;
    const b = 255 - (255 - this.b) * (255 - color.b) / 255;
    const a = 1 - (1 - this.a) * (1 - color.a);
    return new Color(r, g, b, a);
  }
  /**
   * Inverts the red, green, and blue channels of the current color, alpha is preserved
   * (consistent with CSS `invert()`, Unity, and other engines, an opaque color stays opaque)
   */
  invert() {
    return new Color(255 - this.r, 255 - this.g, 255 - this.b, this.a);
  }
  /**
   * Averages the current color with another
   * @param color  The other color
   */
  average(color) {
    const newR = (color.r + this.r) / 2;
    const newG = (color.g + this.g) / 2;
    const newB = (color.b + this.b) / 2;
    const newA = (color.a + this.a) / 2;
    return new Color(newR, newG, newB, newA);
  }
  /**
   * Returns true if all channels (r, g, b, a) of the two colors are exactly equal
   * @param color The other color
   */
  equals(color) {
    return this.r === color.r && this.g === color.g && this.b === color.b && this.a === color.a;
  }
  /**
   * Returns a CSS string representation of a color.
   * @param format Color representation, accepts: rgb, hsl, or hex
   */
  toString(format = "rgb") {
    switch (format) {
      case "rgb":
        return this.toRGBA();
      case "hsl":
        return this.toHSLA();
      case "hex":
        return this.toHex();
      default:
        throw new Error("Invalid Color format");
    }
  }
  /**
   * Returns Hex Value of a color component
   * @param c color component
   * @see https://stackoverflow.com/questions/5623838/rgb-to-hex-and-hex-to-rgb
   */
  _componentToHex(c) {
    const hex = Math.max(Math.min(Math.round(c), 255), 0).toString(16);
    return hex.length === 1 ? "0" + hex : hex;
  }
  /**
   * Return linear representation of a color component
   * @param c color component
   * @param scale color gamma, 2.2 recommended as standard
   */
  static _COMPONENT_TO_LINEAR(c, scale = 2.2) {
    return Math.pow(c, scale);
  }
  /**
   * Return color component from its linear representation
   * @param c color component
   * @param scale color gamma, 2.2 recommended as standard
   * @private
   */
  static _COMPONENT_FROM_LINEAR(c, scale = 2.2) {
    return Math.pow(c, 1 / scale);
  }
  /**
   * Return Hex representation of a color.
   */
  toHex() {
    let hexRepresentation = "#" + this._componentToHex(this.r) + this._componentToHex(this.g) + this._componentToHex(this.b);
    if (this.a !== 1) {
      hexRepresentation += this._componentToHex(this.a * 255);
    }
    return hexRepresentation;
  }
  /**
   * Return RGBA representation of a color.
   */
  toRGBA() {
    const result = String(this.r.toFixed(0)) + ", " + String(this.g.toFixed(0)) + ", " + String(this.b.toFixed(0));
    if (this.a !== void 0 && this.a !== null) {
      return "rgba(" + result + ", " + String(this.a) + ")";
    }
    return "rgb(" + result + ")";
  }
  /**
   * Return HSLA representation of a color.
   */
  toHSLA() {
    return HSLColor.fromRGBA(this.r, this.g, this.b, this.a).toString();
  }
  /**
   * Return float array representation of a color.
   * @param precision
   */
  toFloatArray(precision) {
    let components = [this.r / 255, this.g / 255, this.b / 255];
    if (precision) {
      components = components.map((c) => parseFloat(c.toFixed(precision)));
    }
    components.push(this.a);
    return components;
  }
  /**
   * Returns a CSS string representation of a color.
   */
  fillStyle() {
    return this.toString();
  }
  /**
   * Returns a clone of the current color.
   */
  clone(dest) {
    const result = dest || new Color(this.r, this.g, this.b, this.a);
    result.r = this.r;
    result.g = this.g;
    result.b = this.b;
    result.a = this.a;
    return result;
  }
  /**
   * Lerp between two colors different modes:
   * - hsl (default) - a compromise between speed and naturalness of the gradient, suitable for most cases;
   * - rgb - the fastest algorithm, but worse results for complex gradients;
   * - lrgb - the most realistic result, but slower than the others.
   */
  static lerp(colorA, colorB, t, colorSpace = "hsl") {
    switch (colorSpace) {
      case "hsl":
        return Color.lerpHSL(colorA, colorB, t);
      case "rgb":
        return Color.lerpRGB(colorA, colorB, t);
      case "lrgb":
        return Color.lerpLRGB(colorA, colorB, t);
    }
  }
  /**
   * Lerp between two colors using hsl as a compromise between speed and naturalness of the gradient
   */
  static lerpHSL(colorA, colorB, t) {
    const color1 = HSLColor.fromRGBA(colorA.r, colorA.g, colorA.b, colorA.a);
    const color2 = HSLColor.fromRGBA(colorB.r, colorB.g, colorB.b, colorB.a);
    const newColor = HSLColor.lerp(color1, color2, t);
    return newColor.toRGBA();
  }
  /**
   * Lerp between two colors using rgb for faster calculations
   */
  static lerpRGB(colorA, colorB, t) {
    return new Color(lerp(colorA.r, colorB.r, t), lerp(colorA.g, colorB.g, t), lerp(colorA.b, colorB.b, t), lerp(colorA.a, colorB.a, t));
  }
  /**
   * Lerp between two colors using lrgb for more realistic gradient
   */
  static lerpLRGB(colorA, colorB, t, gamma = 2.2) {
    const rA = Color._COMPONENT_TO_LINEAR(colorA.r, gamma);
    const gA = Color._COMPONENT_TO_LINEAR(colorA.g, gamma);
    const bA = Color._COMPONENT_TO_LINEAR(colorA.b, gamma);
    const rB = Color._COMPONENT_TO_LINEAR(colorB.r, gamma);
    const gB = Color._COMPONENT_TO_LINEAR(colorB.g, gamma);
    const bB = Color._COMPONENT_TO_LINEAR(colorB.b, gamma);
    const rL = lerp(rA, rB, t);
    const gL = lerp(gA, gB, t);
    const bL = lerp(bA, bB, t);
    return new Color(
      Color._COMPONENT_FROM_LINEAR(rL, gamma),
      Color._COMPONENT_FROM_LINEAR(gL, gamma),
      Color._COMPONENT_FROM_LINEAR(bL, gamma),
      lerp(colorA.a, colorB.a, t)
      // keeping alpha linear
    );
  }
  static random(rnd) {
    const rng = rnd ?? new Random();
    return new Color(rng.integer(0, 255), rng.integer(0, 255), rng.integer(0, 255));
  }
  /**
   * Black (#000000)
   */
  static get Black() {
    return Color.fromHex("#000000");
  }
  /**
   * White (#FFFFFF)
   */
  static get White() {
    return Color.fromHex("#FFFFFF");
  }
  /**
   * Gray (#808080)
   */
  static get Gray() {
    return Color.fromHex("#808080");
  }
  /**
   * Light gray (#D3D3D3)
   */
  static get LightGray() {
    return Color.fromHex("#D3D3D3");
  }
  /**
   * Dark gray (#A9A9A9)
   */
  static get DarkGray() {
    return Color.fromHex("#A9A9A9");
  }
  /**
   * Yellow (#FFFF00)
   */
  static get Yellow() {
    return Color.fromHex("#FFFF00");
  }
  /**
   * Orange (#FFA500)
   */
  static get Orange() {
    return Color.fromHex("#FFA500");
  }
  /**
   * Red (#FF0000)
   */
  static get Red() {
    return Color.fromHex("#FF0000");
  }
  /**
   * Vermilion (#FF5B31)
   */
  static get Vermilion() {
    return Color.fromHex("#FF5B31");
  }
  /**
   * Rose (#FF007F)
   */
  static get Rose() {
    return Color.fromHex("#FF007F");
  }
  /**
   * Pink (#FFC0CB)
   */
  static get Pink() {
    return Color.fromHex("#FFC0CB");
  }
  /**
   * Magenta (#FF00FF)
   */
  static get Magenta() {
    return Color.fromHex("#FF00FF");
  }
  /**
   * Violet (#7F00FF)
   */
  static get Violet() {
    return Color.fromHex("#7F00FF");
  }
  /**
   * Purple (#800080)
   */
  static get Purple() {
    return Color.fromHex("#800080");
  }
  /**
   * Blue (#0000FF)
   */
  static get Blue() {
    return Color.fromHex("#0000FF");
  }
  /**
   * Azure (#007FFF)
   */
  static get Azure() {
    return Color.fromHex("#007FFF");
  }
  /**
   * Cyan (#00FFFF)
   */
  static get Cyan() {
    return Color.fromHex("#00FFFF");
  }
  /**
   * Viridian (#59978F)
   */
  static get Viridian() {
    return Color.fromHex("#59978F");
  }
  /**
   * Teal (#008080)
   */
  static get Teal() {
    return Color.fromHex("#008080");
  }
  /**
   * Green (#00FF00)
   */
  static get Green() {
    return Color.fromHex("#00FF00");
  }
  /**
   * Chartreuse (#7FFF00)
   */
  static get Chartreuse() {
    return Color.fromHex("#7FFF00");
  }
  /**
   * Transparent (#FFFFFF00)
   */
  static get Transparent() {
    return Color.fromHex("#FFFFFF00");
  }
  /**
   * ExcaliburBlue (#176BAA)
   */
  static get ExcaliburBlue() {
    return Color.fromHex("#176BAA");
  }
  /**
   * Brown (#964B00)
   */
  static get Brown() {
    return Color.fromHex("#964B00");
  }
}
class HSLColor {
  constructor(h, s, l, a) {
    this.h = h;
    this.s = s;
    this.l = l;
    this.a = a;
  }
  static hue2rgb(p, q, t) {
    if (t < 0) {
      t += 1;
    }
    if (t > 1) {
      t -= 1;
    }
    if (t < 1 / 6) {
      return p + (q - p) * 6 * t;
    }
    if (t < 1 / 2) {
      return q;
    }
    if (t < 2 / 3) {
      return p + (q - p) * (2 / 3 - t) * 6;
    }
    return p;
  }
  static fromRGBA(r, g, b, a) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h, s;
    const l = (max + min) / 2;
    if (max === min) {
      h = s = 0;
    } else {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r:
          h = (g - b) / d + (g < b ? 6 : 0);
          break;
        case g:
          h = (b - r) / d + 2;
          break;
        case b:
          h = (r - g) / d + 4;
          break;
      }
      h /= 6;
    }
    return new HSLColor(h, s, l, a);
  }
  toRGBA() {
    let r, g, b;
    if (this.s === 0) {
      r = g = b = this.l;
    } else {
      const q = this.l < 0.5 ? this.l * (1 + this.s) : this.l + this.s - this.l * this.s;
      const p = 2 * this.l - q;
      r = HSLColor.hue2rgb(p, q, this.h + 1 / 3);
      g = HSLColor.hue2rgb(p, q, this.h);
      b = HSLColor.hue2rgb(p, q, this.h - 1 / 3);
    }
    return new Color(r * 255, g * 255, b * 255, this.a);
  }
  toString() {
    const h = Math.round(this.h * 360), s = Math.round(this.s * 100), l = Math.round(this.l * 100), a = this.a;
    return `hsla(${h}, ${s}%, ${l}%, ${a})`;
  }
  static lerp(a, b, t) {
    t = Math.max(0, Math.min(1, t));
    let hA = a.h;
    let hB = b.h;
    if (a.s === 0 || a.l === 0 || a.l === 1) {
      hA = hB;
    } else if (b.s === 0 || b.l === 0 || b.l === 1) {
      hB = hA;
    }
    let dh = hB - hA;
    if (dh > 0.5) {
      dh -= 1;
    } else if (dh < -0.5) {
      dh += 1;
    }
    const h = (hA + dh * t + 1) % 1;
    const s = a.s + (b.s - a.s) * t;
    const l = a.l + (b.l - a.l) * t;
    const alpha = a.a + (b.a - a.a) * t;
    return new HSLColor(h, s, l, alpha);
  }
}
export {
  Color
};

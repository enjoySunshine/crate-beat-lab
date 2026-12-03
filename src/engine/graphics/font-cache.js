import { Logger } from "../util/log.js";
import { FontTextInstance } from "./font-text-instance.js";
class FontCache {
  static {
    this.FONT_TIMEOUT = 500;
  }
  static {
    this._LOGGER = Logger.getInstance();
  }
  static {
    this._TEXT_USAGE = /* @__PURE__ */ new Map();
  }
  static {
    this._TEXT_CACHE = /* @__PURE__ */ new Map();
  }
  static {
    this._MEASURE_CACHE = /* @__PURE__ */ new Map();
  }
  static measureText(text, font, maxWidth) {
    const hash = FontTextInstance.getHashCode(font, text);
    if (FontCache._MEASURE_CACHE.has(hash)) {
      return FontCache._MEASURE_CACHE.get(hash);
    }
    FontCache._LOGGER.debug(`Font text measurement cache miss: text(${text}) font(${font.fontString}) hash(${hash})`);
    const measurement = font.measureTextWithoutCache(text, maxWidth);
    FontCache._MEASURE_CACHE.set(hash, measurement);
    return measurement;
  }
  static getTextInstance(text, font, color) {
    const hash = FontTextInstance.getHashCode(font, text, color);
    let textInstance = FontCache._TEXT_CACHE.get(hash);
    if (!textInstance) {
      textInstance = new FontTextInstance(font, text, color);
      FontCache._TEXT_CACHE.set(hash, textInstance);
      FontCache._LOGGER.debug(`Font text instance cache miss: text(${text}) font(${font.fontString}) hash(${hash})`);
    }
    FontCache._TEXT_USAGE.set(textInstance, performance.now());
    return textInstance;
  }
  static checkAndClearCache() {
    const deferred = [];
    const currentHashCodes = /* @__PURE__ */ new Set();
    for (const [textInstance, time] of FontCache._TEXT_USAGE.entries()) {
      if (time + FontCache.FONT_TIMEOUT < performance.now()) {
        FontCache._LOGGER.debug(`Text cache entry timed out ${textInstance.text}`);
        deferred.push(textInstance);
        textInstance.dispose();
      } else {
        const hash = textInstance.getHashCode(false);
        currentHashCodes.add(hash);
      }
    }
    deferred.forEach((t) => {
      FontCache._TEXT_USAGE.delete(t);
    });
    this._TEXT_CACHE.clear();
    for (const [textInstance] of this._TEXT_USAGE.entries()) {
      this._TEXT_CACHE.set(textInstance.getHashCode(), textInstance);
    }
    const newTextMeasurementCache = /* @__PURE__ */ new Map();
    for (const current of currentHashCodes) {
      if (FontCache._MEASURE_CACHE.has(current)) {
        newTextMeasurementCache.set(current, FontCache._MEASURE_CACHE.get(current));
      }
    }
    this._MEASURE_CACHE.clear();
    this._MEASURE_CACHE = newTextMeasurementCache;
  }
  static get cacheSize() {
    return FontCache._TEXT_USAGE.size;
  }
  /**
   * Force clear all cached text bitmaps
   */
  static clearCache() {
    for (const [textInstance] of FontCache._TEXT_USAGE.entries()) {
      textInstance.dispose();
    }
    FontCache._TEXT_USAGE.clear();
    FontCache._TEXT_CACHE.clear();
    FontCache._MEASURE_CACHE.clear();
  }
}
export {
  FontCache
};

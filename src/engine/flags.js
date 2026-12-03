class Flags {
  static {
    this._FROZEN = false;
  }
  static {
    this._FLAGS = {};
  }
  /**
   * Force excalibur to load the Canvas 2D graphics context fallback
   * @warning not all features of excalibur are supported in the Canvas 2D fallback
   */
  static useCanvasGraphicsContext() {
    Flags.enable("use-canvas-context");
  }
  /**
   * Freeze all flag modifications making them readonly
   */
  static freeze() {
    Flags._FROZEN = true;
  }
  /**
   * Resets internal flag state, not meant to be called by users. Only used for testing.
   *
   * Calling this in your game is UNSUPPORTED
   * @internal
   */
  static _reset() {
    Flags._FROZEN = false;
    Flags._FLAGS = {};
  }
  /**
   * Enable a specific feature flag by name. **Note: can only be set before {@apilink Engine} constructor time**
   * @param flagName
   */
  static enable(flagName) {
    if (this._FROZEN) {
      throw Error("Feature flags can only be enabled before Engine constructor time");
    }
    Flags._FLAGS[flagName] = true;
  }
  /**
   * Disable a specific feature flag by name. **Note: can only be set before {@apilink Engine} constructor time**
   * @param flagName
   */
  static disable(flagName) {
    if (this._FROZEN) {
      throw Error("Feature flags can only be disabled before Engine constructor time");
    }
    Flags._FLAGS[flagName] = false;
  }
  /**
   * Check if a flag is enabled. If the flag is disabled or does not exist `false` is returned
   * @param flagName
   */
  static isEnabled(flagName) {
    return !!Flags._FLAGS[flagName];
  }
  /**
   * Show a list of currently known flags
   */
  static show() {
    return Object.keys(Flags._FLAGS);
  }
}
export {
  Flags
};

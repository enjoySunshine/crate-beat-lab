class AudioContextFactory {
  static create() {
    if (!this._INSTANCE) {
      if (window.AudioContext || window.webkitAudioContext) {
        this._INSTANCE = new AudioContext();
      }
    }
    return this._INSTANCE;
  }
  /**
   * Return the current audio context time in millseconds
   */
  static currentTime() {
    return AudioContextFactory.create().currentTime * 1e3;
  }
}
export {
  AudioContextFactory
};

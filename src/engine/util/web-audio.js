import { AudioContextFactory } from "../resources/sound/audio-context.js";
import { Logger } from "./log.js";
function isLegacyWebAudioSource(source) {
  return !!source.playbackState;
}
class WebAudio {
  static {
    this._UNLOCKED = false;
  }
  /**
   * Play an empty sound to unlock Safari WebAudio context. Call this function
   * right after a user interaction event.
   * @source https://paulbakaus.com/tutorials/html5/web-audio-on-ios/
   */
  static unlock() {
    const promise = new Promise((resolve, reject) => {
      if (WebAudio._UNLOCKED || !AudioContextFactory.create()) {
        return resolve(true);
      }
      const unlockTimeoutTimer = setTimeout(() => {
        Logger.getInstance().warn("Excalibur was unable to unlock the audio context, audio probably will not play in this browser.");
        resolve(false);
      }, 200);
      const audioContext = AudioContextFactory.create();
      audioContext.resume().then(
        () => {
          const buffer = audioContext.createBuffer(1, 1, 22050);
          const source = audioContext.createBufferSource();
          let ended = false;
          source.buffer = buffer;
          source.connect(audioContext.destination);
          source.onended = () => ended = true;
          source.start(0);
          setTimeout(() => {
            if (isLegacyWebAudioSource(source)) {
              if (source.playbackState === source.PLAYING_STATE || source.playbackState === source.FINISHED_STATE) {
                WebAudio._UNLOCKED = true;
              }
            } else {
              if (audioContext.currentTime > 0 || ended) {
                WebAudio._UNLOCKED = true;
              }
            }
          }, 0);
          clearTimeout(unlockTimeoutTimer);
          resolve(true);
        },
        () => {
          reject();
        }
      );
    });
    return promise;
  }
  static get isUnlocked() {
    return this._UNLOCKED;
  }
}
export {
  WebAudio
};

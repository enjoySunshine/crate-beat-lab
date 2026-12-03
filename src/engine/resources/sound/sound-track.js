import { StateMachine } from "../../util/state-machine.js";
import { AudioContextFactory } from "./audio-context.js";
import { Future } from "../../util/future.js";
import { Logger } from "../../util/log.js";
import { clamp } from "../../math/util.js";
class SoundTrack {
  /**
   * @param _buffer       The decoded audio to play
   * @param _destination  The node this track is wired into (the owning Sound's output)
   * @param _onPlay       Optional hook that wires `source → destination`, see {@apilink AudioGraphBuilder}
   */
  constructor(_buffer, _destination, _onPlay) {
    this._buffer = _buffer;
    this._destination = _destination;
    this._onPlay = _onPlay;
    /**
     * Monotonically increasing id, older tracks have lower ids
     */
    this.id = SoundTrack._NEXT_ID++;
    this._audioContext = AudioContextFactory.create();
    this._gain = this._audioContext.createGain();
    this._source = null;
    this._playingFuture = new Future();
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    this._playStarted = () => {
    };
    /**
     * Buffer offset in milliseconds to start from on the next (re)start
     */
    this._offset = 0;
    /**
     * Audio context time (seconds) and buffer offset (milliseconds) at which the current source started
     */
    this._startedAt = 0;
    this._startOffset = 0;
    this._stateMachine = StateMachine.create({
      start: "STOPPED",
      states: {
        PLAYING: {
          onEnter: () => {
            const source = this._createSource();
            this._startOffset = this._offset;
            this._startedAt = Math.max(this._audioContext.currentTime, this.scheduledStartTime / 1e3);
            if (this.loop) {
              source.start(this.scheduledStartTime / 1e3, this._offset / 1e3);
            } else {
              source.start(this.scheduledStartTime / 1e3, this._offset / 1e3, this.duration / 1e3);
            }
          },
          onState: () => this._playStarted(),
          onExit: ({ to }) => {
            if (to === "PAUSED") {
              this._offset = this.getPlaybackPosition();
            }
            this._disconnectSource();
          },
          transitions: ["STOPPED", "PAUSED", "SEEK"]
        },
        PAUSED: {
          transitions: ["PLAYING", "STOPPED", "SEEK"]
        },
        SEEK: {
          onEnter: ({ eventData: position }) => {
            this._offset = position ?? 0;
          },
          transitions: ["*"]
        },
        STOPPED: {
          onEnter: () => {
            this._offset = 0;
            this._gain.disconnect();
            this._playingFuture.resolve(true);
          },
          transitions: ["PLAYING", "PAUSED", "SEEK"]
        }
      }
    });
    this._volume = 1;
    this._loop = false;
    this._playbackRate = 1;
    this._pitch = 0;
    /**
     * Audio context time in milliseconds at which the next (re)start is scheduled, 0 means immediately
     */
    this.scheduledStartTime = 0;
  }
  static {
    this._NEXT_ID = 0;
  }
  /**
   * Allocate and configure a fresh single-use buffer source and (re)wire the track into the graph
   */
  _createSource() {
    this._disconnectSource();
    this._gain.disconnect();
    const source = this._source = this._audioContext.createBufferSource();
    source.buffer = this._buffer;
    source.loop = this._loop;
    source.playbackRate.value = this._playbackRate;
    source.detune.value = this._pitch;
    source.connect(this._gain);
    if (this._onPlay) {
      try {
        this._onPlay({
          audioContext: this._audioContext,
          source: this._gain,
          bufferSource: source,
          destination: this._destination,
          track: this
        });
      } catch (e) {
        Logger.getInstance().error("Sound onPlay hook threw, falling back to the default audio graph", e);
        this._gain.connect(this._destination);
      }
    } else {
      this._gain.connect(this._destination);
    }
    source.onended = () => {
      if (this._source === source) {
        this._stateMachine.go("STOPPED");
      }
    };
    return source;
  }
  /**
   * Stop and disconnect the current single-use source, if any
   */
  _disconnectSource() {
    const source = this._source;
    if (!source) {
      return;
    }
    this._source = null;
    source.onended = null;
    source.stop();
    source.disconnect();
  }
  /**
   * Volume [0-1] of this track only, multiplied with {@apilink Sound.volume}. Default 1.
   */
  get volume() {
    return this._volume;
  }
  set volume(value) {
    this._volume = clamp(value, 0, 1);
    const gain = this._gain.gain;
    if (this.isPlaying && gain.setTargetAtTime) {
      gain.setTargetAtTime(this._volume, this._audioContext.currentTime, 0.1);
    } else {
      gain.value = this._volume;
    }
  }
  /**
   * Loop infinitely, when changed the live source is updated
   */
  get loop() {
    return this._loop;
  }
  set loop(value) {
    this._loop = value;
    if (this._source) {
      this._source.loop = value;
    }
  }
  /**
   * Playback speed multiplier, default 1
   */
  get playbackRate() {
    return this._playbackRate;
  }
  set playbackRate(playbackRate) {
    this._playbackRate = playbackRate;
    if (this._source) {
      this._source.playbackRate.value = playbackRate;
    }
  }
  /**
   * Pitch shift in cents (a semitone is 100 cents), default 0. Backed by
   * {@apilink AudioBufferSourceNode.detune} and composes with {@apilink SoundTrack.playbackRate}.
   * Note: detune also changes playback speed, this is a Web Audio limitation.
   */
  get pitch() {
    return this._pitch;
  }
  set pitch(pitch) {
    this._pitch = pitch;
    if (this._source) {
      this._source.detune.value = pitch;
    }
  }
  /**
   * The duration in milliseconds this track plays for, or the buffer's total duration when unset.
   *
   * Note: the duration starts from the seeked position, seeking a 10 second clip to 5000 and
   * setting a duration of 2000 plays seconds 5-7.
   */
  get duration() {
    return this._duration ?? this.getTotalPlaybackDuration();
  }
  /**
   * Set the duration in milliseconds this track plays for
   */
  set duration(duration) {
    this._duration = duration;
  }
  /**
   * Resolves when the track completes or is stopped
   */
  get done() {
    return this._playingFuture.promise;
  }
  get isPlaying() {
    return this._stateMachine.in("PLAYING");
  }
  get isPaused() {
    return this._stateMachine.in("PAUSED") || this._stateMachine.in("SEEK");
  }
  get isStopped() {
    return this._stateMachine.in("STOPPED");
  }
  /**
   * Start or resume playback, resolves when the track stops or completes
   */
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  play(playStarted = () => {
  }) {
    this._playStarted = playStarted;
    this._stateMachine.go("PLAYING");
    return this._playingFuture.promise;
  }
  pause() {
    this._stateMachine.go("PAUSED");
  }
  stop() {
    this._stateMachine.go("STOPPED");
  }
  /**
   * Move to a position in milliseconds, the track is paused until the next play()
   */
  seek(position) {
    this._stateMachine.go("SEEK", position);
  }
  /**
   * Total duration of the buffer in milliseconds
   */
  getTotalPlaybackDuration() {
    return this._buffer.duration * 1e3;
  }
  /**
   * Current position in the buffer in milliseconds
   */
  getPlaybackPosition() {
    if (!this.isPlaying) {
      return this._offset;
    }
    const effectiveRate = this._playbackRate * Math.pow(2, this._pitch / 1200);
    const elapsed = Math.max(0, this._audioContext.currentTime - this._startedAt);
    let position = this._startOffset + elapsed * 1e3 * effectiveRate;
    const total = this.getTotalPlaybackDuration();
    if (this._loop && total > 0) {
      position %= total;
    }
    return position;
  }
}
export {
  SoundTrack
};

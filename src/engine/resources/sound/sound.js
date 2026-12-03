import { Resource } from "../resource.js";
import { SoundTrack } from "./sound-track.js";
import { AudioContextFactory } from "./audio-context.js";
import { NativeSoundEvent, NativeSoundProcessedEvent } from "../../events/media-events.js";
import { Logger } from "../../util/log.js";
import { EventEmitter } from "../../event-emitter.js";
import { clamp } from "../../math/util.js";
const SoundEvents = {
  VolumeChange: "volumechange",
  Processed: "processed",
  Pause: "pause",
  Stop: "stop",
  PlaybackEnd: "playbackend",
  Resume: "resume",
  PlaybackStart: "playbackstart"
};
function isSoundOptions(x) {
  return !!x[0]?.paths;
}
function basenameWithoutExt(path) {
  const segments = path.split("/");
  let name = segments[segments.length - 1];
  if (name === "") {
    name = path;
  }
  name = name.split("?")[0].split("#")[0];
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
}
class Sound {
  constructor(...pathsOrSoundOption) {
    this.events = new EventEmitter();
    this.logger = Logger.getInstance();
    this._loop = false;
    this._volume = 1;
    this._isStopped = false;
    this._tracks = [];
    this._wasPlayingOnHidden = false;
    this._playbackRate = 1;
    this._pitch = 0;
    this.maxConcurrentTracks = Infinity;
    this.voiceStealing = false;
    this._audioContext = AudioContextFactory.create();
    let options;
    if (isSoundOptions(pathsOrSoundOption)) {
      options = pathsOrSoundOption[0];
    } else {
      options = {
        paths: pathsOrSoundOption
      };
    }
    this._resource = new Resource("", "arraybuffer");
    const { volume, position, playbackRate, loop, bustCache, duration, pitch, maxConcurrentTracks, voiceStealing, onPlay, name } = options;
    this.volume = volume ?? this.volume;
    this.playbackRate = playbackRate ?? this.playbackRate;
    this.loop = loop ?? this.loop;
    this.duration = duration ?? this.duration;
    this.bustCache = bustCache ?? this.bustCache;
    this.position = position ?? this.position;
    this._pitch = pitch ?? this._pitch;
    this.maxConcurrentTracks = maxConcurrentTracks ?? this.maxConcurrentTracks;
    this.voiceStealing = voiceStealing ?? this.voiceStealing;
    this.onPlay = onPlay;
    for (const path of options.paths) {
      if (Sound.canPlayFile(path)) {
        this.path = path;
        break;
      }
    }
    if (!this.path && options.paths.length > 0) {
      this.logger.warn("This browser does not support any of the audio files specified:", options.paths.join(", "));
      this.logger.warn("Attempting to use", options.paths[0]);
      this.path = options.paths[0];
    }
    this.path ??= "";
    this.name = name ?? basenameWithoutExt(this.path);
  }
  /**
   * Indicates whether the clip should loop when complete
   * @param value  Set the looping flag
   */
  set loop(value) {
    this._loop = value;
    for (const track of this._tracks) {
      track.loop = this._loop;
    }
    this.logger.debug("Set loop for all instances of sound", this.path, "to", this._loop);
  }
  get loop() {
    return this._loop;
  }
  /**
   * Volume [0-1] applied to every track of this sound, ramped smoothly while playing
   */
  set volume(value) {
    value = clamp(value, 0, 1);
    this._volume = value;
    if (this._output) {
      const gain = this._output.gain;
      if (this.isPlaying && gain.setTargetAtTime) {
        gain.setTargetAtTime(value, this._audioContext.currentTime, 0.1);
      } else {
        gain.value = value;
      }
    }
    this.events.emit("volumechange", new NativeSoundEvent(this));
    this.logger.debug("Set volume for all instances of sound", this.path, "to", this._volume);
  }
  get volume() {
    return this._volume;
  }
  /**
   * Get the duration in milliseconds that this audio should play. If unset the total natural playback duration will be used.
   */
  get duration() {
    return this._duration;
  }
  /**
   * Set the duration in milliseconds that this audio should play. If unset the total natural playback duration will be used.
   *
   * Note: if you seek to a specific point the duration will start from that point, for example
   *
   * If you have a 10 second clip, seek to 5000, then set the duration to 2000, it will play the clip from 5-7 seconds.
   */
  set duration(duration) {
    this._duration = duration;
  }
  /**
   * Return array of Current {@apilink SoundTrack} instances playing or being paused
   */
  get instances() {
    return this._tracks;
  }
  get path() {
    return this._resource.path;
  }
  set path(val) {
    this._resource.path = val;
  }
  /**
   * Should excalibur add a cache busting querystring? By default false.
   * Must be set before loading
   */
  get bustCache() {
    return this._resource.bustCache;
  }
  set bustCache(val) {
    this._resource.bustCache = val;
  }
  /**
   * Whether or not the browser can play this file as HTML5 Audio
   */
  static canPlayFile(file) {
    try {
      const a = new Audio();
      const filetype = /.*\.([A-Za-z0-9]+)(?=[?#]|$)/;
      const type = file.match(filetype)[1];
      if (a.canPlayType("audio/" + type)) {
        return true;
      } else {
        return false;
      }
    } catch (e) {
      Logger.getInstance().warn("Cannot determine audio support, assuming no support for the Audio Tag", e);
      return false;
    }
  }
  static canPlayMime(mime) {
    try {
      const a = new Audio();
      const mimeMatch = /.*audio\/([A-Za-z0-9]+);?/;
      const extractedMime = mime.match(mimeMatch)[1];
      if (a.canPlayType(`audio/${extractedMime}`)) {
        return true;
      } else {
        return false;
      }
    } catch (e) {
      Logger.getInstance().warn("Cannot determine audio support via blob mime type.", e);
      return false;
    }
  }
  /**
   * Pitch shift in cents (semitones are 100 cents). Default 0 (no change).
   * Backed by {@apilink AudioBufferSourceNode.detune}; composes with
   * {@apilink Sound.playbackRate}. Note: changing pitch also affects playback
   * speed (this is a Web Audio limitation).
   */
  get pitch() {
    return this._pitch;
  }
  set pitch(pitch) {
    this._pitch = pitch;
    for (const track of this._tracks) {
      track.pitch = this._pitch;
    }
  }
  get isLoaded() {
    return !!this.data;
  }
  async load() {
    if (this.data) {
      return this.data;
    }
    const arraybuffer = await this._resource.load();
    const audiobuffer = await this.decodeAudio(arraybuffer);
    this._duration = this._duration ?? (audiobuffer ? audiobuffer.duration * 1e3 : void 0);
    this.events.emit("processed", new NativeSoundProcessedEvent(this, audiobuffer));
    return this.data = audiobuffer;
  }
  async decodeAudio(data) {
    try {
      return await this._audioContext.decodeAudioData(data.slice(0));
    } catch (e) {
      this.logger.error(
        "Unable to decode  this browser may not fully support this format, or the file may be corrupt, if this is an mp3 try removing id3 tags and album art from the file."
      );
      return await Promise.reject();
    }
  }
  wireEngine(engine) {
    if (engine && this._engine !== engine) {
      this._engine = engine;
      this._engine.on("hidden", () => {
        if (engine.pauseAudioWhenHidden && this.isPlaying) {
          this._wasPlayingOnHidden = true;
          this.pause();
        }
      });
      this._engine.on("visible", () => {
        if (engine.pauseAudioWhenHidden && this._wasPlayingOnHidden) {
          this.resume();
          this._wasPlayingOnHidden = false;
        }
      });
      this._engine.on("start", () => {
        this._isStopped = false;
      });
      this._engine.on("stop", () => {
        this.stop();
        this._isStopped = true;
      });
    }
  }
  /**
   * Returns how many tracks of the sound currently exist (playing or paused)
   */
  instanceCount() {
    return this._tracks.length;
  }
  /**
   * Returns how many tracks of the sound are currently playing
   */
  playingCount() {
    let count = 0;
    for (const track of this._tracks) {
      if (track.isPlaying) {
        count++;
      }
    }
    return count;
  }
  /**
   * Whether or not the sound is playing right now
   */
  get isPlaying() {
    return this._tracks.some((t) => t.isPlaying);
  }
  get isPaused() {
    return this._tracks.some((t) => t.isPaused);
  }
  get isStopped() {
    return this._tracks.some((t) => t.isStopped);
  }
  /**
   * Play a new track of this sound, returns a promise that resolves when that track is done
   * playing (false if the play was dropped, e.g. by {@apilink Sound.maxConcurrentTracks}).
   *
   * Options apply to this track only and never change the Sound's own configuration:
   *
   * ```typescript
   * sound.play();                                   // the sound as configured
   * sound.play({ volume: 0.3, pitch: -200 });       // quieter and lower, this time only
   * sound.play({ position: 2, duration: 1 });       // one second starting two seconds in
   * ```
   *
   * To continue paused tracks use {@apilink Sound.resume}, to get a handle on the track
   * use {@apilink Sound.start}.
   */
  play(options) {
    const track = this.start(options);
    return track ? track.done : Promise.resolve(false);
  }
  _makeRoom(playing, max, voiceStealing) {
    if (playing < max) {
      return true;
    }
    if (!voiceStealing) {
      return false;
    }
    let oldest = null;
    for (const track of this.instances) {
      if (track.isPlaying && (!oldest || track.id < oldest.id)) {
        oldest = track;
      }
    }
    oldest?.stop();
    return playing - 1 < max;
  }
  /**
   * Like {@apilink Sound.play} but returns the {@apilink SoundTrack} synchronously so it can be
   * stopped, seeked or adjusted while it plays. Returns `null` if the play was dropped.
   *
   * ```typescript
   * const footstep = sound.start({ volume: 0.5 });
   * footstep?.stop();
   * await footstep?.done;
   * ```
   */
  start(options) {
    if (!this.isLoaded) {
      this.logger.warn("Cannot start playing. Resource", this.path, "is not loaded yet");
      return null;
    }
    if (this._isStopped) {
      this.logger.warn("Cannot start playing. Engine is in a stopped state.");
      return null;
    }
    if (!this._makeRoom(this.playingCount(), this.maxConcurrentTracks, this.voiceStealing)) {
      this.logger.warnOnce(`Sound "${this.name}" has reached maxConcurrentTracks (${this.maxConcurrentTracks}); dropping play.`);
      return null;
    }
    const overrides = options ?? {};
    const track = this._createTrack(overrides);
    track.scheduledStartTime = overrides.scheduledStartTime ?? 0;
    const position = overrides.position ?? this.position;
    if (position) {
      track.seek(position);
    }
    void track.play(() => {
      this.events.emit("playbackstart", new NativeSoundEvent(this, track));
      this.logger.debug("Playing new instance for sound", this.path);
    }).then(() => {
      this.events.emit("playbackend", new NativeSoundEvent(this, track));
      this._removeTrack(track);
    });
    return track;
  }
  /**
   * Resume every paused (or seeked) track, resolves when they are done playing.
   * Resolves `false` immediately if nothing was paused.
   */
  async resume() {
    const resumed = [];
    for (const track of this._tracks) {
      if (!track.isPaused) {
        continue;
      }
      resumed.push(
        track.play().then((complete) => {
          this._removeTrack(track);
          return complete;
        })
      );
    }
    if (resumed.length === 0) {
      return false;
    }
    this.events.emit("resume", new NativeSoundEvent(this));
    this.logger.debug("Resuming paused instances for sound", this.path, this._tracks);
    await Promise.all(resumed);
    return true;
  }
  /**
   * Stop the sound, and do not rewind
   */
  pause() {
    if (!this.isPlaying) {
      return;
    }
    for (const track of this._tracks) {
      track.pause();
    }
    this.events.emit("pause", new NativeSoundEvent(this));
    this.logger.debug("Paused all instances of sound", this.path);
  }
  /**
   * Stop the sound if it is currently playing and rewind the track. If the sound is not playing, rewinds the track.
   */
  stop() {
    for (const track of this._tracks) {
      track.stop();
    }
    this.events.emit("stop", new NativeSoundEvent(this));
    this._tracks.length = 0;
    this.logger.debug("Stopped all instances of sound", this.path);
  }
  get playbackRate() {
    return this._playbackRate;
  }
  set playbackRate(playbackRate) {
    this._playbackRate = playbackRate;
    this._tracks.forEach((t) => {
      t.playbackRate = this._playbackRate;
    });
  }
  /**
   * Seek a track to a position in milliseconds, the track is paused until the next {@apilink Sound.resume}.
   *
   * If no track exists one is created so that `seek(); resume()` starts from the position.
   */
  seek(position, trackId = 0) {
    if (this._tracks.length === 0) {
      this._createTrack();
    }
    this._tracks[trackId]?.seek(position);
  }
  /**
   * Return the total duration of the loaded audio clip in milliseconds
   */
  getTotalPlaybackDuration() {
    if (!this.isLoaded) {
      this.logger.warnOnce(
        `Sound from ${this.path} is not loaded, cannot return total playback duration.Did you forget to add Sound to a loader? https://excaliburjs.com/docs/loaders/`
      );
      return 0;
    }
    return this.data.duration * 1e3;
  }
  /**
   * Return the current playback time of the playing track in milliseconds from the start.
   *
   * Optionally specify the track to query if multiple are playing at once.
   * @param trackId
   */
  getPlaybackPosition(trackId = 0) {
    return this._tracks[trackId]?.getPlaybackPosition() ?? 0;
  }
  /**
   * Get Id of provided {@apilink SoundTrack} in current trackList
   * @param track {@apilink SoundTrack} which Id is to be given
   */
  getTrackId(track) {
    return this._tracks.indexOf(track);
  }
  _removeTrack(track) {
    const trackId = this._tracks.indexOf(track);
    if (trackId !== -1) {
      this._tracks.splice(trackId, 1);
    }
  }
  /**
   * The {@apilink GainNode} every track of this sound is mixed into, carrying {@apilink Sound.volume}.
   * Connected straight to the audio context destination until a {@apilink SoundManager} re-routes it
   * through its mixer graph.
   */
  get output() {
    if (!this._output) {
      this._output = this._audioContext.createGain();
      this._output.gain.value = this._volume;
      this._output.connect(this._audioContext.destination);
    }
    return this._output;
  }
  /**
   * Snapshot the sound's configuration, overlaid with per-play overrides, into a new track
   */
  _createTrack(overrides = {}) {
    const track = new SoundTrack(this.data, this.output, overrides.onPlay ?? this.onPlay);
    track.volume = overrides.volume ?? 1;
    track.loop = overrides.loop ?? this._loop;
    track.duration = overrides.duration ?? this._duration;
    track.playbackRate = overrides.playbackRate ?? this._playbackRate;
    track.pitch = overrides.pitch ?? this._pitch;
    this._tracks.push(track);
    return track;
  }
  emit(eventName, event) {
    this.events.emit(eventName, event);
  }
  on(eventName, handler) {
    return this.events.on(eventName, handler);
  }
  once(eventName, handler) {
    return this.events.once(eventName, handler);
  }
  off(eventName, handler) {
    this.events.off(eventName, handler);
  }
  static async fromBlob(blob) {
    if (!Sound.canPlayMime(blob.type)) {
      Logger.getInstance().warn("Blob mime type is unsupported.");
    }
    const sound = new Sound();
    const arrayBuffer = await blob.arrayBuffer();
    const decodedBuffer = await AudioContextFactory.create().decodeAudioData(arrayBuffer);
    sound.data = decodedBuffer;
    sound._duration = decodedBuffer.duration * 1e3;
    return sound;
  }
}
export {
  Sound,
  SoundEvents
};

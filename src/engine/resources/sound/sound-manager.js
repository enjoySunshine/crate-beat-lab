import { clamp } from "../../math/index.js";
import { Logger } from "../../util/log.js";
import { Sound } from "./sound.js";
import { AudioContextFactory } from "./audio-context.js";
function connectBus(input, output, audioContext, onConnect) {
  if (!onConnect) {
    input.connect(output);
    return;
  }
  try {
    onConnect({ audioContext, input, output });
  } catch (e) {
    Logger.getInstance().error("SoundManager onConnect hook threw, falling back to the default audio graph", e);
    input.connect(output);
  }
}
function setGain(gain, value, audioContext) {
  if (gain.setTargetAtTime) {
    gain.setTargetAtTime(value, audioContext.currentTime, 0.02);
  } else {
    gain.value = value;
  }
}
class SoundChannel {
  constructor(name, audioContext, master, options) {
    this.name = name;
    this.audioContext = audioContext;
    /**
     * Maximum number of simultaneously playing tracks in this channel, default Infinity
     */
    this.maxConcurrentTracks = Infinity;
    /**
     * What happens when a `maxConcurrentTracks` cap
     * *`false` (default) drops the new play
     * *`true` stops the oldest playing track in that scope to make room for it.
     */
    this.voiceStealing = false;
    this._sounds = [];
    this._volume = 1;
    this._muted = false;
    this.input = audioContext.createGain();
    this.output = audioContext.createGain();
    this.output.connect(master);
    connectBus(this.input, this.output, audioContext, options?.onConnect);
    this.maxConcurrentTracks = options?.maxConcurrentTracks ?? Infinity;
    if (options?.volume !== void 0) {
      this._volume = clamp(options.volume, 0, 1);
      this.output.gain.value = this._volume;
    }
    this.voiceStealing = options?.voiceStealing ?? this.voiceStealing;
  }
  /**
   * Sounds currently routed through this channel
   */
  get sounds() {
    return this._sounds;
  }
  /**
   * Number of currently-playing tracks across the channel's sounds
   */
  playingCount() {
    let count = 0;
    for (const sound of this._sounds) {
      count += sound.playingCount();
    }
    return count;
  }
  /**
   * Channel volume [0-1], default 1
   */
  get volume() {
    return this._volume;
  }
  set volume(volume) {
    this._volume = clamp(volume, 0, 1);
    this._apply();
  }
  get muted() {
    return this._muted;
  }
  /**
   * Global mute, mutes all sounds managed by the SoundManager by muting the master output node
   */
  mute() {
    this._muted = true;
    this._apply();
  }
  /**
   *
   * Global unmute, unmutes all sounds managed by the SoundManager by setting the gain on the master output node to SoundManager.volume.
   * **Warning** Does not unmute specifically muted channels
   */
  unmute() {
    this._muted = false;
    this._apply();
  }
  toggle() {
    this._muted = !this._muted;
    this._apply();
  }
  _apply() {
    setGain(this.output.gain, this._muted ? 0 : this._volume, this.audioContext);
  }
  /**
   * @internal
   */
  _add(sound) {
    if (!this._sounds.includes(sound)) {
      this._sounds.push(sound);
    }
  }
  /**
   * @internal
   */
  _remove(sound) {
    const index = this._sounds.indexOf(sound);
    if (index !== -1) {
      this._sounds.splice(index, 1);
    }
  }
}
class ChannelCollection {
  constructor(soundManager) {
    this.soundManager = soundManager;
  }
  /**
   * Get the {@apilink SoundChannel} for direct access to its volume, mute and audio nodes
   */
  get(name) {
    return this.soundManager.getChannel(name);
  }
  /**
   * Stop every sound in the channel
   */
  stop(name) {
    for (const sound of this.soundManager.getChannel(name).sounds) {
      sound.stop();
    }
  }
  /**
   * Set the channel volume [0-1]
   */
  setVolume(name, volume = 1) {
    this.soundManager.getChannel(name).volume = volume;
  }
  getVolume(name) {
    return this.soundManager.getChannel(name).volume;
  }
  /**
   * Play every sound in the channel, resolves to true if every sound played, false if any was
   * dropped by a concurrency cap.
   */
  play(name, options) {
    const playing = [];
    for (const sound of this.soundManager.getChannel(name).sounds) {
      playing.push(this.soundManager.play(sound, options));
    }
    return Promise.all(playing).then((results) => results.every((r) => r));
  }
  mute(name) {
    this.soundManager.getChannel(name).mute();
  }
  unmute(name) {
    this.soundManager.getChannel(name).unmute();
  }
  toggle(name) {
    this.soundManager.getChannel(name).toggle();
  }
  isMuted(name) {
    return this.soundManager.getChannel(name).muted;
  }
}
class SoundManager {
  constructor(options) {
    this._audioContext = AudioContextFactory.create();
    /**
     * Stop the oldest playing track to make room when a cap is reached instead of dropping the new play
     */
    this.voiceStealing = false;
    this._sounds = /* @__PURE__ */ new Map();
    this._names = /* @__PURE__ */ new Map();
    this._mix = /* @__PURE__ */ new Map();
    this._soundChannel = /* @__PURE__ */ new Map();
    this._channels = /* @__PURE__ */ new Map();
    this._logger = Logger.getInstance();
    this._volume = 1;
    this._muted = false;
    /**
     * Maximum number of simultaneously playing tracks across ALL managed sounds.
     * Default is `Infinity` (unbounded). When the cap is reached, new `play()`
     * calls are dropped.
     */
    this.maxConcurrentTracks = Infinity;
    this.input = this._audioContext.createGain();
    this.output = this._audioContext.createGain();
    this.output.connect(this._audioContext.destination);
    connectBus(this.input, this.output, this._audioContext, options.onConnect);
    this.volume = options.volume ?? 1;
    this.maxConcurrentTracks = options.maxConcurrentTracks ?? Infinity;
    this.voiceStealing = options.voiceStealing ?? false;
    this.channel = new ChannelCollection(this);
    for (const channel of options.channels ?? []) {
      if (typeof channel === "string") {
        this.getChannel(channel);
      } else {
        const { name, ...channelOptions } = channel;
        this._channels.set(name, new SoundChannel(name, this._audioContext, this.input, channelOptions));
      }
    }
    if (Array.isArray(options.sounds)) {
      for (const s of options.sounds) {
        this.track(s);
      }
    }
  }
  /**
   * Master volume [0-1], default 1
   */
  get volume() {
    return this._volume;
  }
  set volume(volume) {
    this._volume = clamp(volume, 0, 1);
    setGain(this.output.gain, this._muted ? 0 : this._volume, this._audioContext);
  }
  /**
   * Whether the master output is muted
   */
  get muted() {
    return this._muted;
  }
  /**
   * Load every managed sound
   */
  async load() {
    return this.data = await Promise.all(this.getSounds().map((s) => s.load()));
  }
  get isLoaded() {
    return this.getSounds().every((s) => s.isLoaded);
  }
  /**
   * Wire every managed sound (including ones tracked later) to the engine so
   * they pause when hidden and stop with it. Called by the {@apilink Loader}.
   */
  wireEngine(engine) {
    this._engine = engine;
    for (const sound of this._names.keys()) {
      sound.wireEngine(engine);
    }
  }
  /**
   * Total number of currently-playing tracks across all managed sounds
   */
  playingCount() {
    let count = 0;
    for (const sound of this._names.keys()) {
      count += sound.playingCount();
    }
    return count;
  }
  getSounds() {
    return Array.from(this._names.keys());
  }
  /**
   * Get a {@apilink SoundChannel}, creating it on first use
   */
  getChannel(name) {
    let channel = this._channels.get(name);
    if (!channel) {
      this._channels.set(name, channel = new SoundChannel(name, this._audioContext, this.input));
    }
    return channel;
  }
  getChannels() {
    return Array.from(this._channels.values());
  }
  getSoundsForChannel(channel) {
    return this._channels.get(channel)?.sounds ?? [];
  }
  setChannel(nameOrSound, channel) {
    const sound = this._resolve(nameOrSound);
    const mix = sound && this._mix.get(sound);
    if (!sound || !mix) {
      return;
    }
    this._soundChannel.get(sound)?._remove(sound);
    this._soundChannel.delete(sound);
    mix.gain.disconnect();
    if (channel === null) {
      mix.gain.connect(this.input);
    } else {
      const soundChannel = this.getChannel(channel);
      soundChannel._add(sound);
      this._soundChannel.set(sound, soundChannel);
      mix.gain.connect(soundChannel.input);
    }
  }
  isMuted(nameOrSound) {
    const sound = this._resolve(nameOrSound);
    if (!sound) {
      return false;
    }
    return this._muted || !!this._mix.get(sound)?.muted || !!this._soundChannel.get(sound)?.muted;
  }
  /**
   * Resolve a registered name or a bare {@apilink Sound} to the sound. A bare
   * Sound resolves by identity (not by its own name) so aliases registered via
   * `track('gold', coin)` work, and an untracked Sound resolves to itself.
   */
  _resolve(nameOrSound) {
    return nameOrSound instanceof Sound ? nameOrSound : this._sounds.get(nameOrSound) ?? null;
  }
  play(nameOrSound, options) {
    const track = this.start(nameOrSound, options);
    return track ? track.done : Promise.resolve(false);
  }
  start(nameOrSound, options) {
    const sound = this._resolve(nameOrSound);
    if (!sound) {
      return null;
    }
    const channel = this._soundChannel.get(sound);
    if (channel && !this._makeRoom(channel.sounds, channel.playingCount(), channel.maxConcurrentTracks, channel.voiceStealing)) {
      this._logger.warnOnce(
        `SoundManager: channel "${channel.name}" maxConcurrentTracks (${channel.maxConcurrentTracks}) reached: dropping "${sound.name}".`
      );
      return null;
    }
    if (!this._makeRoom(this.getSounds(), this.playingCount(), this.maxConcurrentTracks, this.voiceStealing)) {
      this._logger.warnOnce(`SoundManager: maxConcurrentTracks (${this.maxConcurrentTracks}) reached: dropping "${sound.name}".`);
      return null;
    }
    return sound.start(options);
  }
  /**
   * Returns whether a new track fits under `max`, stopping the oldest playing track among
   * `sounds` first when voiceStealing is on
   */
  _makeRoom(sounds, playing, max, voiceStealing) {
    if (playing < max) {
      return true;
    }
    if (!voiceStealing) {
      return false;
    }
    let oldest = null;
    for (const sound of sounds) {
      for (const track of sound.instances) {
        if (track.isPlaying && (!oldest || track.id < oldest.id)) {
          oldest = track;
        }
      }
    }
    oldest?.stop();
    return playing - 1 < max;
  }
  getSound(nameOrSound) {
    return this._resolve(nameOrSound);
  }
  setVolume(nameOrSound, volume = 1) {
    const sound = this._resolve(nameOrSound);
    if (!sound) {
      return;
    }
    const mix = this._mix.get(sound);
    if (mix) {
      mix.volume = clamp(volume, 0, 1);
      this._applyMix(mix);
    } else {
      sound.volume = volume;
    }
  }
  getVolume(nameOrSound) {
    const sound = this._resolve(nameOrSound);
    if (!sound) {
      return 0;
    }
    return this._mix.get(sound)?.volume ?? sound.volume;
  }
  _applyMix(mix) {
    setGain(mix.gain.gain, mix.muted ? 0 : mix.volume, this._audioContext);
  }
  track(nameOrSound, soundOrConfig) {
    let name = null;
    let config;
    if (soundOrConfig === void 0) {
      config = nameOrSound;
    } else {
      name = nameOrSound;
      config = soundOrConfig;
    }
    const sound = config instanceof Sound ? config : config.sound;
    const volume = config instanceof Sound ? null : config.volume;
    const channel = config instanceof Sound ? null : config.channel;
    name ??= config instanceof Sound ? config.name : config.name ?? config.sound.name;
    if (this._sounds.has(name)) {
      this._logger.warnOnce(`SoundManager: a sound named "${name}" is already tracked; overwriting the previous registration.`);
      this.untrack(name);
    }
    if (this._names.has(sound)) {
      this.untrack(sound);
    }
    this._sounds.set(name, sound);
    this._names.set(sound, name);
    const mix = { gain: this._audioContext.createGain(), volume: clamp(volume ?? 1, 0, 1), muted: false };
    mix.gain.gain.value = mix.volume;
    this._mix.set(sound, mix);
    sound.output.disconnect();
    sound.output.connect(mix.gain);
    this.setChannel(sound, channel);
    if (this._engine) {
      sound.wireEngine(this._engine);
    }
  }
  untrack(nameOrSound) {
    const sound = this._resolve(nameOrSound);
    const name = sound && this._names.get(sound);
    if (!sound || name === null || name === void 0) {
      return;
    }
    this.setChannel(sound, null);
    this._mix.get(sound)?.gain.disconnect();
    sound.output.disconnect();
    sound.output.connect(this._audioContext.destination);
    this._sounds.delete(name);
    this._names.delete(sound);
    this._mix.delete(sound);
  }
  stop(nameOrSound) {
    if (nameOrSound === void 0) {
      for (const sound of this._names.keys()) {
        sound.stop();
      }
      return;
    }
    this._resolve(nameOrSound)?.stop();
  }
  mute(nameOrSound) {
    this._setMuted(nameOrSound, true);
  }
  unmute(nameOrSound) {
    this._setMuted(nameOrSound, false);
  }
  toggle(nameOrSound) {
    if (nameOrSound === void 0) {
      this._setMuted(void 0, !this._muted);
      return;
    }
    const sound = this._resolve(nameOrSound);
    const mix = sound && this._mix.get(sound);
    if (mix) {
      this._setMuted(sound, !mix.muted);
    }
  }
  _setMuted(nameOrSound, muted) {
    if (nameOrSound === void 0) {
      this._muted = muted;
      this.volume = this._volume;
      return;
    }
    const sound = this._resolve(nameOrSound);
    const mix = sound && this._mix.get(sound);
    if (mix) {
      mix.muted = muted;
      this._applyMix(mix);
    }
  }
}
export {
  ChannelCollection,
  SoundChannel,
  SoundManager
};

import { WebAudio } from "../util/web-audio.js";
import { Canvas } from "../graphics/canvas.js";
import { ImageFiltering } from "../graphics/filtering.js";
import { clamp } from "../math/util.js";
import { Sound } from "../resources/sound/sound.js";
import { SoundManager } from "../resources/sound/sound-manager.js";
import { Future } from "../util/future.js";
import { EventEmitter } from "../event-emitter.js";
import { Color } from "../color.js";
import { delay } from "../util/util.js";
const LoaderEvents = {
  // Add event types here
  BeforeLoad: "beforeload",
  AfterLoad: "afterload",
  UserAction: "useraction",
  LoadResourceStart: "loadresourcestart",
  LoadResourceEnd: "loadresourceend"
};
function isLoaderConstructor(x) {
  return !!x?.prototype && !!x?.prototype?.constructor?.name;
}
class DefaultLoader {
  /**
   * @param options Optionally provide the list of resources you want to load at constructor time
   */
  constructor(options) {
    this.data = [];
    this.events = new EventEmitter();
    this.canvas = new Canvas({
      filtering: ImageFiltering.Blended,
      smoothing: true,
      cache: false,
      draw: this.onDraw.bind(this)
    });
    this._resources = [];
    this._numLoaded = 0;
    this._loaded = false;
    this._isLoading = false;
    this._totalTimeMs = 0;
    this._resourcesLoadedFuture = new Future();
    this._loaderCompleteFuture = new Future();
    if (options && options.loadables?.length) {
      this.addResources(options.loadables);
    }
  }
  get resources() {
    return this._resources;
  }
  /**
   * Called by the engine before loading
   * @param engine
   */
  onInitialize(engine) {
    this.engine = engine;
    this.canvas.width = this.engine.screen.resolution.width;
    this.canvas.height = this.engine.screen.resolution.height;
  }
  /**
   * Return a promise that resolves when the user interacts with the loading screen in some way, usually a click.
   *
   * It's important to implement this in order to unlock the audio context in the browser. Browsers automatically prevent
   * audio from playing until the user performs an action.
   *
   */
  async onUserAction() {
    return await Promise.resolve();
  }
  /**
   * Overridable lifecycle method, called directly before loading starts
   */
  async onBeforeLoad() {
  }
  /**
   * Overridable lifecycle method, called after loading has completed
   */
  async onAfterLoad() {
    await delay(500, this.engine.clock);
  }
  /**
   * Add a resource to the loader to load
   * @param loadable  Resource to add
   */
  addResource(loadable) {
    this._resources.push(loadable);
    this._loaded = false;
  }
  /**
   * Add a list of resources to the loader to load
   * @param loadables  The list of resources to load
   */
  addResources(loadables) {
    let i = 0;
    const len = loadables.length;
    for (i; i < len; i++) {
      this.addResource(loadables[i]);
    }
    this._loaded = false;
  }
  markResourceComplete() {
    this._numLoaded++;
  }
  /**
   * Returns the progress of the loader as a number between [0, 1] inclusive.
   */
  get progress() {
    const total = this._resources.length;
    return total > 0 ? clamp(this._numLoaded, 0, total) / total : 1;
  }
  /**
   * Returns true if the loader has completely loaded all resources
   */
  get isLoaded() {
    return this._loaded || this._resources.length === 0;
  }
  /**
   * Optionally override the onUpdate
   * @param engine
   * @param elapsed The elapsed time in milliseconds since the last frame
   */
  onUpdate(engine, elapsed) {
    this._totalTimeMs += elapsed;
  }
  /**
   * Optionally override the onDraw
   */
  onDraw(ctx) {
    const seconds = this._totalTimeMs / 1e3;
    ctx.fillStyle = Color.Black.toRGBA();
    ctx.fillRect(0, 0, this.engine.screen.resolution.width, this.engine.screen.resolution.height);
    ctx.save();
    ctx.translate(this.engine.screen.resolution.width / 2, this.engine.screen.resolution.height / 2);
    const speed = seconds * 10;
    ctx.strokeStyle = "white";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.arc(0, 0, 40, speed, speed + Math.PI * 3 / 2);
    ctx.stroke();
    ctx.fillStyle = "white";
    ctx.font = "16px sans-serif";
    const text = (this.progress * 100).toFixed(0) + "%";
    const textbox = ctx.measureText(text);
    const width = Math.abs(textbox.actualBoundingBoxLeft) + Math.abs(textbox.actualBoundingBoxRight);
    const height = Math.abs(textbox.actualBoundingBoxAscent) + Math.abs(textbox.actualBoundingBoxDescent);
    ctx.fillText(text, -width / 2, height / 2);
    ctx.restore();
  }
  areResourcesLoaded() {
    if (this._resources.length === 0) {
      return Promise.resolve();
    }
    return this._resourcesLoadedFuture.promise;
  }
  /**
   * Not meant to be overridden
   *
   * Begin loading all of the supplied resources, returning a promise
   * that resolves when loading of all is complete AND the user has interacted with the loading screen
   */
  async load() {
    if (this._isLoading) {
      return this._loaderCompleteFuture.promise;
    }
    if (this.isLoaded) {
      return this.data = this._resources;
    }
    this._isLoading = true;
    this._loaderCompleteFuture = new Future();
    await this.onBeforeLoad();
    this.events.emit("beforeload");
    this.canvas.flagDirty();
    await Promise.all(
      this._resources.filter((r) => {
        return !r.isLoaded;
      }).map(async (r) => {
        this.events.emit("loadresourcestart", r);
        await r.load().finally(() => {
          this._numLoaded++;
          this.canvas.flagDirty();
          this.events.emit("loadresourceend", r);
        });
      })
    );
    for (const resource of this._resources) {
      if (resource instanceof Sound || resource instanceof SoundManager) {
        resource.wireEngine(this.engine);
      }
    }
    this._resourcesLoadedFuture.resolve();
    this.canvas.flagDirty();
    await this.onUserAction();
    this.events.emit("useraction");
    await WebAudio.unlock();
    await this.onAfterLoad();
    this.events.emit("afterload");
    this._isLoading = false;
    this._loaded = true;
    this._loaderCompleteFuture.resolve(this._resources);
    return this.data = this._resources;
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
}
export {
  DefaultLoader,
  LoaderEvents,
  isLoaderConstructor
};

import { Logger } from "../util/log.js";
import { EventEmitter } from "../event-emitter.js";
const ResourceEvents = {
  Complete: "complete",
  Load: "load",
  LoadStart: "loadstart",
  Progress: "progress",
  Error: "error"
};
class ResourceLoadingError extends Error {
  constructor(path, message) {
    super(message);
    this.path = path;
    this.name = "ResourceLoadingError";
  }
}
class Resource {
  /**
   * @param path          Path to the remote resource
   * @param responseType  The type to expect as a response: "" | "arraybuffer" | "blob" | "document" | "json" | "text";
   * @param bustCache     Whether or not to cache-bust requests
   */
  constructor(path, responseType, bustCache = false) {
    this.path = path;
    this.responseType = responseType;
    this.bustCache = bustCache;
    this.logger = Logger.getInstance();
    this.events = new EventEmitter();
  }
  /**
   * Returns true if the Resource is completely loaded and is ready
   * to be drawn.
   */
  get isLoaded() {
    return !!this.data;
  }
  _cacheBust(uri) {
    const query = /\?\w*=\w*/;
    if (query.test(uri)) {
      uri += "&__=" + Date.now();
    } else {
      uri += "?__=" + Date.now();
    }
    return uri;
  }
  /**
   * Begin loading the resource and returns a promise to be resolved on completion
   */
  load() {
    return new Promise((resolve, reject) => {
      if (this.data) {
        this.logger.debug("Already have data for resource", this.path);
        this.events.emit("complete", this.data);
        resolve(this.data);
        return;
      }
      const request = new XMLHttpRequest();
      request.open("GET", this.bustCache ? this._cacheBust(this.path) : this.path, true);
      request.responseType = this.responseType;
      request.addEventListener("loadstart", (e) => this.events.emit("loadstart", e));
      request.addEventListener("progress", (e) => this.events.emit("progress", e));
      request.addEventListener("error", (e) => {
        this.events.emit("error", e);
        reject(
          new ResourceLoadingError(
            this.path,
            `Failed to load resource at ${this.path}. This may be a network error, CORS issue, or the resource is unreachable.`
          )
        );
      });
      request.addEventListener("abort", (e) => {
        this.events.emit("error", e);
        reject(new ResourceLoadingError(this.path, `Request to load resource at ${this.path} was aborted.`));
      });
      request.addEventListener("timeout", (e) => {
        this.events.emit("error", e);
        reject(new ResourceLoadingError(this.path, `Request to load resource at ${this.path} timed out.`));
      });
      request.addEventListener("load", (e) => this.events.emit("load", e));
      request.addEventListener("load", () => {
        if (request.status !== 0 && request.status !== 200) {
          this.logger.error("Failed to load resource ", this.path, " server responded with error code", request.status);
          this.events.emit("error", request.response);
          reject(new Error(request.statusText));
          return;
        }
        if (request.response instanceof Blob && request.response.type === "text/html") {
          const errorText = `Expected blob (usually image) data from the server when loading ${this.path}, but got HTML content instead!

Check your server configuration, for example Vite serves static files from the /public folder`;
          this.events.emit("error", request.response);
          reject(new Error(errorText));
          return;
        }
        this.data = request.response;
        this.events.emit("complete", this.data);
        this.logger.debug("Completed loading resource", this.path);
        resolve(this.data);
      });
      request.send();
    });
  }
}
export {
  Resource,
  ResourceEvents,
  ResourceLoadingError
};

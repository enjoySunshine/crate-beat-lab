import { GameEvent } from "..//index.js";
class MediaEvent extends GameEvent {
  constructor(target, _name = "MediaEvent") {
    super();
    this.target = target;
    this._name = _name;
  }
  /**
   * Media event cannot bubble
   */
  set bubbles(_value) {
  }
  /**
   * Media event cannot bubble
   */
  get bubbles() {
    return false;
  }
  /**
   * Media event cannot bubble, so they have no path
   */
  get _path() {
    return [];
  }
  /**
   * Media event cannot bubble, so they have no path
   */
  set _path(_val) {
  }
  /**
   * Prevents event from bubbling
   */
  stopPropagation() {
  }
  /**
   * Action, that calls when event happens
   */
  action() {
  }
  /**
   * Propagate event further through event path
   */
  propagate() {
  }
  layPath(_actor) {
  }
}
class NativeSoundEvent extends MediaEvent {
  constructor(target, track) {
    super(target, "NativeSoundEvent");
    this.track = track;
  }
}
class NativeSoundProcessedEvent extends MediaEvent {
  constructor(target, _processedData) {
    super(target, "NativeSoundProcessedEvent");
    this._processedData = _processedData;
    this.data = this._processedData;
  }
}
export {
  MediaEvent,
  NativeSoundEvent,
  NativeSoundProcessedEvent
};

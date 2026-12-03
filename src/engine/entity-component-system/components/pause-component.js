import { Component } from "../component.js";
const PauseComponentTag = "ex.paused";
class PauseComponent extends Component {
  constructor(options = {}) {
    super();
    /**
     * @internal Written by the `PauseSystem`
     */
    this._isPaused = false;
    /**
     * Set to `false` to keep updating this entity while the scene is paused (for example menus or a HUD), default `true`
     */
    this.canPause = true;
    this.canPause = options.canPause ?? this.canPause;
  }
  static {
    // @ts-ignore
    this._NAME = "PauseComponent";
  }
  /**
   * True while the owning scene is paused and this entity can be paused. Managed by the engine, read-only.
   */
  get isPaused() {
    return this._isPaused;
  }
}
export {
  PauseComponent,
  PauseComponentTag
};

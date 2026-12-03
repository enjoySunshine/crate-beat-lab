import { System, SystemPriority, SystemType } from "../entity-component-system/index.js";
import { PauseComponent, PauseComponentTag } from "../entity-component-system/components/pause-component.js";
class PauseSystem extends System {
  constructor(scene) {
    super();
    this.systemType = SystemType.Update;
    this.isPaused = false;
    this.wasPaused = false;
    /**
     * Number of entities currently carrying the paused tag, lets the common "nothing is paused" frame skip the scan
     */
    this._pausedCount = 0;
    this.query = scene.world.query([PauseComponent]);
    this.sceneEventEmitter = scene.events;
    this.sceneEventEmitter.on("pause", () => {
      this.isPaused = true;
    });
    this.sceneEventEmitter.on("resume", () => {
      this.isPaused = false;
    });
  }
  static {
    this.priority = SystemPriority.Highest;
  }
  onUpdate() {
    if (!this.isPaused && !this.wasPaused && this._pausedCount === 0) {
      return;
    }
    let pauseComponent;
    for (let i = 0; i < this.query.entities.length; i++) {
      const pauseEntity = this.query.entities[i];
      pauseComponent = pauseEntity.get(PauseComponent);
      const paused = this.isPaused && pauseComponent.canPause;
      if (!this.wasPaused && paused) {
        if (!pauseComponent.isPaused) {
          this._pausedCount++;
        }
        pauseComponent._isPaused = true;
        pauseEntity.addTag(PauseComponentTag);
      } else if (this.wasPaused && !this.isPaused || pauseComponent.isPaused && !pauseComponent.canPause) {
        if (pauseComponent.isPaused) {
          this._pausedCount--;
        }
        pauseComponent._isPaused = false;
        pauseEntity.removeTag(PauseComponentTag);
      }
    }
    if (this._pausedCount < 0) {
      this._pausedCount = 0;
    }
    this.wasPaused = this.isPaused;
  }
}
export {
  PauseSystem
};

import { nextActionId } from "../action.js";
import { ActionContext } from "../action-context.js";
class RepeatForever {
  constructor(entity, repeatBuilder) {
    this.id = nextActionId();
    this._stopped = false;
    this._isUpdating = false;
    this._resetRequested = false;
    this._repeatBuilder = repeatBuilder;
    this._repeatContext = new ActionContext(entity);
    this._actionQueue = this._repeatContext.getQueue();
    this._repeatBuilder(this._repeatContext);
  }
  update(elapsed) {
    if (this._stopped) {
      return;
    }
    if (this._actionQueue.isComplete) {
      this._actionQueue.clearActions();
      this._repeatBuilder(this._repeatContext);
    }
    this._isUpdating = true;
    try {
      this._actionQueue.update(elapsed);
    } finally {
      this._isUpdating = false;
      if (this._resetRequested) {
        this._resetRequested = false;
        this.reset();
      }
    }
  }
  isComplete() {
    return this._stopped;
  }
  stop() {
    this._resetRequested = false;
    this._stopped = true;
    this._actionQueue.clearActions();
  }
  /**
   * Restarts the repeat by stopping the current action and rebuilding the sequence.
   * The builder is called again, including when runAction resets this action.
   * Actions start from the entity's current state; its position is not restored.
   * During a child action's update, rebuilding is deferred until that update completes.
   */
  reset() {
    if (this._isUpdating) {
      this._resetRequested = true;
      return;
    }
    this._stopped = false;
    this._actionQueue.clearActions();
    this._repeatBuilder(this._repeatContext);
  }
}
export {
  RepeatForever
};

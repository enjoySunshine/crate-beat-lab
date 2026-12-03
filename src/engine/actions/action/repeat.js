import { nextActionId } from "../action.js";
import { ActionContext } from "../action-context.js";
class Repeat {
  constructor(entity, repeatBuilder, repeat) {
    this.id = nextActionId();
    this._stopped = false;
    this._repeatBuilder = repeatBuilder;
    this._repeatContext = new ActionContext(entity);
    this._actionQueue = this._repeatContext.getQueue();
    this._repeat = repeat;
    this._originalRepeat = repeat;
    this._repeatBuilder(this._repeatContext);
    this._repeat--;
  }
  update(elapsed) {
    if (this._actionQueue.isComplete) {
      this._actionQueue.clearActions();
      this._repeatBuilder(this._repeatContext);
      this._repeat--;
    }
    this._actionQueue.update(elapsed);
  }
  isComplete() {
    return this._stopped || this._repeat <= 0 && this._actionQueue.isComplete;
  }
  stop() {
    this._stopped = true;
    this._actionQueue.clearActions();
  }
  reset() {
    this._repeat = this._originalRepeat;
    this._stopped = false;
    this._actionQueue.clearActions();
    this._repeatBuilder(this._repeatContext);
    this._repeat--;
  }
}
export {
  Repeat
};

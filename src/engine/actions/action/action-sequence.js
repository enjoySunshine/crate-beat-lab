import { nextActionId } from "../action.js";
import { ActionContext } from "../action-context.js";
class ActionSequence {
  constructor(entity, actionBuilder) {
    this.id = nextActionId();
    this._stopped = false;
    this._sequenceBuilder = actionBuilder;
    this._sequenceContext = new ActionContext(entity);
    this._actionQueue = this._sequenceContext.getQueue();
    this._sequenceBuilder(this._sequenceContext);
  }
  update(elapsed) {
    this._actionQueue.update(elapsed);
  }
  isComplete() {
    return this._stopped || this._actionQueue.isComplete;
  }
  stop() {
    this._stopped = true;
    const currentAction = this._actionQueue.getCurrentAction();
    if (currentAction) {
      currentAction.stop();
    }
  }
  reset() {
    this._stopped = false;
    this._actionQueue.reset();
  }
  clone(entity) {
    return new ActionSequence(entity, this._sequenceBuilder);
  }
}
export {
  ActionSequence
};

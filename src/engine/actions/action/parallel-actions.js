import { nextActionId } from "../action.js";
class ParallelActions {
  constructor(parallelActions) {
    this.id = nextActionId();
    this._actions = parallelActions;
  }
  update(elapsed) {
    for (let i = 0; i < this._actions.length; i++) {
      this._actions[i].update(elapsed);
    }
  }
  isComplete(entity) {
    return this._actions.every((a) => a.isComplete(entity));
  }
  reset() {
    this._actions.forEach((a) => a.reset());
  }
  stop() {
    this._actions.forEach((a) => a.stop());
  }
}
export {
  ParallelActions
};

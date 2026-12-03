import { nextActionId } from "../action.js";
import { ActionsComponent } from "../actions-component.js";
class Die {
  constructor(entity) {
    this.id = nextActionId();
    this._stopped = false;
    this._entity = entity;
  }
  update(elapsed) {
    this._entity.get(ActionsComponent).clearActions();
    this._entity.kill();
    this._stopped = true;
  }
  isComplete() {
    return this._stopped;
  }
  stop() {
    return;
  }
  reset() {
    return;
  }
}
export {
  Die
};

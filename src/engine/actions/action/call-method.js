import { nextActionId } from "../action.js";
class CallMethod {
  constructor(method) {
    this.id = nextActionId();
    this._hasBeenCalled = false;
    this._method = method;
  }
  update(elapsed) {
    this._method();
    this._hasBeenCalled = true;
  }
  isComplete() {
    return this._hasBeenCalled;
  }
  reset() {
    this._hasBeenCalled = false;
  }
  stop() {
    this._hasBeenCalled = true;
  }
}
export {
  CallMethod
};

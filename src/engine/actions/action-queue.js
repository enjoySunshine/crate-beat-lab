import { ActionCompleteEvent, ActionStartEvent } from "../events.js";
class ActionQueue {
  constructor(entity) {
    this._actions = [];
    this._currentAction = null;
    this._completedActions = [];
    this._entity = entity;
  }
  /**
   * Add an action to the sequence
   * @param action
   */
  add(action) {
    this._actions.push(action);
  }
  /**
   * Remove an action by reference from the sequence
   * @param action
   */
  remove(action) {
    const index = this._actions.indexOf(action);
    if (index > -1) {
      this._actions.splice(index, 1);
    }
  }
  /**
   * Removes all actions from this sequence
   */
  clearActions() {
    this._actions.length = 0;
    this._completedActions.length = 0;
    if (this._currentAction) {
      this._currentAction.stop();
      this._currentAction = null;
    }
  }
  /**
   *
   * @returns The total list of actions in this sequence complete or not
   */
  getActions() {
    return this._actions.concat(this._completedActions);
  }
  getIncompleteActions() {
    return this._actions;
  }
  getCurrentAction() {
    return this._currentAction;
  }
  /**
   *
   * @returns `true` if there are more actions to process in the sequence
   */
  get hasNext() {
    return this._actions.length > 0;
  }
  /**
   * @returns `true` if the current sequence of actions is done
   */
  get isComplete() {
    return this._actions.length === 0;
  }
  /**
   * Resets the sequence of actions, this is used to restart a sequence from the beginning
   */
  reset() {
    this._actions = this.getActions();
    const len = this._actions.length;
    for (let i = 0; i < len; i++) {
      this._actions[i].reset();
    }
    this._completedActions = [];
  }
  /**
   * Update the queue which updates actions and handles completing actions
   * @param elapsed The elapsed time in milliseconds since the last frame
   */
  update(elapsed) {
    if (this._actions.length > 0) {
      if (this._currentAction !== this._actions[0]) {
        this._currentAction = this._actions[0];
        this._entity.emit("actionstart", new ActionStartEvent(this._currentAction, this._entity));
      }
      const running = this._currentAction;
      running.update(elapsed);
      if (running.isComplete(this._entity)) {
        this._entity.emit("actioncomplete", new ActionCompleteEvent(running, this._entity));
        if (this._actions[0] === running) {
          this._actions.shift();
          this._completedActions.push(running);
        }
      }
    }
  }
}
export {
  ActionQueue
};

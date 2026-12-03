class StateMachine {
  constructor() {
    this.states = /* @__PURE__ */ new Map();
  }
  get currentState() {
    return this._currentState;
  }
  set currentState(state) {
    this._currentState = state;
  }
  static create(machineDescription, data) {
    const machine = new StateMachine();
    machine.data = data;
    for (const stateName in machineDescription.states) {
      machine.states.set(stateName, {
        ...machineDescription.states[stateName],
        name: stateName
      });
    }
    for (const state of machine.states.values()) {
      for (const transitionState of state.transitions) {
        if (transitionState === "*") {
          continue;
        }
        if (!machine.states.has(transitionState)) {
          throw Error(
            `Invalid state machine, state [${state.name}] has a transition to another state that doesn't exist [${transitionState}]`
          );
        }
      }
    }
    machine.currentState = machine.startState = machine.states.get(machineDescription.start);
    return machine;
  }
  in(state) {
    return this.currentState.name === state;
  }
  go(stateName, eventData) {
    if (this.currentState.transitions.includes(stateName) || this.currentState.transitions.includes("*")) {
      const potentialNewState = this.states.get(stateName);
      if (this.currentState.onExit) {
        const canExit = this.currentState?.onExit({ to: potentialNewState.name, data: this.data });
        if (canExit === false) {
          return false;
        }
      }
      if (potentialNewState?.onEnter) {
        const canEnter = potentialNewState?.onEnter({ from: this.currentState.name, eventData, data: this.data });
        if (canEnter === false) {
          return false;
        }
      }
      this.currentState = potentialNewState;
      if (this.currentState?.onState) {
        this.currentState.onState();
      }
      return true;
    }
    return false;
  }
  update(elapsed) {
    if (this.currentState.onUpdate) {
      this.currentState.onUpdate(this.data, elapsed);
    }
  }
  save(saveKey) {
    localStorage.setItem(
      saveKey,
      JSON.stringify({
        currentState: this.currentState.name,
        data: this.data
      })
    );
  }
  restore(saveKey) {
    const state = JSON.parse(localStorage.getItem(saveKey));
    this.currentState = this.states.get(state.currentState);
    this.data = state.data;
  }
}
export {
  StateMachine
};

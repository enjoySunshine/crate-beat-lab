import { SystemPriority } from "../entity-component-system/index.js";
import { System, SystemType } from "../entity-component-system//system.js";
import { PauseComponentTag } from "../entity-component-system/components/pause-component.js";
import { ActionsComponent } from "./actions-component.js";
class ActionsSystem extends System {
  constructor(world) {
    super();
    this.world = world;
    this.systemType = SystemType.Update;
    this._actions = [];
    this.query = this.world.query({
      components: { all: [ActionsComponent] },
      tags: { not: [PauseComponentTag] }
    });
    this.query.entityAdded$.subscribe((e) => this._actions.push(e.get(ActionsComponent)));
    this.query.entityRemoved$.subscribe((e) => {
      const action = e.get(ActionsComponent);
      const index = this._actions.indexOf(action);
      if (index > -1) {
        this._actions.splice(index, 1);
      }
    });
  }
  static {
    this.priority = SystemPriority.Higher;
  }
  onUpdate(elapsed) {
    for (let i = 0; i < this._actions.length; i++) {
      const action = this._actions[i];
      action.update(elapsed);
    }
  }
}
export {
  ActionsSystem
};

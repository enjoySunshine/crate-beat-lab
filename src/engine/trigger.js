import { ExitTriggerEvent, EnterTriggerEvent } from "./events.js";
import { CollisionType } from "./collision/collision-type.js";
import { Actor } from "./actor.js";
import { EventEmitter } from "./event-emitter.js";
const TriggerEvents = {
  ExitTrigger: "exit",
  EnterTrigger: "enter"
};
class Trigger extends Actor {
  /**
   * @param options Trigger options
   */
  constructor(options) {
    super({ ...options });
    this.events = new EventEmitter();
    this.filter = options.filter ?? (() => true);
    this.repeat = options.repeat ?? -1;
    this.action = options.action ?? (() => void 0);
    this.target = options.target;
    this.graphics.isVisible = options.isVisible ?? false;
    this.body.collisionType = CollisionType.Passive;
    this.events.on("collisionstart", ({ other: collider }) => {
      if (!this._matchesTarget(collider.owner)) {
        return;
      }
      this.events.emit("enter", new EnterTriggerEvent(this, collider.owner));
      this._dispatchAction(collider.owner);
      if (this.repeat === 0) {
        this.kill();
      }
    });
    this.events.on("collisionend", ({ other: collider }) => {
      if (this._matchesTarget(collider.owner)) {
        this.events.emit("exit", new ExitTriggerEvent(this, collider.owner));
      }
    });
  }
  _matchesTarget(entity) {
    return this.filter(entity) && (this.target === void 0 || this.target === entity);
  }
  _dispatchAction(target) {
    if (this.repeat !== 0) {
      this.action.call(this, target);
      this.repeat--;
    }
  }
}
export {
  Trigger,
  TriggerEvents
};

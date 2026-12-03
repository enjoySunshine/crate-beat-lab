class GameEvent {
  constructor() {
    /**
     * Other target object for this event
     */
    this.other = null;
    this._bubbles = true;
  }
  /**
   * If set to false, prevents event from propagating to other actors. If true it will be propagated
   * to all actors that apply.
   */
  get bubbles() {
    return this._bubbles;
  }
  set bubbles(value) {
    this._bubbles = value;
  }
  /**
   * Prevents event from bubbling
   */
  stopPropagation() {
    this.bubbles = false;
  }
}
class KillEvent extends GameEvent {
  constructor(self) {
    super();
    this.self = self;
    this.target = self;
  }
}
class PreKillEvent extends GameEvent {
  constructor(self) {
    super();
    this.self = self;
    this.target = self;
  }
}
class PostKillEvent extends GameEvent {
  constructor(self) {
    super();
    this.self = self;
    this.target = self;
  }
}
class GameStartEvent extends GameEvent {
  constructor(self) {
    super();
    this.self = self;
    this.target = self;
  }
}
class GameStopEvent extends GameEvent {
  constructor(self) {
    super();
    this.self = self;
    this.target = self;
  }
}
class PreDrawEvent extends GameEvent {
  constructor(ctx, elapsed, self) {
    super();
    this.ctx = ctx;
    this.elapsed = elapsed;
    this.self = self;
    this.target = self;
  }
}
class PostDrawEvent extends GameEvent {
  constructor(ctx, elapsed, self) {
    super();
    this.ctx = ctx;
    this.elapsed = elapsed;
    this.self = self;
    this.target = self;
  }
}
class PreTransformDrawEvent extends GameEvent {
  constructor(ctx, elapsed, self) {
    super();
    this.ctx = ctx;
    this.elapsed = elapsed;
    this.self = self;
    this.target = self;
  }
}
class PostTransformDrawEvent extends GameEvent {
  constructor(ctx, elapsed, self) {
    super();
    this.ctx = ctx;
    this.elapsed = elapsed;
    this.self = self;
    this.target = self;
  }
}
class PreDebugDrawEvent extends GameEvent {
  constructor(ctx, self) {
    super();
    this.ctx = ctx;
    this.self = self;
    this.target = self;
  }
}
class PostDebugDrawEvent extends GameEvent {
  constructor(ctx, self) {
    super();
    this.ctx = ctx;
    this.self = self;
    this.target = self;
  }
}
class PreUpdateEvent extends GameEvent {
  constructor(engine, elapsed, self) {
    super();
    this.engine = engine;
    this.elapsed = elapsed;
    this.self = self;
    this.target = self;
  }
}
class PostUpdateEvent extends GameEvent {
  constructor(engine, elapsed, self) {
    super();
    this.engine = engine;
    this.elapsed = elapsed;
    this.self = self;
    this.target = self;
  }
}
class PreFrameEvent extends GameEvent {
  constructor(engine, prevStats) {
    super();
    this.engine = engine;
    this.prevStats = prevStats;
    this.target = engine;
  }
}
class PostFrameEvent extends GameEvent {
  constructor(engine, stats) {
    super();
    this.engine = engine;
    this.stats = stats;
    this.target = engine;
  }
}
class GamepadConnectEvent extends GameEvent {
  constructor(index, gamepad) {
    super();
    this.index = index;
    this.gamepad = gamepad;
    this.target = gamepad;
  }
}
class GamepadDisconnectEvent extends GameEvent {
  constructor(index, gamepad) {
    super();
    this.index = index;
    this.gamepad = gamepad;
    this.target = gamepad;
  }
}
class GamepadButtonEvent extends GameEvent {
  /**
   * @param button  The Gamepad {@apilink Buttons} if not known by excalibur {@apilink Buttons.Unknown} is returned, use index to disambiguate.
   * @param index   The canonical index of the gamepad button from the system
   * @param value   A numeric value between 0 and 1
   * @param self    Reference to the gamepad
   */
  constructor(button, index, value, self) {
    super();
    this.button = button;
    this.index = index;
    this.value = value;
    this.self = self;
    this.target = self;
  }
}
class GamepadAxisEvent extends GameEvent {
  /**
   * @param axis  The Gamepad axis
   * @param value A numeric value between -1 and 1
   * @param self Reference to the gamepad
   */
  constructor(axis, value, self) {
    super();
    this.axis = axis;
    this.value = value;
    this.self = self;
    this.target = self;
  }
}
class VisibleEvent extends GameEvent {
  constructor(self) {
    super();
    this.self = self;
    this.target = self;
  }
}
class HiddenEvent extends GameEvent {
  constructor(self) {
    super();
    this.self = self;
    this.target = self;
  }
}
class PreCollisionEvent extends GameEvent {
  /**
   * @param self          The actor the event was thrown on
   * @param other         The actor that will collided with the current actor
   * @param side          The side that will be collided with the current actor
   * @param intersection  Intersection vector
   */
  constructor(self, other, side, intersection, contact) {
    super();
    this.self = self;
    this.other = other;
    this.side = side;
    this.intersection = intersection;
    this.contact = contact;
    this.target = self;
  }
}
class PostCollisionEvent extends GameEvent {
  /**
   * @param self          The actor the event was thrown on
   * @param other         The actor that did collide with the current actor
   * @param side          The side that did collide with the current actor
   * @param intersection  Intersection vector
   */
  constructor(self, other, side, intersection, contact) {
    super();
    this.self = self;
    this.other = other;
    this.side = side;
    this.intersection = intersection;
    this.contact = contact;
    this.target = self;
  }
}
class ContactStartEvent {
  constructor(self, other, side, contact) {
    this.self = self;
    this.other = other;
    this.side = side;
    this.contact = contact;
  }
}
class ContactEndEvent {
  constructor(self, other, side, lastContact) {
    this.self = self;
    this.other = other;
    this.side = side;
    this.lastContact = lastContact;
  }
}
class CollisionPreSolveEvent {
  constructor(self, other, side, intersection, contact) {
    this.self = self;
    this.other = other;
    this.side = side;
    this.intersection = intersection;
    this.contact = contact;
  }
}
class CollisionPostSolveEvent {
  constructor(self, other, side, intersection, contact) {
    this.self = self;
    this.other = other;
    this.side = side;
    this.intersection = intersection;
    this.contact = contact;
  }
}
class CollisionStartEvent extends GameEvent {
  /**
   *
   * @param self
   * @param other
   * @param side
   * @param contact
   */
  constructor(self, other, side, contact) {
    super();
    this.self = self;
    this.other = other;
    this.side = side;
    this.contact = contact;
    this.target = self;
  }
}
class CollisionEndEvent extends GameEvent {
  /**
   *
   */
  constructor(self, other, side, lastContact) {
    super();
    this.self = self;
    this.other = other;
    this.side = side;
    this.lastContact = lastContact;
    this.target = self;
  }
}
class InitializeEvent extends GameEvent {
  /**
   * @param engine  The reference to the current engine
   */
  constructor(engine, self) {
    super();
    this.engine = engine;
    this.self = self;
    this.target = self;
  }
}
class ActivateEvent extends GameEvent {
  /**
   * @param context  The context for the scene activation
   */
  constructor(context, self) {
    super();
    this.context = context;
    this.self = self;
    this.target = self;
  }
}
class DeactivateEvent extends GameEvent {
  /**
   * @param context  The context for the scene deactivation
   */
  constructor(context, self) {
    super();
    this.context = context;
    this.self = self;
    this.target = self;
  }
}
class ExitViewportEvent extends GameEvent {
  constructor(self) {
    super();
    this.self = self;
    this.target = self;
  }
}
class EnterViewportEvent extends GameEvent {
  constructor(self) {
    super();
    this.self = self;
    this.target = self;
  }
}
class EnterTriggerEvent extends GameEvent {
  constructor(self, entity) {
    super();
    this.self = self;
    this.entity = entity;
    this.target = self;
  }
}
class ExitTriggerEvent extends GameEvent {
  constructor(self, entity) {
    super();
    this.self = self;
    this.entity = entity;
    this.target = self;
  }
}
class ActionStartEvent extends GameEvent {
  constructor(action, self) {
    super();
    this.action = action;
    this.self = self;
    this.target = self;
  }
}
class ActionCompleteEvent extends GameEvent {
  constructor(action, self) {
    super();
    this.action = action;
    this.self = self;
    this.target = self;
  }
}
class AddEvent extends GameEvent {
  constructor(engine, self) {
    super();
    this.engine = engine;
    this.self = self;
    this.target = self;
  }
}
class RemoveEvent extends GameEvent {
  constructor(engine, self) {
    super();
    this.engine = engine;
    this.self = self;
    this.target = self;
  }
}
class PauseEvent extends GameEvent {
  /**
   * @param self The context for the scene deactivation
   */
  constructor(self) {
    super();
    this.self = self;
    this.target = self;
  }
}
class ResumeEvent extends GameEvent {
  /**
   * @param self  The context for the scene deactivation
   */
  constructor(self) {
    super();
    this.self = self;
    this.target = self;
  }
}
export {
  ActionCompleteEvent,
  ActionStartEvent,
  ActivateEvent,
  AddEvent,
  CollisionEndEvent,
  CollisionPostSolveEvent,
  CollisionPreSolveEvent,
  CollisionStartEvent,
  ContactEndEvent,
  ContactStartEvent,
  DeactivateEvent,
  EnterTriggerEvent,
  EnterViewportEvent,
  ExitTriggerEvent,
  ExitViewportEvent,
  GameEvent,
  GameStartEvent,
  GameStopEvent,
  GamepadAxisEvent,
  GamepadButtonEvent,
  GamepadConnectEvent,
  GamepadDisconnectEvent,
  HiddenEvent,
  InitializeEvent,
  KillEvent,
  PauseEvent,
  PostCollisionEvent,
  PostDebugDrawEvent,
  PostDrawEvent,
  PostFrameEvent,
  PostKillEvent,
  PostTransformDrawEvent,
  PostUpdateEvent,
  PreCollisionEvent,
  PreDebugDrawEvent,
  PreDrawEvent,
  PreFrameEvent,
  PreKillEvent,
  PreTransformDrawEvent,
  PreUpdateEvent,
  RemoveEvent,
  ResumeEvent,
  VisibleEvent
};

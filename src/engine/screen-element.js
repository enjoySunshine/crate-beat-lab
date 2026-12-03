import { Vector, vec } from "./math/vector.js";
import { Actor } from "./actor.js";
import { TransformComponent } from "./entity-component-system/components/transform-component.js";
import { CollisionType } from "./collision/collision-type.js";
import { CoordPlane } from "./math/coord-plane.js";
function isScreenElement(actor) {
  return actor instanceof ScreenElement;
}
class ScreenElement extends Actor {
  constructor(config) {
    super({ ...config });
    this.get(TransformComponent).coordPlane = CoordPlane.Screen;
    this.anchor = config?.anchor ?? vec(0, 0);
    this.body.collisionType = config?.collisionType ?? CollisionType.PreventCollision;
    this.pointer.useGraphicsBounds = true;
    this.pointer.useColliderShape = false;
    this.canPause = config?.canPause ?? false;
    if (!config?.collider && config?.width > 0 && config?.height > 0) {
      this.collider.useBoxCollider(config.width, config.height, this.anchor);
    }
  }
  _initialize(engine) {
    this._engine = engine;
    super._initialize(engine);
  }
  contains(x, y, useWorld = true) {
    if (useWorld) {
      return super.contains(x, y);
    }
    const coords = this._engine.worldToScreenCoordinates(new Vector(x, y));
    return super.contains(coords.x, coords.y);
  }
}
export {
  ScreenElement,
  isScreenElement
};

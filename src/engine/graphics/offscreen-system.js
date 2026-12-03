import { GraphicsComponent } from "./graphics-component.js";
import { EnterViewportEvent, ExitViewportEvent } from "../events.js";
import { TransformComponent } from "../entity-component-system/components/transform-component.js";
import { System, SystemType } from "../entity-component-system//system.js";
import { ParallaxComponent } from "./parallax-component.js";
import { Vector } from "../math/vector.js";
import { CoordPlane } from "../math/coord-plane.js";
import { SystemPriority } from "../entity-component-system/index.js";
class OffscreenSystem extends System {
  constructor(world) {
    super();
    this.world = world;
    this.systemType = SystemType.Draw;
    this.query = this.world.query([TransformComponent, GraphicsComponent]);
  }
  static {
    this.priority = SystemPriority.Higher;
  }
  onInitialize(world, scene) {
    this._camera = scene.camera;
    this._screen = scene.engine.screen;
  }
  onUpdate() {
    this._worldBounds = this._screen.getWorldBounds();
    let transform;
    let graphics;
    let maybeParallax;
    for (let i = 0; i < this.query.entities.length; i++) {
      const entity = this.query.entities[i];
      graphics = entity.get(GraphicsComponent);
      transform = entity.get(TransformComponent);
      maybeParallax = entity.get(ParallaxComponent);
      let parallaxOffset;
      if (maybeParallax) {
        const oneMinusFactor = Vector.One.sub(maybeParallax.parallaxFactor);
        parallaxOffset = this._camera.pos.scale(oneMinusFactor);
      }
      const entityOffscreen = this._isOffscreen(transform, graphics, parallaxOffset);
      if (entityOffscreen && !entity.hasTag("ex.offscreen")) {
        entity.events.emit("exitviewport", new ExitViewportEvent(entity));
        entity.addTag("ex.offscreen");
      }
      if (!entityOffscreen && entity.hasTag("ex.offscreen")) {
        entity.events.emit("enterviewport", new EnterViewportEvent(entity));
        entity.removeTag("ex.offscreen");
      }
    }
  }
  _isOffscreen(transform, graphics, parallaxOffset) {
    if (graphics.forceOnScreen) {
      return false;
    }
    if (transform.coordPlane === CoordPlane.World) {
      let bounds = graphics.localBounds;
      if (parallaxOffset) {
        bounds = bounds.translate(parallaxOffset);
      }
      const transformedBounds = bounds.transform(transform.get().matrix);
      const graphicsOffscreen = !this._worldBounds.overlaps(transformedBounds);
      return graphicsOffscreen;
    } else {
      return false;
    }
  }
}
export {
  OffscreenSystem
};

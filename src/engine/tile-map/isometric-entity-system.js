import { System, SystemType } from "../entity-component-system/system.js";
import { TransformComponent } from "../entity-component-system/components/transform-component.js";
import { IsometricEntityComponent } from "./isometric-entity-component.js";
import { SystemPriority } from "../entity-component-system/index.js";
import { PauseComponentTag } from "../entity-component-system/components/pause-component.js";
class IsometricEntitySystem extends System {
  constructor(world) {
    super();
    this.world = world;
    this.systemType = SystemType.Update;
    this.query = this.world.query({
      components: { all: [TransformComponent, IsometricEntityComponent] },
      tags: { not: [PauseComponentTag] }
    });
  }
  static {
    this.priority = SystemPriority.Lower;
  }
  onUpdate() {
    let transform;
    let iso;
    for (let i = 0; i < this.query.entities.length; i++) {
      const entity = this.query.entities[i];
      transform = entity.get(TransformComponent);
      iso = entity.get(IsometricEntityComponent);
      const maxZindexPerElevation = Math.max(iso.columns * iso.tileWidth, iso.rows * iso.tileHeight);
      const newZ = maxZindexPerElevation * iso.elevation + transform.pos.y;
      transform.z = newZ;
    }
  }
}
export {
  IsometricEntitySystem
};

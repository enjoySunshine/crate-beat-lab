import { System, SystemType } from "../entity-component-system/system.js";
import { SystemPriority } from "../entity-component-system/priority.js";
import { PointLightComponent } from "./point-light-component.js";
import { ConeLightComponent } from "./cone-light-component.js";
class FlickerSystem extends System {
  constructor() {
    super(...arguments);
    this.systemType = SystemType.Update;
    this._elapsed = 0;
  }
  static {
    this.priority = SystemPriority.Average;
  }
  onInitialize(world) {
    this._pointQuery = world.query([PointLightComponent]);
    this._coneQuery = world.query([ConeLightComponent]);
  }
  onUpdate(elapsed) {
    this._elapsed += elapsed / 1e3;
    const t = this._elapsed;
    const pointEntities = this._pointQuery.entities;
    for (let i = 0; i < pointEntities.length; i++) {
      this._applyFlicker(pointEntities[i].get(PointLightComponent), t);
    }
    const coneEntities = this._coneQuery.entities;
    for (let i = 0; i < coneEntities.length; i++) {
      this._applyFlicker(coneEntities[i].get(ConeLightComponent), t);
    }
  }
  _applyFlicker(light, t) {
    if (!light.enabled) {
      light.currentIntensity = 0;
      return;
    }
    if (!light.flicker) {
      light.currentIntensity = light.intensity;
      return;
    }
    const { frequency, amplitude, secondaryFrequency } = light.flicker;
    let offset = Math.sin(t * frequency * Math.PI * 2) * amplitude;
    if (secondaryFrequency) {
      offset += Math.sin(t * secondaryFrequency * Math.PI * 2) * amplitude * 0.4;
      offset /= 1.4;
    }
    light.currentIntensity = Math.max(0, light.intensity + offset);
  }
}
export {
  FlickerSystem
};

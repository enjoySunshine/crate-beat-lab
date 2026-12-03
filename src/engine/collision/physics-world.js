import { Observable } from "../util/observable.js";
import { DynamicTreeCollisionProcessor, SparseHashGridCollisionProcessor } from "./index.js";
import { BodyComponent } from "./body-component.js";
import { watchDeep } from "../util/watch.js";
import { SpatialPartitionStrategy } from "./detection/spatial-partition-strategy.js";
class PhysicsWorld {
  constructor(config) {
    this.$configUpdate = new Observable();
    this._configDirty = false;
    this.config = config;
    this.$configUpdate.subscribe((config2) => {
      this._configDirty = true;
      BodyComponent.updateDefaultPhysicsConfig(config2.bodies);
    });
    if (this._config.spatialPartition === SpatialPartitionStrategy.SparseHashGrid) {
      this._collisionProcessor = new SparseHashGridCollisionProcessor(this._config.sparseHashGrid);
    } else {
      this._collisionProcessor = new DynamicTreeCollisionProcessor(this._config);
    }
  }
  get config() {
    return watchDeep(this._config, (change) => {
      this.$configUpdate.notifyAll(change);
    });
  }
  set config(newConfig) {
    this._config = newConfig;
    this.$configUpdate.notifyAll(newConfig);
  }
  /**
   * Spatial data structure for locating potential collision pairs and ray casts
   */
  get collisionProcessor() {
    if (this._configDirty) {
      this._configDirty = false;
      const colliders = this._collisionProcessor.getColliders();
      if (this._config.spatialPartition === SpatialPartitionStrategy.SparseHashGrid) {
        this._collisionProcessor = new SparseHashGridCollisionProcessor(this._config.sparseHashGrid);
      } else {
        this._collisionProcessor = new DynamicTreeCollisionProcessor(this._config);
      }
      for (const collider of colliders) {
        this._collisionProcessor.track(collider);
      }
    }
    return this._collisionProcessor;
  }
  /**
   * Raycast into the scene's physics world
   * @param ray
   * @param options
   */
  rayCast(ray, options) {
    return this.collisionProcessor.rayCast(ray, options);
  }
  query(pointOrBounds) {
    return this._collisionProcessor.query(pointOrBounds);
  }
}
export {
  PhysicsWorld
};

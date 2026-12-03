import { Logger } from "../util/log.js";
import { Entity } from "./entity.js";
import { EntityManager } from "./entity-manager.js";
import { QueryManager } from "./query-manager.js";
import { System, SystemType } from "./system.js";
import { SystemManager, isSystemConstructor } from "./system-manager.js";
class World {
  /**
   * The context type is passed to the system updates
   * @param scene
   */
  constructor(scene) {
    this.scene = scene;
    this._logger = Logger.getInstance();
    this.queryManager = new QueryManager(this);
    this.entityManager = new EntityManager(this);
    this.systemManager = new SystemManager(this);
  }
  /**
   * Query the ECS world for entities that match your components
   */
  query(params) {
    return this.queryManager.createQuery(params);
  }
  /**
   * Update systems by type and time elapsed in milliseconds
   */
  update(type, elapsed) {
    if (type === SystemType.Update) {
      this.entityManager.updateEntities(this.scene, elapsed);
    }
    this.systemManager.updateSystems(type, this.scene, elapsed);
    this.entityManager.findEntitiesForRemoval();
    this.entityManager.processComponentRemovals();
    this.entityManager.processEntityRemovals();
  }
  add(entityOrSystem) {
    if (entityOrSystem instanceof Entity) {
      this.entityManager.addEntity(entityOrSystem);
      return;
    }
    if (entityOrSystem instanceof System || isSystemConstructor(entityOrSystem)) {
      this.systemManager.addSystem(entityOrSystem);
      return;
    }
    this._logger.warn(
      `Could not add entity/system ${entityOrSystem.constructor.name} to Excalibur!

If this looks like an Excalibur type, this can be caused by 2 versions of excalibur being included on the page.

Check your bundler settings to make sure this is not the case! Excalibur has ESM & UMD bundles be sure one 1 is loaded.`
    );
  }
  /**
   * Get a system out of the ECS world
   */
  get(system) {
    return this.systemManager.get(system);
  }
  remove(entityOrSystem, deferred = true) {
    if (entityOrSystem instanceof Entity) {
      this.entityManager.removeEntity(entityOrSystem, deferred);
      return;
    }
    if (entityOrSystem instanceof System) {
      this.systemManager.removeSystem(entityOrSystem);
      return;
    }
    this._logger.warn(
      `Could not remove entity/system ${entityOrSystem.constructor.name} to Excalibur!

If this looks like an Excalibur type, this can be caused by 2 versions of excalibur being included on the page.

Check your bundler settings to make sure this is not the case! Excalibur has ESM & UMD bundles be sure one 1 is loaded.`
    );
  }
  get entities() {
    return this.entityManager.entities;
  }
  clearEntities() {
    this.entityManager.clear();
  }
  clearSystems() {
    this.systemManager.clear();
  }
}
export {
  World
};

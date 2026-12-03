import { Entity } from "./entity.js";
import { removeItemFromArray } from "../util/util.js";
class EntityManager {
  constructor(_world) {
    this._world = _world;
    this.entities = [];
    this._entityIndex = {};
    this._childAddedHandlerMap = /* @__PURE__ */ new Map();
    this._childRemovedHandlerMap = /* @__PURE__ */ new Map();
    this._createChildAddedHandler = () => (e) => {
      this.addEntity(e);
    };
    this._createChildRemovedHandler = () => (e) => {
      this.removeEntity(e, false);
    };
    this._entitiesToRemove = [];
  }
  /**
   * Runs the entity lifecycle
   * @param scene
   * @param elapsed The elapsed time in milliseconds since the last frame
   */
  updateEntities(scene, elapsed) {
    for (let entityIndex = 0; entityIndex < this.entities.length; entityIndex++) {
      const entity = this.entities[entityIndex];
      entity.update(scene.engine, elapsed);
      if (!entity.isActive) {
        this.removeEntity(entity);
      }
    }
  }
  findEntitiesForRemoval() {
    for (let entityIndex = 0; entityIndex < this.entities.length; entityIndex++) {
      const entity = this.entities[entityIndex];
      if (!entity.isActive) {
        this.removeEntity(entity);
      }
    }
  }
  /**
   * Adds an entity to be tracked by the EntityManager
   * @param entity
   */
  addEntity(entity) {
    entity.isActive = true;
    entity.scene = this._world.scene;
    if (entity && !this._entityIndex[entity.id]) {
      this._entityIndex[entity.id] = entity;
      this.entities.push(entity);
      this._world.queryManager.addEntity(entity);
      entity.children.forEach((c) => {
        c.scene = entity.scene;
        this.addEntity(c);
      });
      const childAdded = this._createChildAddedHandler();
      this._childAddedHandlerMap.set(entity, childAdded);
      const childRemoved = this._createChildRemovedHandler();
      this._childRemovedHandlerMap.set(entity, childRemoved);
      entity.childrenAdded$.subscribe(childAdded);
      entity.childrenRemoved$.subscribe(childRemoved);
    }
  }
  removeEntity(idOrEntity, deferred = true) {
    let id = 0;
    if (idOrEntity instanceof Entity) {
      id = idOrEntity.id;
    } else {
      id = idOrEntity;
    }
    const entity = this._entityIndex[id];
    if (entity && entity.isActive) {
      entity.isActive = false;
    }
    if (entity && deferred) {
      this._entitiesToRemove.push(entity);
      return;
    }
    delete this._entityIndex[id];
    if (entity) {
      entity.scene = null;
      removeItemFromArray(entity, this.entities);
      this._world.queryManager.removeEntity(entity);
      entity.children.forEach((c) => {
        c.scene = null;
        this.removeEntity(c, deferred);
      });
      const childAddedHandler = this._childAddedHandlerMap.get(entity);
      if (childAddedHandler) {
        entity.childrenAdded$.unsubscribe(childAddedHandler);
        this._childAddedHandlerMap.delete(entity);
      }
      const childRemovedHandler = this._childRemovedHandlerMap.get(entity);
      if (childRemovedHandler) {
        entity.childrenRemoved$.unsubscribe(childRemovedHandler);
        this._childRemovedHandlerMap.delete(entity);
      }
      entity._remove(this._world?.scene?.engine);
      if (this._world?.scene?.engine) {
        this._world.scene.engine.stats.currFrame.actors.killed++;
      }
    }
  }
  processEntityRemovals() {
    for (let entityIndex = 0; entityIndex < this._entitiesToRemove.length; entityIndex++) {
      const entity = this._entitiesToRemove[entityIndex];
      if (entity.isActive) {
        continue;
      }
      this.removeEntity(entity, false);
    }
    this._entitiesToRemove.length = 0;
  }
  processComponentRemovals() {
    for (let entityIndex = 0; entityIndex < this.entities.length; entityIndex++) {
      const entity = this.entities[entityIndex];
      entity.processComponentRemoval();
    }
  }
  getById(id) {
    return this._entityIndex[id];
  }
  getByName(name) {
    return this.entities.filter((e) => e.name === name);
  }
  clear() {
    for (let i = this.entities.length - 1; i >= 0; i--) {
      this.removeEntity(this.entities[i]);
    }
  }
}
export {
  EntityManager
};

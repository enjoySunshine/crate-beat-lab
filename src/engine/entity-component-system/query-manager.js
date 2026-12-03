import { Query } from "./query.js";
class QueryManager {
  constructor(_world) {
    this._world = _world;
    this._queries = /* @__PURE__ */ new Map();
    this._addComponentHandlers = /* @__PURE__ */ new Map();
    this._removeComponentHandlers = /* @__PURE__ */ new Map();
    this._componentToQueriesIndex = /* @__PURE__ */ new Map();
    this._tagToQueriesIndex = /* @__PURE__ */ new Map();
    this._addTagHandlers = /* @__PURE__ */ new Map();
    this._removeTagHandlers = /* @__PURE__ */ new Map();
    this._createAddComponentHandler = (entity) => (c) => {
      this.addComponent(entity, c);
    };
    this._createRemoveComponentHandler = (entity) => (c) => {
      this.removeComponent(entity, c);
    };
    this._createAddTagHandler = (entity) => (tag) => {
      this.addTag(entity, tag);
    };
    this._createRemoveTagHandler = (entity) => (tag) => {
      this.removeTag(entity, tag);
    };
  }
  createQuery(params) {
    const id = Query.createId(params);
    if (this._queries.has(id)) {
      return this._queries.get(id);
    }
    const query = new Query(params);
    this._queries.set(query.id, query);
    for (const component of [...query.filter.components.all, ...query.filter.components.any, ...query.filter.components.not]) {
      const queries = this._componentToQueriesIndex.get(component);
      if (!queries) {
        this._componentToQueriesIndex.set(component, [query]);
      } else {
        queries.push(query);
      }
    }
    for (const tag of [...query.filter.tags.all, ...query.filter.tags.any, ...query.filter.tags.not]) {
      const queries = this._tagToQueriesIndex.get(tag);
      if (!queries) {
        this._tagToQueriesIndex.set(tag, [query]);
      } else {
        queries.push(query);
      }
    }
    for (const entity of this._world.entities) {
      query.checkAndModify(entity);
    }
    return query;
  }
  /**
   * Scans queries and locates any that need this entity added
   * @param entity
   */
  addEntity(entity) {
    const alreadyTracked = this._addComponentHandlers.has(entity);
    const maybeAddComponent = this._addComponentHandlers.get(entity);
    const maybeRemoveComponent = this._removeComponentHandlers.get(entity);
    const addComponent = maybeAddComponent ?? this._createAddComponentHandler(entity);
    const removeComponent = maybeRemoveComponent ?? this._createRemoveComponentHandler(entity);
    this._addComponentHandlers.set(entity, addComponent);
    this._removeComponentHandlers.set(entity, removeComponent);
    const maybeAddTag = this._addTagHandlers.get(entity);
    const maybeRemoveTag = this._removeTagHandlers.get(entity);
    const addTag = maybeAddTag ?? this._createAddTagHandler(entity);
    const removeTag = maybeRemoveTag ?? this._createRemoveTagHandler(entity);
    this._addTagHandlers.set(entity, addTag);
    this._removeTagHandlers.set(entity, removeTag);
    for (const query of this._queries.values()) {
      query.checkAndModify(entity);
    }
    if (!alreadyTracked) {
      entity.componentAdded$.subscribe(addComponent);
      entity.componentRemoved$.subscribe(removeComponent);
      entity.tagAdded$.subscribe(addTag);
      entity.tagRemoved$.subscribe(removeTag);
    }
  }
  /**
   * Scans queries and locates any that need this entity removed
   * @param entity
   */
  removeEntity(entity) {
    const addComponent = this._addComponentHandlers.get(entity);
    const removeComponent = this._removeComponentHandlers.get(entity);
    for (const query of this._queries.values()) {
      query.removeEntity(entity);
    }
    if (addComponent) {
      entity.componentAdded$.unsubscribe(addComponent);
      this._addComponentHandlers.delete(entity);
    }
    if (removeComponent) {
      entity.componentRemoved$.unsubscribe(removeComponent);
      this._removeComponentHandlers.delete(entity);
    }
    const addTag = this._addTagHandlers.get(entity);
    const removeTag = this._removeTagHandlers.get(entity);
    if (addTag) {
      entity.tagAdded$.unsubscribe(addTag);
      this._addTagHandlers.delete(entity);
    }
    if (removeTag) {
      entity.tagRemoved$.unsubscribe(removeTag);
      this._removeTagHandlers.delete(entity);
    }
  }
  /**
   * Updates any queries when a component is added to an entity
   * @param entity
   * @param component
   */
  addComponent(entity, component) {
    const queries = this._componentToQueriesIndex.get(component.constructor) ?? [];
    for (const query of queries) {
      query.checkAndModify(entity);
    }
  }
  /**
   * Updates any queries when a component is removed from an entity
   * @param entity
   * @param component
   */
  removeComponent(entity, component) {
    const queries = this._componentToQueriesIndex.get(component.constructor) ?? [];
    for (const query of queries) {
      query.checkAndModify(entity, component.constructor);
    }
  }
  /**
   * Updates any queries when a tag is added to an entity
   * @param entity
   * @param tag
   */
  addTag(entity, tag) {
    const queries = this._tagToQueriesIndex.get(tag) ?? [];
    for (const query of queries) {
      query.checkAndModify(entity);
    }
  }
  /**
   * Updates any queries when a component is removed from an entity
   * @param entity
   * @param tag
   */
  removeTag(entity, tag) {
    const queries = this._tagToQueriesIndex.get(tag) ?? [];
    for (const query of queries) {
      query.removeEntity(entity);
      query.checkAndModify(entity);
    }
  }
}
export {
  QueryManager
};

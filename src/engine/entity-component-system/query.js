import { Observable } from "../util/observable.js";
class Query {
  constructor(params) {
    this._entities = [];
    this.entitiesSet = /* @__PURE__ */ new Set();
    /**
     * This fires right after the component or tag is added
     */
    this.entityAdded$ = new Observable();
    /**
     * This fires right before the component or tag is actually removed from the entity, it will still be available for cleanup purposes
     */
    this.entityRemoved$ = new Observable();
    this.filter = {
      components: {
        all: /* @__PURE__ */ new Set(),
        any: /* @__PURE__ */ new Set(),
        not: /* @__PURE__ */ new Set()
      },
      tags: {
        all: /* @__PURE__ */ new Set(),
        any: /* @__PURE__ */ new Set(),
        not: /* @__PURE__ */ new Set()
      }
    };
    this._dirty = false;
    if (Array.isArray(params)) {
      params = { components: { all: params } };
    }
    this.filter.components.all = new Set(params.components?.all ?? []);
    this.filter.components.any = new Set(params.components?.any ?? []);
    this.filter.components.not = new Set(params.components?.not ?? []);
    this.filter.tags.all = new Set(params.tags?.all ?? []);
    this.filter.tags.any = new Set(params.tags?.any ?? []);
    this.filter.tags.not = new Set(params.tags?.not ?? []);
    this.id = Query.createId(params);
  }
  get entities() {
    if (this._dirty) {
      this._entities = Array.from(this.entitiesSet);
      this._dirty = false;
    }
    return this._entities;
  }
  static createId(params) {
    if (Array.isArray(params)) {
      params = { components: { all: params } };
    }
    const anyComponents = params.components?.any ? `any_${Query.hashComponents(new Set(params.components?.any))}` : "";
    const allComponents = params.components?.all ? `all_${Query.hashComponents(new Set(params.components?.all))}` : "";
    const notComponents = params.components?.not ? `not_${Query.hashComponents(new Set(params.components?.not))}` : "";
    const anyTags = params.tags?.any ? `any_${Query.hashTags(new Set(params.tags?.any))}` : "";
    const allTags = params.tags?.all ? `all_${Query.hashTags(new Set(params.tags?.all))}` : "";
    const notTags = params.tags?.not ? `not_${Query.hashTags(new Set(params.tags?.not))}` : "";
    return [anyComponents, allComponents, notComponents, anyTags, allTags, notTags].filter(Boolean).join("-");
  }
  static hashTags(set) {
    return Array.from(set).map((t) => `t_${t}`).sort().join("-");
  }
  /**
   * Identity for a component constructor, independent of `Function.name`. Minifying bundlers
   * mangle class names (`class t extends Component`) and reuse them across scopes/chunks, and two
   * user files can both declare a `PlayerComponent`, so a name based id would let two different
   * component types share one query and hand systems entities missing their component.
   */
  static componentId(ctor) {
    let id = Query._COMPONENT_IDS.get(ctor);
    if (id === void 0) {
      id = Query._NEXT_COMPONENT_ID++;
      Query._COMPONENT_IDS.set(ctor, id);
    }
    return `c_${ctor.name}#${id}`;
  }
  static {
    this._COMPONENT_IDS = /* @__PURE__ */ new WeakMap();
  }
  static {
    this._NEXT_COMPONENT_ID = 0;
  }
  static hashComponents(set) {
    return Array.from(set).map(Query.componentId).sort().join("-");
  }
  matchesNotFilter(entity, removedComponent) {
    for (const component of this.filter.components.not) {
      if (removedComponent === component) {
        continue;
      }
      if (entity.has(component)) {
        return true;
      }
    }
    for (const tag of this.filter.tags.not) {
      if (entity.hasTag(tag)) {
        return true;
      }
    }
    return false;
  }
  matches(entity, removedComponent) {
    for (const component of this.filter.components.not) {
      if (removedComponent === component) {
        continue;
      }
      if (entity.has(component)) {
        return false;
      }
    }
    for (const tag of this.filter.tags.not) {
      if (entity.hasTag(tag)) {
        return false;
      }
    }
    for (const component of this.filter.components.all) {
      if (component === removedComponent) {
        return false;
      }
      if (!entity.has(component)) {
        return false;
      }
    }
    for (const tag of this.filter.tags.all) {
      if (!entity.hasTag(tag)) {
        return false;
      }
    }
    if (this.filter.components.any.size > 0) {
      let found = false;
      for (const component of this.filter.components.any) {
        if (entity.has(component)) {
          found = true;
          break;
        }
      }
      if (!found) {
        return false;
      }
    }
    if (this.filter.tags.any.size > 0) {
      let found = false;
      for (const tag of this.filter.tags.any) {
        if (entity.hasTag(tag)) {
          found = true;
          break;
        }
      }
      if (!found) {
        return false;
      }
    }
    return true;
  }
  /**
   * Potentially adds or removes an entity from a query index, returns true if added, false if not added or was removed.
   * @param entity
   * @param {optional} removedComponent that should be treated as removed from the entity
   */
  checkAndModify(entity, removedComponent) {
    const inCurrentQuery = this.entitiesSet.has(entity);
    if (inCurrentQuery && this.matchesNotFilter(entity, removedComponent)) {
      this.removeEntity(entity);
      return false;
    }
    const matches = this.matches(entity, removedComponent);
    if (inCurrentQuery && !matches) {
      this.removeEntity(entity);
      return false;
    }
    if (!inCurrentQuery && matches) {
      this._dirty = true;
      this.entitiesSet.add(entity);
      this.entityAdded$.notifyAll(entity);
      return true;
    }
    return false;
  }
  removeEntity(entity) {
    const removed = this.entitiesSet.delete(entity);
    if (removed) {
      this._dirty = true;
      this.entityRemoved$.notifyAll(entity);
    }
  }
  /**
   * Returns a list of entities that match the query
   * @param sort Optional sorting function to sort entities returned from the query
   */
  getEntities(sort) {
    if (sort) {
      this.entities.sort(sort);
    }
    return this.entities;
  }
}
export {
  Query
};
